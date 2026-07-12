# Bob's Constructions — Sales & Jobs Statistics

A small full-stack demo built for **Bob's Constructions**, a fictional hardware
retailer and construction contractor. It tracks two things every month, across
every Australian state and territory:

- **Retail sales** of construction items (hammers, drills, cement, timber, paint, etc.)
- **Construction jobs** completed (kitchen renos, decks, fencing, roofing, etc.),
  each valued between **$300 and $2,000 AUD**

The seed data is generated with a steady month-over-month growth trend, so the
dashboard tells a consistently positive growth story (~50% revenue growth over
the trailing 12 months).

## Stack

- **Database:** SQLite, via Node's built-in `node:sqlite` module (no native
  dependencies to compile — requires Node 22.5+)
- **Backend:** a zero-dependency Node.js HTTP server exposing a small JSON API
- **Frontend:** static HTML/CSS/JS dashboard using Chart.js (vendored locally,
  no CDN/network dependency) with light and dark mode support

## Getting started

```bash
npm run seed   # (re)generates db/bobs_constructions.db with 12 months of data
npm start      # serves the API + dashboard at http://localhost:3000
```

## Data model

| Table | Description |
|---|---|
| `states` | The 8 Australian states/territories |
| `products` | Hardware/tool catalogue (name, category, unit price) |
| `job_types` | Types of construction jobs Bob's crews take on |
| `jobs` | One row per completed job: month, state, type, client, value ($300-$2000), completion date |
| `product_sales` | One row per product/state/month: units sold and revenue |

## API

| Endpoint | Description |
|---|---|
| `GET /api/months` | List of months with data, oldest to newest |
| `GET /api/stats/:month` | Full stats for one month: revenue, job count, items sold, growth vs. previous month, revenue by state, top products, jobs by type |
| `GET /api/stats/overview` | Stats for every month (used to draw the trend chart) |

## Dashboard

Open `http://localhost:3000` after running `npm start`:

- **Bob's Constructions** logo in the top-left corner. Drop your own logo in at
  `public/logo.png` — the header loads it automatically. Until that file exists
  it falls back to the bundled `public/logo.svg` emblem, so the page never shows
  a broken image.
- KPI cards: total revenue, jobs completed, items sold, average job value
- 12-month revenue trend line chart
- Revenue by state bar chart
- Top-selling items bar chart
- Jobs-by-type table for the selected month

All data is synthetic and generated purely for demonstration/portfolio purposes.
