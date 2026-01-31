import { db } from './database';
import { formatCurrency } from './utils';

// Types
export interface Insight {
    id: string;
    type: 'warning' | 'info' | 'success' | 'tip' | 'reminder';
    icon: string;
    title: string;
    message: string;
    priority: number;
}

interface DailySummary {
    date: string;
    income: number;
    expense: number;
    cashIncome: number;
    creditIncome: number;
    cashExpense: number;
    creditExpense: number;
    profit: number;
    actualProfit: number;
}

// Get historical data for analysis
export const getHistoricalData = (userId: number, days: number = 30): DailySummary[] => {
    const stmt = db.prepare(`
    SELECT 
      date,
      SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income,
      SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense,
      SUM(CASE WHEN type = 'income' AND payment_method != 'أجل' THEN amount ELSE 0 END) as cashIncome,
      SUM(CASE WHEN type = 'income' AND payment_method = 'أجل' THEN amount ELSE 0 END) as creditIncome,
      SUM(CASE WHEN type = 'expense' AND payment_method != 'أجل' THEN amount ELSE 0 END) as cashExpense,
      SUM(CASE WHEN type = 'expense' AND payment_method = 'أجل' THEN amount ELSE 0 END) as creditExpense,
      SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) - 
      SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as profit,
      SUM(CASE WHEN type = 'income' AND payment_method != 'أجل' THEN amount ELSE 0 END) - 
      SUM(CASE WHEN type = 'expense' AND payment_method != 'أجل' THEN amount ELSE 0 END) as actualProfit
    FROM transactions
    WHERE user_id = ? AND date >= date('now', '-' || ? || ' days')
    GROUP BY date
    ORDER BY date DESC
  `);

    return stmt.all(userId, days) as any[];
};

// --- Level 1: Rules + Statistics ---

// 1. كشف أيام الخسارة تلقائيًا
const detectLoss = (summary: DailySummary): Insight | null => {
    if (summary.profit < 0) {
        return {
            id: 'loss-today',
            type: 'warning',
            icon: '🔻',
            title: 'يوم خسارة',
            message: `المصروفات أعلى من الدخل اليوم. خسرت ${Math.abs(Math.round(summary.profit))} ₪`,
            priority: 1
        };
    }
    return null;
};

// 2. تنبيه المصروف العالي
const detectHighExpense = (todayExpense: number, historical: DailySummary[]): Insight | null => {
    const last7Days = historical.slice(1, 8);
    if (last7Days.length < 3) return null;

    const avgExpense = last7Days.reduce((sum, d) => sum + d.expense, 0) / last7Days.length;
    if (avgExpense === 0) return null;

    const increase = ((todayExpense - avgExpense) / avgExpense) * 100;
    if (increase > 30) {
        return {
            id: 'high-expense',
            type: 'warning',
            icon: '⚠️',
            title: 'مصروف اليوم عالي',
            message: `مصروفك اليوم أعلى من المعتاد بنسبة ${Math.round(increase)}%`,
            priority: 2
        };
    }
    return null;
};

// 3. ذكاء بيع الأجل
const analyzeCreditRatio = (summary: DailySummary): Insight | null => {
    if (summary.income === 0) return null;
    const ratio = (summary.creditIncome / summary.income) * 100;

    if (ratio > 40) {
        return {
            id: 'high-credit-ratio',
            type: 'warning',
            icon: '⏳',
            title: 'تحذير مبيعات الأجل',
            message: `نسبة مبيعات الأجل اليوم بلغت ${Math.round(ratio)}% من الدخل`,
            priority: 2
        };
    }
    return null;
};

// 4. تنبيه خطر السيولة
const detectLiquidityRisk = (todayCashIncome: number, historical: DailySummary[]): Insight | null => {
    const last7Days = historical.slice(1, 8);
    if (last7Days.length < 3) return null;

    const avgDailyExpense = last7Days.reduce((sum, d) => sum + d.expense, 0) / last7Days.length;

    // If current cash income is less than half the average daily expense
    if (todayCashIncome < avgDailyExpense * 0.5 && avgDailyExpense > 0) {
        return {
            id: 'liquidity-risk',
            type: 'warning',
            icon: '🔴',
            title: 'خطر السيولة',
            message: 'الكاش اليوم قليل جداً ولا يكفي لمصروفات الغد المتوقعة',
            priority: 1
        };
    }
    return null;
};

// --- Level 2: Behavioral ---

// 5. توقع الربح القادم
const predictFutureProfit = (historical: DailySummary[]): Insight | null => {
    if (historical.length < 7) return null;
    const avgWeeklyProfit = historical.slice(0, 7).reduce((sum, d) => sum + d.actualProfit, 0);

    if (avgWeeklyProfit > 0) {
        return {
            id: 'profit-forecast',
            type: 'info',
            icon: '📊',
            title: 'توقع الربح القادم',
            message: `الربح المتوقع هذا الأسبوع بناءً على أدائك: ${Math.round(avgWeeklyProfit)} ₪`,
            priority: 3
        };
    }
    return null;
};

