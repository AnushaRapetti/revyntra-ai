# Revyntra AI — Revenue Recovery OS

**Recover Every Dollar.** Revyntra AI finds and recovers revenue businesses lose from slow lead replies, abandoned checkout, unpaid invoices, unhappy customers and wasted ad spend.

- Website: https://revyntra.co.in
- Instagram: https://www.instagram.com/revyntra.ai/
- Contact: hello@revyntra.co.in
- Founder & Managing Director: Anusha Rapetti, Hyderabad, India — serving clients globally.

## What's in this repo

`index.html` is the complete public product site (single file, works offline after load):

- **Website** — product story, five AI recovery agents, how-it-works, FAQ.
- **Login + Dashboard demo** — enter name/email/company to open a demo workspace (no password asked or stored; data stays in browser local storage). Interactive recovery pipeline: add leaks, filter by agent/status, run AI Recovery to draft a recovery message, mark recovered/lost, live Money Recovered / Money At Risk / ROI KPIs.
- **Free Revenue Leak Audit** — calculator with assumptions shown on the page, plus audit request form (opens email to hello@revyntra.co.in).
- **Pricing** — Starter $199/mo, Growth $499/mo, Scale $999/mo (yearly = 10× monthly, 2 months free). 14-day pilot after free audit.

## Honest status (no fake claims)

- The dashboard on this site is a **demo with sample data**, clearly labelled. It does not connect to any real WhatsApp/CRM/invoice/ad account.
- Live client workspaces, channel connections, agent sending, secure client login and subscription payment links are set up **per client during onboarding**, after the free audit and a written pilot agreement.
- Audit figures are estimates using the assumptions printed on the page — not a guarantee of recovered revenue.
- This repository is public information/demo only. The actual Revyntra AI service is chargeable. No secrets or customer data are stored here.

## Agents

1. **Speed-to-Lead** — reply in minutes, qualify, book meetings.
2. **Checkout Recovery** — timed abandoned-cart recovery sequences.
3. **Invoice Chaser** — polite persistent follow-up until paid.
4. **Ad Leak Detector** — finds ad spend with no revenue.
5. **Save Agent** — detects refund/churn risk and sends a save offer.

## The product (backend + app) — run it

Zero-dependency Node 18+ product, not just a landing page:

```bash
npm start        # website http://localhost:3000 · product app http://localhost:3000/app
npm test         # end-to-end customer-flow test (signup→webhook→agent→recovered KPI)
```

- `server.js` + `src/app.js` — REST API, static site, webhooks
  (`POST /api/webhooks/lead|checkout|invoice|save|ads`, header `x-revyntra-key`)
- `src/auth.js` — secure signup/login (scrypt password hashing, signed sessions)
- `src/agents.js` — the 5 recovery agents: message drafting, follow-up
  sequences, SLA + priority scoring
- `src/connectors.js` — WhatsApp (Meta Cloud API live mode), CRM, invoicing,
  website/checkout, ads; demo mode sends to Outbox only, CSV import included
- `public/app.html` — customer product UI: login → connect → pipeline →
  agent outbox → Money Recovered KPI (see `CUSTOMER-FLOW.md`)
- Data: `data/db.json` (gitignored, created on first run). Set
  `SESSION_SECRET` in production (`.env.example`).

Demo login: use "One-click demo workspace" in `/app`
(demo@revyntra.co.in). Sample data and demo connectors are labelled;
live customer messaging requires the client's own channel credentials
entered during onboarding.
