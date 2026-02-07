// db.js
import sqlite3 from "sqlite3";

export const db = new sqlite3.Database("./pantry.db");

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS pantry_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      item_name TEXT,
      category TEXT,
      quantity REAL,
      unit TEXT,
      purchase_date TEXT,
      estimated_expiry TEXT
    )
  `);
});
