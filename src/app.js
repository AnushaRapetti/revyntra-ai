'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const store = require('./store'), auth = require('./auth'), agents = require('./agents'), connectors = require('./connectors');
store.load();
const ROOT = path.join(__dirname, '..');
const json = (res, code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
const body = req => new Promise(r => { let d = ''; req.on('data', c => d += c); req.on('end', () => { try { r(JSON.parse(d || '{}')); } catch { r({}); } }); });
const wsOf = req => { const p = auth.verifyToken((req.headers.authorization || '').replace('Bearer ', '')); return p && store.db.workspaces.find(w => w.id === p.ws); };
const userOf = req => { const p = auth.verifyToken((req.headers.authorization || '').replace('Bearer ', '')); return p && store.db.users.find(u => u.id === p.sub); };

function createLeak(ws, { name, amount, kind, channel, contactName, contact }) {
  const agent = agents.KIND_TO_AGENT[kind] || 'Speed-to-Lead';
  const leak = { id: store.id('leak'), workspaceId: ws.id, name: name || 'Untitled leak', amount: Number(amount) || 0,
    kind: kind || 'lead', agent, channel: channel || 'WhatsApp', contactName: contactName || '', contact: contact || '',
    status: 'open', createdAt: store.now() };
  leak.priority = agents.priority(leak);
  store.db.leaks.unshift(leak); store.log(ws.id, `New leak: ${leak.name} ($${leak.amount}) → ${agent}`);
  return leak;
}
async function runLeak(ws, leak) {
  const result = agents.runAgent(leak, ws.company);
  const type = /whats/i.test(leak.channel) ? 'whatsapp' : leak.kind === 'invoice' ? 'invoice' : leak.kind === 'ads' ? 'ads' : 'crm';
  const conn = store.db.connectors.find(c => c.workspaceId === ws.id && c.type === type);
  let delivery;
  try { delivery = await connectors.send(conn, { to: leak.contact, message: result.message }); }
  catch (e) { delivery = { status: 'failed', detail: e.message }; }
  const entry = { id: store.id('msg'), workspaceId: ws.id, leakId: leak.id, agent: leak.agent, channel: leak.channel,
    to: leak.contactName || leak.name, message: result.message, sequence: result.sequence, ...delivery, at: store.now() };
  store.db.outbox.unshift(entry);
  leak.status = 'working'; leak.lastRunAt = store.now();
  store.log(ws.id, `${leak.agent} ran on "${leak.name}" → ${delivery.status}`);
  store.save();
  return { result, entry };
}
function seedDemo(ws) {
  if (store.db.leaks.some(l => l.workspaceId === ws.id)) return;
  for (const type of Object.keys(connectors.TYPES))
    store.db.connectors.push({ id: store.id('conn'), workspaceId: ws.id, type, mode: 'demo', config: {}, createdAt: store.now() });
  [['Lead: pricing enquiry, no reply 2h', 850, 'lead', 'WhatsApp', 'Priya'],
   ['Abandoned checkout: Growth plan cart', 499, 'checkout', 'Website', 'Marcus'],
   ['Invoice #1042 unpaid 12 days', 2400, 'invoice', 'Email', 'Acme Clinics'],
   ['Meta ads: broad campaign, no sales', 620, 'ads', 'Meta Ads', 'Owner'],
   ['Customer asked to cancel', 499, 'save', 'WhatsApp', 'Sara']]
    .forEach(([name, amount, kind, channel, contactName]) => createLeak(ws, { name, amount, kind, channel, contactName }));
  const done = createLeak(ws, { name: 'Recovered: invoice #1031 paid after chase', amount: 1800, kind: 'invoice', channel: 'Email', contactName: 'Bright Dental' });
  done.status = 'recovered';
  store.log(ws.id, 'Demo workspace seeded (sample data, demo connectors).');
  store.save();
}
function dashboard(ws) {
  const leaks = store.db.leaks.filter(l => l.workspaceId === ws.id);
  const sum = s => leaks.filter(l => l.status === s).reduce((a, l) => a + l.amount, 0);
  return { workspace: { company: ws.company, plan: ws.plan, apiKey: ws.apiKey },
    kpi: { recovered: sum('recovered'), atRisk: sum('open') + sum('working'), open: leaks.filter(l => l.status !== 'recovered' && l.status !== 'lost').length },
    leaks, connectors: store.db.connectors.filter(c => c.workspaceId === ws.id).map(connectors.mask),
    connectorTypes: connectors.TYPES,
    outbox: store.db.outbox.filter(o => o.workspaceId === ws.id).slice(0, 30),
    activity: store.db.activity.filter(a => a.workspaceId === ws.id).slice(0, 30) };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), p = url.pathname;
  try {
    if (p === '/api/health') return json(res, 200, { ok: true, product: 'Revyntra AI — Revenue Recovery OS', agents: Object.keys(agents.AGENTS) });
    if (p === '/api/audit') { // free Revenue Leak Audit estimate, assumptions returned with it
      const q = Object.fromEntries(url.searchParams), n = k => Number(q[k]) || 0;
      const leak = n('leads') * n('leadValue') * 0.30 + n('carts') * n('cartValue') * 0.70 + n('invoices') * n('invoiceValue') * 0.15 + n('adSpend') * 0.20;
      return json(res, 200, { estimatedMonthlyLeak: Math.round(leak), assumptions: '30% of lead value lost to slow replies, 70% carts abandoned, 15% invoices late, 20% ad waste. Estimate only, not a guarantee.' });
    }
    if (p === '/api/auth/signup' && req.method === 'POST') {
      const { name, email, password, company } = await body(req);
      if (!name || !/@/.test(email || '') || String(password || '').length < 8 || !company)
        return json(res, 400, { error: 'Name, valid email, company and a password of 8+ characters are required.' });
      if (store.db.users.some(u => u.email === email.toLowerCase())) return json(res, 409, { error: 'Account exists — log in instead.' });
      const ws = { id: store.id('ws'), company, plan: 'pilot', apiKey: 'rvk_' + crypto.randomBytes(18).toString('hex'), createdAt: store.now() };
      const user = { id: store.id('usr'), name, email: email.toLowerCase(), passwordHash: auth.hashPassword(password), workspaceId: ws.id, createdAt: store.now() };
      store.db.workspaces.push(ws); store.db.users.push(user); seedDemo(ws); store.save();
      return json(res, 201, { token: auth.signToken(user), user: { name, email: user.email, company } });
    }
    if (p === '/api/auth/login' && req.method === 'POST') {
      const { email, password } = await body(req);
      const user = store.db.users.find(u => u.email === String(email || '').toLowerCase());
      if (!user || !auth.verifyPassword(String(password || ''), user.passwordHash)) return json(res, 401, { error: 'Wrong email or password.' });
      const ws = store.db.workspaces.find(w => w.id === user.workspaceId);
      return json(res, 200, { token: auth.signToken(user), user: { name: user.name, email: user.email, company: ws.company } });
    }
    const hook = p.match(/^\/api\/webhooks\/(lead|checkout|invoice|save|ads)$/);
    if (hook && req.method === 'POST') { // CRM / website / invoicing systems push real events here
      const ws = store.db.workspaces.find(w => w.apiKey === req.headers['x-revyntra-key']);
      if (!ws) return json(res, 401, { error: 'Invalid x-revyntra-key' });
      const b = await body(req);
      const leak = createLeak(ws, { ...b, kind: hook[1] });
      const ran = b.autoRun === false ? null : await runLeak(ws, leak);
      store.save();
      return json(res, 201, { leak, agentRan: !!ran, delivery: ran?.entry.status });
    }
    // everything below needs login
    const ws = wsOf(req), user = userOf(req);
    if (p.startsWith('/api/')) {
      if (!ws || !user) return json(res, 401, { error: 'Login required' });
      if (p === '/api/me') return json(res, 200, { user: { name: user.name, email: user.email }, ...dashboard(ws) });
      if (p === '/api/dashboard') return json(res, 200, dashboard(ws));
      if (p === '/api/leaks' && req.method === 'POST') { const leak = createLeak(ws, await body(req)); store.save(); return json(res, 201, { leak }); }
      const run = p.match(/^\/api\/leaks\/([\w-]+)\/run$/);
      if (run && req.method === 'POST') {
        const leak = store.db.leaks.find(l => l.id === run[1] && l.workspaceId === ws.id);
        if (!leak) return json(res, 404, { error: 'Leak not found' });
        return json(res, 200, await runLeak(ws, leak));
      }
      const patch = p.match(/^\/api\/leaks\/([\w-]+)$/);
      if (patch && req.method === 'PATCH') {
        const leak = store.db.leaks.find(l => l.id === patch[1] && l.workspaceId === ws.id);
        if (!leak) return json(res, 404, { error: 'Leak not found' });
        const { status } = await body(req);
        if (!['open', 'working', 'recovered', 'lost'].includes(status)) return json(res, 400, { error: 'Bad status' });
        leak.status = status; store.log(ws.id, `"${leak.name}" marked ${status} ($${leak.amount})`); store.save();
        return json(res, 200, { leak, kpi: dashboard(ws).kpi });
      }
      if (p === '/api/connectors' && req.method === 'POST') {
        const { type, mode, config } = await body(req);
        if (!connectors.TYPES[type]) return json(res, 400, { error: 'Unknown connector type' });
        let c = store.db.connectors.find(x => x.workspaceId === ws.id && x.type === type);
        if (!c) { c = { id: store.id('conn'), workspaceId: ws.id, type, createdAt: store.now() }; store.db.connectors.push(c); }
        c.mode = mode === 'live' ? 'live' : 'demo'; c.config = config || {};
        store.log(ws.id, `${connectors.TYPES[type].label} connector set to ${c.mode}`); store.save();
        return json(res, 200, { connector: connectors.mask(c), test: await connectors.test(c) });
      }
      const ctest = p.match(/^\/api\/connectors\/([\w-]+)\/test$/);
      if (ctest && req.method === 'POST') {
        const c = store.db.connectors.find(x => x.id === ctest[1] && x.workspaceId === ws.id);
        if (!c) return json(res, 404, { error: 'Connector not found' });
        return json(res, 200, await connectors.test(c));
      }
      if (p === '/api/import/csv' && req.method === 'POST') { // CRM / invoice export: name,amount,kind,channel,contactName
        const { csv } = await body(req);
        const rows = connectors.parseCsv(csv);
        const made = rows.map(r => createLeak(ws, { name: r.name, amount: r.amount, kind: r.kind, channel: r.channel, contactName: r.contactname }));
        store.save(); return json(res, 201, { imported: made.length, leaks: made });
      }
      return json(res, 404, { error: 'Not found' });
    }
    // static product site + app
    const file = p === '/' ? 'index.html' : p === '/app' || p === '/app.html' ? 'public/app.html'
      : p.replace(/^\//, '');
    const full = path.join(ROOT, file);
    if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
    const types = { '.html': 'text/html', '.xml': 'application/xml', '.txt': 'text/plain', '.jpg': 'image/jpeg', '.md': 'text/plain' };
    res.writeHead(200, { 'Content-Type': types[path.extname(full)] || 'application/octet-stream' });
    fs.createReadStream(full).pipe(res);
  } catch (e) { json(res, 500, { error: e.message }); }
});
server.start = (port = process.env.PORT || 3000) => server.listen(port, () => console.log('Revyntra AI product running on http://localhost:' + port + '  (app: /app)'));
if (require.main === module) server.start();
module.exports = server;
