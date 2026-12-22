'use strict';
// The product: five recovery agents. Each turns a revenue leak into a
// timed, channel-ready recovery sequence. Deterministic rules today;
// an LLM provider can be plugged into draft() without changing the API.
const AGENTS = {
  'Speed-to-Lead': { kind: 'lead', slaMinutes: 5, steps: ['Instant reply + qualify', 'Book meeting', 'Day-1 follow-up', 'Day-3 value nudge'] },
  'Checkout Recovery': { kind: 'checkout', slaMinutes: 60, steps: ['Cart reminder (1h)', 'Help / objection reply (6h)', 'Incentive within approved limit (24h)'] },
  'Invoice Chaser': { kind: 'invoice', slaMinutes: 1440, steps: ['Polite reminder + payment link', 'Due-date reminder', 'Escalation to owner'] },
  'Ad Leak Detector': { kind: 'ads', slaMinutes: 1440, steps: ['Flag spend with no revenue', 'Suggest pause / budget shift', 'Owner approval before change'] },
  'Save Agent': { kind: 'save', slaMinutes: 120, steps: ['Acknowledge + diagnose', 'Save offer within approved limit', 'Win-back check-in'] },
};
const KIND_TO_AGENT = Object.fromEntries(Object.entries(AGENTS).map(([n, a]) => [a.kind, n]));
const money = n => '$' + Number(n || 0).toLocaleString('en-US');
function draft(leak, company) {
  const first = String(leak.contactName || leak.name || 'there').split(/[\s:,-]/)[0] || 'there';
  const amt = money(leak.amount);
  const t = {
    'Speed-to-Lead': `Hi ${first}, thanks for enquiring with ${company}. I can help right away — would a quick 10-minute call today work to go through pricing and next steps?`,
    'Checkout Recovery': `Hi ${first}, you left items worth ${amt} in your ${company} cart. Want me to hold them for you and finish checkout in one tap? Reply here if anything stopped you — I'll fix it.`,
    'Invoice Chaser': `Hi ${first}, a friendly reminder from ${company}: invoice of ${amt} is awaiting payment. Here is your secure payment link. Please tell us if you need anything from our side to release it.`,
    'Ad Leak Detector': `Owner alert (${company}): ${leak.name} spent ${amt} with no attributed revenue. Recommendation: pause or shift budget to the winning campaign. Approve to apply.`,
    'Save Agent': `Hi ${first}, sorry we let you down. Before you cancel (${amt} at stake), tell me what went wrong — I can offer a fix or a better plan today.`,
  };
  return t[leak.agent] || t['Speed-to-Lead'];
}
function priority(leak) { // 0-100: value x urgency
  const ageH = Math.max(0, (Date.now() - new Date(leak.createdAt)) / 36e5);
  return Math.min(100, Math.round(Math.min(60, leak.amount / 50) + Math.min(40, ageH * 2)));
}
function runAgent(leak, company) {
  const a = AGENTS[leak.agent] || AGENTS['Speed-to-Lead'];
  return { agent: leak.agent, message: draft(leak, company), sequence: a.steps, slaMinutes: a.slaMinutes, priority: priority(leak) };
}
module.exports = { AGENTS, KIND_TO_AGENT, draft, runAgent, priority };
