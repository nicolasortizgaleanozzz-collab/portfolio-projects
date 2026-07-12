// Seeds the Bob's Constructions database with 12 months of realistic,
// steadily-growing sales and jobs data across Australia.

const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

const DB_PATH = path.join(__dirname, 'bobs_constructions.db');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

// Deterministic PRNG so the "portfolio" data is reproducible across runs.
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20260712);
const randInt = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
const pick = (arr) => arr[randInt(0, arr.length - 1)];

const STATES = [
  ['NSW', 'New South Wales'],
  ['VIC', 'Victoria'],
  ['QLD', 'Queensland'],
  ['WA', 'Western Australia'],
  ['SA', 'South Australia'],
  ['TAS', 'Tasmania'],
  ['ACT', 'Australian Capital Territory'],
  ['NT', 'Northern Territory'],
];

const PRODUCTS = [
  ['Claw Hammer', 'Hand Tools', 24.95],
  ['Rubber Mallet', 'Hand Tools', 18.5],
  ['Screwdriver Set (6pc)', 'Hand Tools', 32.0],
  ['Adjustable Wrench Set', 'Hand Tools', 45.0],
  ['Spirit Level 600mm', 'Hand Tools', 28.75],
  ['Measuring Tape 8m', 'Hand Tools', 15.9],
  ['Cordless Power Drill', 'Power Tools', 129.0],
  ['Circular Saw', 'Power Tools', 159.0],
  ['Angle Grinder', 'Power Tools', 99.0],
  ['Nail Box (5kg, mixed)', 'Fasteners', 22.4],
  ['Timber Screws (500pk)', 'Fasteners', 19.9],
  ['Timber Plank (Pine, 2.4m)', 'Building Materials', 12.6],
  ['Cement Bag (20kg)', 'Building Materials', 11.3],
  ['Exterior Paint (10L)', 'Building Materials', 74.0],
  ['Safety Helmet', 'Safety Gear', 21.0],
  ['Work Gloves (pair)', 'Safety Gear', 9.5],
  ['Extension Ladder 4m', 'Access Equipment', 149.0],
];

const JOB_TYPES = [
  'Kitchen Renovation',
  'Bathroom Renovation',
  'Deck Building',
  'Fence Installation',
  'Roof Repair',
  'Small Home Extension',
  'Garage Build',
  'Patio Construction',
  'Shed Assembly',
  'Driveway Paving',
];

const FIRST_NAMES = ['Jack', 'Olivia', 'Noah', 'Charlotte', 'William', 'Mia', 'Liam', 'Ava', 'Ethan', 'Isla', 'Lucas', 'Grace', 'Henry', 'Zoe', 'Oscar', 'Ruby'];
const LAST_NAMES = ['Smith', 'Jones', 'Williams', 'Brown', 'Wilson', 'Taylor', 'Nguyen', 'Anderson', 'Clarke', 'Mitchell', 'Kelly', 'Harris', 'Walker', 'Baker', 'Campbell'];

// Last 12 months ending at the current month.
function last12Months() {
  const months = [];
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return months;
}

function main() {
  if (fs.existsSync(DB_PATH)) fs.unlinkSync(DB_PATH);
  const db = new DatabaseSync(DB_PATH);
  db.exec(fs.readFileSync(SCHEMA_PATH, 'utf8'));

  const insertState = db.prepare('INSERT INTO states (code, name) VALUES (?, ?)');
  const stateIds = STATES.map(([code, name]) => insertState.run(code, name).lastInsertRowid);

  const insertProduct = db.prepare('INSERT INTO products (name, category, unit_price) VALUES (?, ?, ?)');
  const productRows = PRODUCTS.map(([name, category, price]) => ({
    id: insertProduct.run(name, category, price).lastInsertRowid,
    price,
  }));

  const insertJobType = db.prepare('INSERT INTO job_types (name) VALUES (?)');
  const jobTypeIds = JOB_TYPES.map((name) => insertJobType.run(name).lastInsertRowid);

  const insertJob = db.prepare(`
    INSERT INTO jobs (month, state_id, job_type_id, client_name, value, completed_on)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertSale = db.prepare(`
    INSERT INTO product_sales (month, product_id, state_id, units_sold, revenue)
    VALUES (?, ?, ?, ?, ?)
  `);

  const months = last12Months();

  // Fixed baseline demand per state / product, established once so month-
  // over-month change is driven by the growth curve rather than by fresh
  // randomness each month (which would create artificial dips).
  const stateJobBaseline = new Map(stateIds.map((id) => [id, randInt(6, 11)]));
  const productUnitBaseline = new Map(
    stateIds.flatMap((stateId) =>
      productRows.map(({ id: productId }) => [`${stateId}:${productId}`, randInt(5, 16)])
    )
  );

  // Growth curve: steady upward trend across the 12 months, with only a
  // small +/-3% wobble per state/product so every headline stat in the
  // dashboard reads positive month-over-month.
  months.forEach((month, monthIndex) => {
    const growth = 1 + monthIndex * 0.05; // ~5% steady growth per month

    // --- Construction jobs across every state (300-2000 AUD per job) ---
    stateIds.forEach((stateId) => {
      const noise = 0.99 + rand() * 0.02; // +/-1%
      const jobCount = Math.max(1, Math.round(stateJobBaseline.get(stateId) * growth * noise));
      for (let j = 0; j < jobCount; j++) {
        const jobTypeId = pick(jobTypeIds);
        const client = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
        const value = randInt(300, 2000);
        const day = String(randInt(1, 28)).padStart(2, '0');
        insertJob.run(month, stateId, jobTypeId, client, value, `${month}-${day}`);
      }
    });

    // --- Retail sales of construction items, per product per state ---
    stateIds.forEach((stateId) => {
      productRows.forEach(({ id: productId, price }) => {
        const noise = 0.99 + rand() * 0.02; // +/-1%
        const baseUnits = productUnitBaseline.get(`${stateId}:${productId}`);
        const units = Math.max(1, Math.round(baseUnits * growth * noise));
        const revenue = Math.round(units * price * 100) / 100;
        insertSale.run(month, productId, stateId, units, revenue);
      });
    });
  });

  db.close();

  console.log(`Seeded database at ${DB_PATH}`);
  console.log(`Months: ${months[0]} .. ${months[months.length - 1]}`);
}

main();
