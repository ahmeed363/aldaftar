import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
    try {
        // Get all users
        const users = await db.users.toArray();

        // Get all transactions
        const transactions = await db.transactions.toArray();

        // Get today's date
        const today = new Date().toISOString().split('T')[0];

        // Count active users today (users with transactions today)
        const activeToday = new Set(
            transactions
                .filter(t => t.date === today)
                .map(t => t.userId)
        ).size;

        // Get recent users (last 5)
        const recentUsers = users
            .sort((a, b) => (b.id || 0) - (a.id || 0))
            .slice(0, 5)
            .map(u => ({
                username: u.name,
                email: u.email || null
            }));

        return NextResponse.json({
            totalUsers: users.length,
            totalTransactions: transactions.length,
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
