# Revyntra AI — Customer Flow (what a buyer actually gets)

**Product in one line:** AI agents that recover money a business is already
losing — slow lead replies, abandoned checkout, unpaid invoices, customers
about to cancel, and ad spend with no sales. Dashboard proves it in dollars:
**Money Recovered vs Money At Risk.**

## The flow a customer walks through

1. **See it** — revyntra.co.in explains the leak, the 5 agents, pricing
   ($199 / $499 / $999 per month, 14-day pilot).
2. **Try it** — "Open the product" → `/app` → one-click demo workspace or
   create a real workspace (name, company, email, password — secure hashed
   login, your own private workspace + webhook key).
3. **Connect** — WhatsApp Business, CRM, Invoicing, Website/Checkout, Ads.
   Demo connectors work instantly; live mode uses the customer's own
   credentials (e.g. Meta WhatsApp Cloud API) entered at onboarding.
   CRM/website/invoicing can also push real events to
   `POST /api/webhooks/lead|checkout|invoice` or import by CSV.
4. **Agents work** — a new lead/checkout/invoice becomes a "leak", the right
   agent runs automatically: message drafted and sent (live) or saved to
   Outbox (demo), with a timed follow-up sequence.
5. **Money moves** — mark recovered (or payment webhook confirms) and
   Money Recovered KPI rises. Owner sees exactly which agent earned it.
6. **Pay & grow** — after free Revenue Leak Audit + pilot, payment link for
   the chosen plan; agents keep working 24/7, weekly recovered-revenue report.

## What is real today vs per-client onboarding (honest status)

Real and working in this repo (tested, `npm test`): backend server, signup/
login, multi-tenant workspaces, 5 agent engines with sequences, connector
framework, webhooks, CSV import, outbox, KPIs, audit calculator, product UI.

Per client at onboarding: live WhatsApp number/template approval, their CRM/
invoice/ad account credentials, agent tone + discount limits, payment link,
hosting/domain deploy. Demo mode never messages real customers and is
labelled everywhere. No guaranteed-revenue claims.
