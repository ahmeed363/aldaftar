import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const dbDir = path.join(process.cwd(), 'data');
const dbPath = path.join(dbDir, 'microbiz.db');

// Ensure data directory exists
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Create or open database
export const db = new Database(dbPath);

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Initialize tables
export const initDatabase = () => {
  // Users table - Updated for username-based auth
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      email TEXT,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Transactions table
  db.exec(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
      amount REAL NOT NULL,
      note TEXT,
      payment_method TEXT DEFAULT 'نقدي' CHECK(payment_method IN ('نقدي', 'تطبيق', 'أجل')),
      date TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // License table
  db.exec(`
    CREATE TABLE IF NOT EXISTS license_info (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_id TEXT UNIQUE NOT NULL,
      license_type TEXT NOT NULL DEFAULT 'trial',
      license_key TEXT,
      activation_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      expiry_date DATETIME,
      trial_days INTEGER DEFAULT 5,
      is_active INTEGER DEFAULT 1
    )
  `);

  // Used license keys table to prevent reuse
  db.exec(`
    CREATE TABLE IF NOT EXISTS used_license_keys (
      license_key TEXT PRIMARY KEY,
      device_id TEXT NOT NULL,
      used_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Migration: Add payment_method column if it doesn't exist
  try {
    const tableInfo = db.prepare("PRAGMA table_info(transactions)").all() as any[];
    const hasPaymentMethod = tableInfo.some((col: any) => col.name === 'payment_method');

    if (!hasPaymentMethod) {
      console.log('Adding payment_method column to transactions table...');
      db.exec(`ALTER TABLE transactions ADD COLUMN payment_method TEXT DEFAULT 'نقدي' CHECK(payment_method IN ('نقدي', 'تطبيق', 'أجل'))`);
      console.log('Migration completed successfully!');
    }
  } catch (error) {
    console.error('Migration error:', error);
  }

  // Create indexes for better performance
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_transactions_user_date 
    ON transactions(user_id, date);
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_transactions_type 
    ON transactions(type);
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_transactions_payment_method 
    ON transactions(payment_method);
  `);

  // Migration: Update existing trials from 10 to 5 days
  try {
    const result = db.prepare(`UPDATE license_info SET trial_days = 5 WHERE trial_days = 10 AND license_type = 'trial'`).run();
    if (result.changes > 0) {
      console.log(`Successfully updated ${result.changes} trial records from 10 to 5 days.`);
    }
  } catch (error) {
    console.error('Migration error (trial_days):', error);
  }
};

// Initialize database on import
initDatabase();

// Helper functions
export const getUserByName = (name: string) => {
  const stmt = db.prepare('SELECT * FROM users WHERE name = ?');
  return stmt.get(name);
};

export const getUserByEmail = (email: string) => {
  const stmt = db.prepare('SELECT * FROM users WHERE email = ?');
  return stmt.get(email);
};

export const createUser = (name: string, passwordHash: string, email?: string) => {
  const stmt = db.prepare('INSERT INTO users (name, password_hash, email) VALUES (?, ?, ?)');
  const result = stmt.run(name, passwordHash, email || null);
  return result.lastInsertRowid;
};

export const getUserById = (id: number) => {
  const stmt = db.prepare('SELECT id, email, name, created_at FROM users WHERE id = ?');
  return stmt.get(id);
};
