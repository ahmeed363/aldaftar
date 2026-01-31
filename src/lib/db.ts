import Dexie, { Table } from 'dexie';

// Types
export interface User {
  id?: number;
  email: string;
  name: string;
  password?: string;
  createdAt?: Date;
}

export interface Transaction {
  id?: number;
  userId: number;
  type: 'income' | 'expense';
  amount: number;
  note?: string;
  paymentMethod: 'نقدي' | 'تطبيق' | 'أجل';
  date: string; // YYYY-MM-DD format
  createdAt?: Date;
  synced?: boolean;
}

export interface SyncQueue {
  id?: number;
  action: 'create' | 'update' | 'delete';
  table: string;
  data: any;
  timestamp: Date;
}

// Database class
export class MicroBizDB extends Dexie {
  users!: Table<User, number>;
  transactions!: Table<Transaction, number>;
  syncQueue!: Table<SyncQueue, number>;

  constructor() {
    super('MicroBizDB');

    this.version(1).stores({
      users: '++id, email, name, createdAt',
      transactions: '++id, userId, type, date, createdAt, synced',
      syncQueue: '++id, timestamp, table'
    });

    // Version 2: Add paymentMethod field
    this.version(2).stores({
      users: '++id, email, name, createdAt',
      transactions: '++id, userId, type, date, paymentMethod, createdAt, synced',
      syncQueue: '++id, timestamp, table'
    }).upgrade(tx => {
      // Update existing transactions to have default payment method
      return tx.table('transactions').toCollection().modify(transaction => {
        if (!transaction.paymentMethod) {
          transaction.paymentMethod = 'نقدي';
        }
      });
    });
  }
}

// Create database instance
export const db = new MicroBizDB();

// Helper functions
export const getTransactionsByDate = async (userId: number, date: string): Promise<Transaction[]> => {
  return await db.transactions
    .where({ userId, date })
    .toArray();
};

export const getTransactionsByDateRange = async (
  userId: number,
  startDate: string,
  endDate: string
): Promise<Transaction[]> => {
  return await db.transactions
    .where('userId')
    .equals(userId)
    .and(t => t.date >= startDate && t.date <= endDate)
    .toArray();
};

export const getTodayTransactions = async (userId: number): Promise<Transaction[]> => {
  const today = new Date().toISOString().split('T')[0];
  return await getTransactionsByDate(userId, today);
};

// Calculate daily summary with separation of actual vs credit
export const calculateDailySummary = async (userId: number, date: string) => {
  const transactions = await getTransactionsByDate(userId, date);

  let totalIncome = 0;
  let totalExpense = 0;
  let actualIncome = 0;  // نقدي + تطبيق فقط
  let actualExpense = 0; // نقدي + تطبيق فقط
  let debtsOwedToMe = 0; // ديون لي (دخل أجل)
  let debtsIOwe = 0;     // ديون علي (مصروف أجل)

  transactions.forEach(t => {
    if (t.type === 'income') {
      totalIncome += t.amount;
      if (t.paymentMethod === 'أجل') {
        debtsOwedToMe += t.amount;
      } else {
        actualIncome += t.amount;
      }
    } else {
      totalExpense += t.amount;
      if (t.paymentMethod === 'أجل') {
        debtsIOwe += t.amount;
      } else {
        actualExpense += t.amount;
      }
    }
  });

  return {
    income: totalIncome,
    expense: totalExpense,
    profit: totalIncome - totalExpense,
    actualIncome,      // NEW
    actualExpense,     // NEW
    actualProfit: actualIncome - actualExpense, // NEW: الصافي الفعلي
    debtsOwedToMe,     // NEW: ديون لي
    debtsIOwe,         // NEW: ديون علي
    netDebts: debtsOwedToMe - debtsIOwe // NEW: صافي الديون
  };
};

export const addTransaction = async (transaction: Omit<Transaction, 'id' | 'createdAt' | 'synced'>): Promise<number> => {
  const id = await db.transactions.add({
    ...transaction,
    paymentMethod: transaction.paymentMethod || 'نقدي', // Default to cash
    createdAt: new Date(),
    synced: false
  });

  // Add to sync queue
  await db.syncQueue.add({
    action: 'create',
    table: 'transactions',
    data: { ...transaction, id },
    timestamp: new Date()
  });

  return id;
};

export const deleteTransaction = async (id: number): Promise<void> => {
  await db.transactions.delete(id);

  // Add to sync queue
  await db.syncQueue.add({
    action: 'delete',
    table: 'transactions',
    data: { id },
    timestamp: new Date()
  });
};

export const getCurrentUser = (): User | null => {
  const userStr = localStorage.getItem('currentUser');
  return userStr ? JSON.parse(userStr) : null;
};

export const setCurrentUser = (user: User): void => {
  localStorage.setItem('currentUser', JSON.stringify(user));
};

export const clearCurrentUser = (): void => {
  localStorage.removeItem('currentUser');
};

// Backup & Restore
export const exportDatabase = async () => {
  const users = await db.users.toArray();
  const transactions = await db.transactions.toArray();

  return {
    version: 1,
    timestamp: new Date().toISOString(),
    data: {
      users,
      transactions
    }
  };
};

export const importDatabase = async (backupData: any) => {
  if (!backupData || !backupData.data || !backupData.data.transactions) {
    throw new Error('ملف النسخة الاحتياطية غير صالح');
  }

  return await db.transaction('rw', db.users, db.transactions, async () => {
    // Clear existing data
    await db.users.clear();
    await db.transactions.clear();

    // Import users
    if (backupData.data.users && backupData.data.users.length > 0) {
      await db.users.bulkAdd(backupData.data.users);
    }

    // Import transactions
    if (backupData.data.transactions && backupData.data.transactions.length > 0) {
      await db.transactions.bulkAdd(backupData.data.transactions);
    }
  });
};
