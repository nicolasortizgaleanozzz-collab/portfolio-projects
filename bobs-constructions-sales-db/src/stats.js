// Read-only queries that turn the raw jobs / product_sales tables into
// monthly statistics for Bob's Constructions.

const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = path.join(__dirname, '..', 'db', 'bobs_constructions.db');

function openDb() {
  return new DatabaseSync(DB_PATH, { readOnly: true });
}

function listMonths(db) {
  return db
    .prepare('SELECT DISTINCT month FROM jobs ORDER BY month')
    .all()
    .map((r) => r.month);
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function getMonthlyStats(db, month) {
  const months = listMonths(db);
  const idx = months.indexOf(month);
  if (idx === -1) return null;
  const prevMonth = idx > 0 ? months[idx - 1] : null;

  const jobsSummary = db
    .prepare(
      'SELECT COUNT(*) AS jobCount, COALESCE(SUM(value), 0) AS jobRevenue FROM jobs WHERE month = ?'
    )
    .get(month);

  const salesSummary = db
    .prepare(
      'SELECT COALESCE(SUM(units_sold), 0) AS itemsSold, COALESCE(SUM(revenue), 0) AS salesRevenue FROM product_sales WHERE month = ?'
    )
    .get(month);

  const totalRevenue = round2(jobsSummary.jobRevenue + salesSummary.salesRevenue);

  let growthPct = null;
  if (prevMonth) {
    const prevJobs = db
      .prepare('SELECT COALESCE(SUM(value), 0) AS jobRevenue FROM jobs WHERE month = ?')
      .get(prevMonth);
    const prevSales = db
      .prepare('SELECT COALESCE(SUM(revenue), 0) AS salesRevenue FROM product_sales WHERE month = ?')
      .get(prevMonth);
    const prevTotal = prevJobs.jobRevenue + prevSales.salesRevenue;
    if (prevTotal > 0) growthPct = round2(((totalRevenue - prevTotal) / prevTotal) * 100);
  }

  const revenueByState = db
    .prepare(
      `
      SELECT s.code AS state, s.name AS stateName,
        COALESCE(SUM(j.value), 0) AS jobRevenue,
        (SELECT COALESCE(SUM(ps.revenue), 0) FROM product_sales ps WHERE ps.state_id = s.id AND ps.month = ?) AS salesRevenue
      FROM states s
      LEFT JOIN jobs j ON j.state_id = s.id AND j.month = ?
      GROUP BY s.id
      ORDER BY (jobRevenue + salesRevenue) DESC
      `
    )
    .all(month, month)
    .map((r) => ({
      state: r.state,
      stateName: r.stateName,
      totalRevenue: round2(r.jobRevenue + r.salesRevenue),
    }));

  const topProducts = db
    .prepare(
      `
      SELECT p.name AS product, p.category AS category,
        SUM(ps.units_sold) AS unitsSold, SUM(ps.revenue) AS revenue
      FROM product_sales ps
      JOIN products p ON p.id = ps.product_id
      WHERE ps.month = ?
      GROUP BY p.id
      ORDER BY revenue DESC
      LIMIT 5
      `
    )
    .all(month)
    .map((r) => ({ ...r, revenue: round2(r.revenue) }));

  const jobsByType = db
    .prepare(
      `
      SELECT jt.name AS jobType, COUNT(*) AS jobCount, SUM(j.value) AS revenue
      FROM jobs j
      JOIN job_types jt ON jt.id = j.job_type_id
      WHERE j.month = ?
      GROUP BY jt.id
      ORDER BY revenue DESC
      `
    )
    .all(month)
    .map((r) => ({ ...r, revenue: round2(r.revenue) }));

  return {
    month,
    totalRevenue,
    jobCount: jobsSummary.jobCount,
    jobRevenue: round2(jobsSummary.jobRevenue),
    itemsSold: salesSummary.itemsSold,
    salesRevenue: round2(salesSummary.salesRevenue),
    growthPct,
    revenueByState,
    topProducts,
    jobsByType,
  };
}

function getYearOverview(db) {
  return listMonths(db).map((month) => getMonthlyStats(db, month));
}

module.exports = { openDb, listMonths, getMonthlyStats, getYearOverview };
