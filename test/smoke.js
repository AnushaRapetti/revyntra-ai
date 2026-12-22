'use strict';
// End-to-end customer flow test: signup → login → connectors → webhook lead
// → agent runs → outbox → mark recovered → KPI moves. Run: npm test
process.env.REVYNTRA_DB = require('path').join(require('os').tmpdir(), 'revyntra-test-' + Date.now() + '.json');
const server = require('../src/app.js');
(async () => {
  await new Promise(r => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const call = async (p, opt = {}) => { const r = await fetch(base + p, { ...opt, headers: { 'Content-Type': 'application/json', ...(opt.headers || {}) } });
    const d = await r.json(); if (!r.ok) throw new Error(p + ' ' + r.status + ' ' + JSON.stringify(d)); return d; };
  const assert = (c, m) => { if (!c) throw new Error('FAIL: ' + m); console.log('✓', m); };
  assert((await call('/api/health')).ok, 'health + 5 agents');
  const su = await call('/api/auth/signup', { method: 'POST', body: JSON.stringify({ name: 'Test Founder', company: 'Test Co', email: 'test@example.com', password: 'password123' }) });
  assert(su.token, 'signup creates workspace + token');
  const H = { Authorization: 'Bearer ' + su.token };
  const li = await call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'test@example.com', password: 'password123' }) });
  assert(li.token, 'login works');
  let dash = await call('/api/dashboard', { headers: H });
  assert(dash.connectors.length === 5 && dash.leaks.length >= 5, 'demo connectors + sample pipeline seeded');
  assert(dash.kpi.recovered === 1800, 'KPI recovered seeded $1,800');
  const hook = await call('/api/webhooks/lead', { method: 'POST', headers: { 'x-revyntra-key': dash.workspace.apiKey },
    body: JSON.stringify({ name: 'Lead: WhatsApp pricing enquiry', amount: 1500, contactName: 'Rahul', channel: 'WhatsApp' }) });
  assert(hook.agentRan && hook.delivery === 'demo-queued', 'webhook lead auto-runs Speed-to-Lead (demo outbox)');
  const inv = await call('/api/leaks', { method: 'POST', headers: H, body: JSON.stringify({ name: 'Invoice #77 unpaid', amount: 2000, kind: 'invoice', channel: 'Email', contactName: 'Acme' }) });
  const ran = await call('/api/leaks/' + inv.leak.id + '/run', { method: 'POST', headers: H });
  assert(/payment link/i.test(ran.entry.message), 'Invoice Chaser drafts message with payment link');
  const csv = await call('/api/import/csv', { method: 'POST', headers: H, body: JSON.stringify({ csv: 'name,amount,kind,channel,contactName\nCRM lead stale,900,lead,CRM,Meera' }) });
  assert(csv.imported === 1, 'CRM CSV import works');
  const marked = await call('/api/leaks/' + inv.leak.id, { method: 'PATCH', headers: H, body: JSON.stringify({ status: 'recovered' }) });
  assert(marked.kpi.recovered === 3800, 'marking recovered moves Money Recovered KPI to $3,800');
  const audit = await call('/api/audit?leads=100&leadValue=500&carts=50&cartValue=200&invoices=10&invoiceValue=1000&adSpend=5000');
  assert(audit.estimatedMonthlyLeak > 0 && audit.assumptions, 'free audit calculator with assumptions');
  console.log('\nALL TESTS PASSED — customer flow works end to end.');
  server.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
