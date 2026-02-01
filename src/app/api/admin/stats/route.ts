import { NextResponse } from 'next/server';
import { db } from '@/lib/database';

export async function GET() {
    try {
        // Get all users count
        const totalUsersResult = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
        const totalUsers = totalUsersResult.count;

        // Get all transactions count
        const totalTransactionsResult = db.prepare('SELECT COUNT(*) as count FROM transactions').get() as { count: number };
        const totalTransactions = totalTransactionsResult.count;

        // Get today's date
        const today = new Date().toISOString().split('T')[0];

        // Count active users today (users with transactions today)
        const activeTodayResult = db.prepare(`
      SELECT COUNT(DISTINCT user_id) as count 
      FROM transactions 
      WHERE date = ?
    `).get(today) as { count: number };
        const activeToday = activeTodayResult.count;

        // Get recent users (last 5)
        const recentUsers = db.prepare(`
      SELECT name as username, email 
      FROM users 
      ORDER BY id DESC 
      LIMIT 5
    `).all();

        return NextResponse.json({
            totalUsers,
            totalTransactions,
            activeToday,
            recentUsers
        });
    } catch (error) {
        console.error('Stats error:', error);
        return NextResponse.json(
            { error: 'Failed to fetch stats' },
            { status: 500 }
        );
    }
}