// 6. أفضل وأسوأ أيام الأسبوع
const analyzeDayPerformance = (historical: DailySummary[]): Insight | null => {
    if (historical.length < 14) return null;

    const dayNames = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const profitByDay: { [key: number]: number[] } = {};

    historical.forEach(d => {
        const day = new Date(d.date).getDay();
        if (!profitByDay[day]) profitByDay[day] = [];
        profitByDay[day].push(d.income);
    });

    const averages = Object.entries(profitByDay).map(([day, incomes]) => ({
        day: parseInt(day),
        avg: incomes.reduce((a, b) => a + b, 0) / incomes.length
    })).sort((a, b) => b.avg - a.avg);

    if (averages.length > 0) {
        const best = averages[0];
        return {
            id: 'best-day',
            type: 'tip',
            icon: '💡',
            title: 'تحليل الأداء الأسبوعي',
            message: `يوم ${dayNames[best.day]} هو أفضل يوم مبيع بالنسبة لك بمعدل ${Math.round(best.avg)} ₪`,
            priority: 3
        };
    }
    return null;
};

// 7. اقتراح تحسين بسيط
const suggestOptimizations = (historical: DailySummary[]): Insight | null => {
    // Logic: Look for days with high expense and low profit
    const lowEfficiencyDays = historical.slice(0, 7).filter(d => d.expense > d.income * 0.7 && d.income > 0);

    if (lowEfficiencyDays.length >= 2) {
        return {
            id: 'optimization-tip',
            type: 'tip',
            icon: '💡',
            title: 'اقتراح لتحسين الربح',
            message: 'لاحظت مصروفات عالية في أيام البيع المنخفض، حاول تقليل شراء البضاعة في هذه الأيام',
            priority: 4
        };
    }
    return null;
};

// --- Level 3: Light AI Patterns ---

// 8. اكتشاف نمط الخسارة (Using simple note correlation)
const detectLossPatterns = (userId: number): Insight | null => {
    const stmt = db.prepare(`
        SELECT note, AVG(amount) as avgAmount 
        FROM transactions 
        WHERE user_id = ? AND type = 'expense' 
        GROUP BY note 
        HAVING COUNT(*) > 2
        ORDER BY avgAmount DESC 
        LIMIT 1
    `);
    const result = stmt.get(userId) as { note: string, avgAmount: number } | undefined;

    if (result && result.note) {
        return {
            id: 'loss-pattern',
            type: 'info',
            icon: '🔻',
            title: 'اكتشاف نمط المصروفات',
            message: `لاحظت أن مصروفات "${result.note}" هي الأعلى وتؤثر بشكل مباشر على صافي ربحك`,
            priority: 4
        };
    }
    return null;
};

// 9. تقدير سقف المصروف الآمن
const calculateSafeLimit = (historical: DailySummary[]): Insight | null => {
    if (historical.length < 5) return null;
    const avgProfit = historical.reduce((sum, d) => sum + d.actualProfit, 0) / historical.length;
    const avgIncome = historical.reduce((sum, d) => sum + d.income, 0) / historical.length;

    const safeLimit = Math.max(0, avgIncome - (avgProfit * 0.5));

    if (safeLimit > 0) {
        return {
            id: 'safe-limit',
            type: 'success',
            icon: '💡',
            title: 'سقف المصروف الآمن',
            message: `للحفاظ على ربح جيد، ننصح ألا يتجاوز مصروفك اليوم ${Math.round(safeLimit)} ₪`,
            priority: 5
        };
    }
    return null;
};

// Main function to generate insights
export const generateInsights = (userId: number, today: DailySummary): Insight[] => {
    const insights: Insight[] = [];
    const historical = getHistoricalData(userId, 30);

    // Initial onboarding message if not enough data
    if (historical.length < 3) {
        return [{
            id: 'onboarding',
            type: 'info',
            icon: '👋',
            title: 'أهلاً بك في الدفتر الذكي',
            message: 'سجل معاملاتك بانتظام وسأقوم بتحليل عملك وإعطائك نصائح ذكية للربح.',
            priority: 1
        }];
    }

    // Level 1
    const loss = detectLoss(today);
    if (loss) insights.push(loss);

    const highExpense = detectHighExpense(today.expense, historical);
    if (highExpense) insights.push(highExpense);

    const creditRatio = analyzeCreditRatio(today);
    if (creditRatio) insights.push(creditRatio);

    const liquidRisk = detectLiquidityRisk(today.cashIncome, historical);
    if (liquidRisk) insights.push(liquidRisk);

    // Level 2
    const forecast = predictFutureProfit(historical);
    if (forecast) insights.push(forecast);

    const performance = analyzeDayPerformance(historical);
    if (performance) insights.push(performance);

    const optimization = suggestOptimizations(historical);
    if (optimization) insights.push(optimization);

    // Level 3
    const pattern = detectLossPatterns(userId);
    if (pattern) insights.push(pattern);

    const safeLimit = calculateSafeLimit(historical);
    if (safeLimit) insights.push(safeLimit);

    // Filter, sort and slice
    return insights
        .sort((a, b) => a.priority - b.priority)
        .slice(0, 4);
};

