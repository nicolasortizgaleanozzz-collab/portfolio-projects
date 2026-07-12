const root = getComputedStyle(document.documentElement);
const cssVar = (name) => root.getPropertyValue(name).trim();

const colors = {
  series1: cssVar('--series-1') || '#2a78d6',
  series1Soft: cssVar('--series-1-soft') || '#cde2fb',
  grid: cssVar('--gridline') || '#e1e0d9',
  textSecondary: cssVar('--text-secondary') || '#52514e',
  textMuted: cssVar('--text-muted') || '#898781',
  good: cssVar('--good') || '#006300',
};

Chart.defaults.font.family = 'system-ui, -apple-system, "Segoe UI", sans-serif';
Chart.defaults.color = colors.textSecondary;

const currency = (n) =>
  new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(n);

const monthLabel = (m) => {
  const [y, mo] = m.split('-');
  return new Date(Number(y), Number(mo) - 1, 1).toLocaleDateString('en-AU', { month: 'short', year: '2-digit' });
};

let trendChart, stateChart, productsChart;

async function fetchJson(url) {
  const res = await fetch(url);
  return res.json();
}

function renderKpis(stats) {
  const grid = document.getElementById('kpi-grid');
  const deltaHtml = stats.growthPct === null
    ? '<div class="kpi-delta neutral">First month on record</div>'
    : `<div class="kpi-delta ${stats.growthPct >= 0 ? 'up' : 'down'}">${stats.growthPct >= 0 ? '▲' : '▼'} ${Math.abs(stats.growthPct)}% vs previous month</div>`;

  grid.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Total revenue</div>
      <div class="kpi-value">${currency(stats.totalRevenue)}</div>
      ${deltaHtml}
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Jobs completed</div>
      <div class="kpi-value">${stats.jobCount}</div>
      <div class="kpi-delta">${currency(stats.jobRevenue)} in job revenue</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Items sold</div>
      <div class="kpi-value">${stats.itemsSold.toLocaleString('en-AU')}</div>
      <div class="kpi-delta">${currency(stats.salesRevenue)} in retail sales</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Avg. job value</div>
      <div class="kpi-value">${currency(stats.jobCount ? stats.jobRevenue / stats.jobCount : 0)}</div>
      <div class="kpi-delta neutral">Range: $300 - $2,000</div>
    </div>
  `;
}

function renderTrend(overview, selectedMonth) {
  const ctx = document.getElementById('trend-chart');
  const labels = overview.map((s) => monthLabel(s.month));
  const data = overview.map((s) => s.totalRevenue);

  if (trendChart) trendChart.destroy();
  trendChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Total revenue',
        data,
        borderColor: colors.series1,
        backgroundColor: colors.series1Soft,
        borderWidth: 2,
        pointRadius: 4,
        pointBackgroundColor: colors.series1,
        fill: true,
        tension: 0.25,
      }],
    },
    options: {
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: { label: (item) => currency(item.parsed.y) },
        },
      },
      scales: {
        x: { grid: { display: false } },
        y: {
          grid: { color: colors.grid },
          ticks: { callback: (v) => currency(v) },
        },
      },
    },
  });
}

function renderStateChart(stats) {
  const ctx = document.getElementById('state-chart');
  if (stateChart) stateChart.destroy();
  stateChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: stats.revenueByState.map((s) => s.state),
      datasets: [{
        label: 'Revenue',
        data: stats.revenueByState.map((s) => s.totalRevenue),
        backgroundColor: colors.series1,
        borderRadius: 4,
        maxBarThickness: 36,
      }],
    },
    options: {
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (item) => currency(item.parsed.y) } },
      },
      scales: {
        x: { grid: { display: false } },
        y: { grid: { color: colors.grid }, ticks: { callback: (v) => currency(v) } },
      },
    },
  });
}

function renderProductsChart(stats) {
  const ctx = document.getElementById('products-chart');
  if (productsChart) productsChart.destroy();
  productsChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: stats.topProducts.map((p) => p.product),
      datasets: [{
        label: 'Revenue',
        data: stats.topProducts.map((p) => p.revenue),
        backgroundColor: colors.series1,
        borderRadius: 4,
      }],
    },
    options: {
      indexAxis: 'y',
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (item) => currency(item.parsed.x) } },
      },
      scales: {
        x: { grid: { color: colors.grid }, ticks: { callback: (v) => currency(v) } },
        y: { grid: { display: false } },
      },
    },
  });
}

function renderJobsTable(stats) {
  const tbody = document.querySelector('#jobs-table tbody');
  tbody.innerHTML = stats.jobsByType
    .map((j) => `<tr><td>${j.jobType}</td><td>${j.jobCount}</td><td>${currency(j.revenue)}</td></tr>`)
    .join('');
}

async function renderMonth(month, overview) {
  const stats = await fetchJson(`/api/stats/${month}`);
  renderKpis(stats);
  renderTrend(overview, month);
  renderStateChart(stats);
  renderProductsChart(stats);
  renderJobsTable(stats);
}

async function init() {
  const months = await fetchJson('/api/months');
  const select = document.getElementById('month-select');
  select.innerHTML = months.map((m) => `<option value="${m}">${monthLabel(m)}</option>`).join('');
  const latest = months[months.length - 1];
  select.value = latest;

  const overview = await fetchJson('/api/stats/overview');
  await renderMonth(latest, overview);

  select.addEventListener('change', () => renderMonth(select.value, overview));
}

init();
