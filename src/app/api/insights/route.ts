import { NextRequest, NextResponse } from 'next/server';
import { generateInsights } from '@/lib/insights';

export async function POST(request: NextRequest) {
    try {
        const { userId, todaySummary } = await request.json();

        if (!userId || !todaySummary) {
            return NextResponse.json(
                { message: 'userId and todaySummary are required' },
                { status: 400 }
            );
        }

        const insights = generateInsights(userId, todaySummary);

        return NextResponse.json({ insights });

    } catch (error: any) {
        console.error('Insights error:', error);
        return NextResponse.json(
            { message: 'حدث خطأ أثناء توليد التنبيهات' },
            { status: 500 }
        );
    }
}
