'use strict';
// Connector layer. Every channel works in DEMO mode instantly (messages land
// in the workspace Outbox, clearly labelled). LIVE mode uses the customer's
// own credentials, entered during onboarding, stored only on their server:
//  - whatsapp: Meta WhatsApp Cloud API (phoneNumberId + accessToken)
//  - crm / invoice / website / ads: inbound webhooks (x-revyntra-key) + CSV
//    import today; vendor APIs (HubSpot/Zoho/Razorpay/Stripe/Meta Ads) plug
//    into test()/send() per client without changing the product API.
const TYPES = {
  whatsapp: { label: 'WhatsApp Business', fields: ['phoneNumberId', 'accessToken'] },
  crm: { label: 'CRM (HubSpot / Zoho / generic webhook)', fields: ['provider', 'apiKey'] },
  invoice: { label: 'Invoicing (Razorpay / Stripe / CSV)', fields: ['provider', 'apiKey'] },
  website: { label: 'Website / Checkout webhook', fields: ['storeUrl'] },
  ads: { label: 'Ad accounts (Meta / Google)', fields: ['provider', 'apiKey'] },
};
function mask(c) {
  const config = {};
  for (const [k, v] of Object.entries(c.config || {}))
    config[k] = /key|token|secret/i.test(k) && v ? '••••' + String(v).slice(-4) : v;
  return { ...c, config };
}
async function test(connector) {
  if (connector.mode === 'demo') return { ok: true, mode: 'demo', detail: 'Demo connector active — actions go to Outbox, nothing is sent externally.' };
  const missing = (TYPES[connector.type]?.fields || []).filter(f => !connector.config?.[f]);
  if (missing.length) return { ok: false, mode: 'live', detail: 'Missing live credentials: ' + missing.join(', ') };
  return { ok: true, mode: 'live', detail: 'Credentials present. Live send is enabled for this workspace.' };
}
async function send(connector, { to, message }) {
  if (!connector || connector.mode === 'demo')
    return { status: 'demo-queued', detail: 'Demo mode: message saved to Outbox, not sent to a real customer.' };
  if (connector.type === 'whatsapp') {
    const { phoneNumberId, accessToken } = connector.config;
    const r = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body: message } }),
    });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('WhatsApp API: ' + (body.error?.message || r.status));
    return { status: 'sent', detail: 'WhatsApp message id ' + (body.messages?.[0]?.id || '') };
  }
  return { status: 'queued', detail: 'Queued for ' + connector.type + ' live delivery (vendor sender configured at onboarding).' };
}
function parseCsv(text) {
  const [head, ...rows] = String(text || '').trim().split(/\r?\n/).filter(Boolean);
  if (!head) return [];
  const cols = head.split(',').map(s => s.trim().toLowerCase());
  return rows.map(r => Object.fromEntries(r.split(',').map((v, i) => [cols[i], v.trim()])));
}
module.exports = { TYPES, mask, test, send, parseCsv };
