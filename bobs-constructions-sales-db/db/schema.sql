-- Bob's Constructions — Sales & Jobs Database Schema

CREATE TABLE IF NOT EXISTS states (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,       -- e.g. NSW, VIC
  name TEXT NOT NULL               -- e.g. New South Wales
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit_price REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS job_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  month TEXT NOT NULL,             -- 'YYYY-MM'
  state_id INTEGER NOT NULL REFERENCES states(id),
  job_type_id INTEGER NOT NULL REFERENCES job_types(id),
  client_name TEXT NOT NULL,
  value REAL NOT NULL CHECK (value BETWEEN 300 AND 2000),
  completed_on TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS product_sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  month TEXT NOT NULL,             -- 'YYYY-MM'
  product_id INTEGER NOT NULL REFERENCES products(id),
  state_id INTEGER NOT NULL REFERENCES states(id),
  units_sold INTEGER NOT NULL,
  revenue REAL NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_jobs_month ON jobs(month);
CREATE INDEX IF NOT EXISTS idx_sales_month ON product_sales(month);
