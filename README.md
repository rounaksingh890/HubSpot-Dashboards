# Sales Hub — Reporting & Dashboards (HubSpot-style demo)

A full, self-contained sales-reporting suite built to **look and behave like HubSpot's
Reporting workspace**. Designed as a portfolio / client-showcase piece: it reads like
genuine past work, not a one-off mock. Every figure is anonymised demo data, and **all
KPIs reconcile across every dashboard** because they derive from one source of truth.

## How to open

Just double-click **`index.html`** — it runs in any browser, no install, no internet
(fully offline; no external fonts or libraries). To serve it instead:

```
cd hubspot-sales-dashboards
python -m http.server 4178
# open http://localhost:4178
```

## What's inside — 7 dashboards (simplest → most complex)

| # | Dashboard | What it shows |
|---|-----------|---------------|
| 1 | **Sales Overview** | Executive scorecards, 3D bookings chart, target-attainment gauge, stage + revenue mix |
| 2 | **New Logos — Annual Target & Pipeline** | 3D commit chart vs quota, pipeline summary, ranked opportunities, component/category/sales-category breakdowns |
| 3 | **Momentum** | Week-over-week deal movement — advanced vs slipped, new pipeline, won, lost & abandoned |
| 4 | **Outbound Engine & Named Accounts** | Cold-outbound conversion funnel, active campaigns, top-tier coverage, leads in discussion |
| 5 | **Existing Accounts — Upsell & Cross-sell** | Expansion momentum + expansion-vs-target attainment |
| 6 | **Revenue & Expansion Rankings** | Install base ranked by trailing-12-month ARR + top 10 expansion opportunities |
| 7 | **Forecast & Pipeline Analytics** | Pacing line, commit/best-case/weighted forecast, stage distribution, win-rate & sales-cycle, ATV vs TCV |

## Things to click (just like HubSpot)

- **Dashboard switcher** — left sidebar or the title dropdown in the toolbar.
- **Filters** — Pipeline (New Logos / Existing / Both), deal **Owner**, and **Close-date**
  range. Filters recompute every KPI, chart and table live.
- **Any report card** → opens a full **report view** with *Visualization*, *Underlying
  data* (the exact records behind it) and *About this report* tabs.
- **Any deal row** → opens a **record drawer** showing the deal properties and the live
  **Annual Target Value** and **Total Contract Value** calculations.
- **Theme toggle** (sun/moon, top-right) — polished dark and light themes.
- **⌘K / search** — jump to any dashboard or deal.

## The revenue model (from the brief)

Three revenue components per opportunity — **Activation** (one-off), **SaaS subscription
(MRR)**, **Professional services** (one-off or recurring) — feed two metrics that are
reported separately and never mixed:

- **Annual Target Value (2026)** = Activation + Prof. services (2026) + **MRR × active
  subscription months in 2026** → drives quota attainment.
- **Total Contract Value (TCV)** = Activation + Prof. services + **36 × MRR** → 3-year value.

Two independent pipelines (**New Logos**, **Existing Customers**) can be reported
individually or combined, on every dashboard.

## Files

```
index.html            chrome + script order
assets/
  styles.css          theme, HubSpot chrome, 3D charts, cards, tables, modal/drawer
  format.js           number/date formatters + icon kit
  data.js             single source of truth (deals, install base, outbound, targets)
  charts.js           3D bars, depth donut, funnel, gauge, line, breakdown/progress bars
  dashboards.js       metric model (derives everything from data.js) + the 7 renderers
  app.js              routing, filters, report modal, deal drawer, menus, theme, search
```

> All account names, figures and campaigns are fictional sample data.
