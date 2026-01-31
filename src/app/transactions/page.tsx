'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { db, getTransactionsByDateRange, deleteTransaction, Transaction } from '@/lib/db';
import { formatCurrency, formatDate, getTodayDate, getWeekDates, getMonthDates, getBrowserDeviceId } from '@/lib/utils';
import '../globals.css';

interface User {
    id: number;
    email: string;
    name: string;
}

type DateFilter = 'today' | 'week' | 'month' | 'custom' | 'all';

interface Summary {
    totalIncome: number;
    totalExpense: number;
    profit: number;
    actualIncome: number;
    actualExpense: number;
    actualProfit: number;
    debtsOwedToMe: number;
    debtsIOwe: number;
}

export default function TransactionsPage() {
    const [user, setUser] = useState<User | null>(null);
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [filter, setFilter] = useState<DateFilter>('today');
    const [customStartDate, setCustomStartDate] = useState('');
    const [customEndDate, setCustomEndDate] = useState('');
    const [dateRangeLabel, setDateRangeLabel] = useState('');
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const router = useRouter();

    useEffect(() => {
        // Check authentication
        const userStr = localStorage.getItem('currentUser');
        if (!userStr) {
            router.push('/login');
            return;
        }

        const currentUser = JSON.parse(userStr);
        setUser(currentUser);

        checkLicense();
        loadTransactions(currentUser.id, filter);
    }, [router, filter]);

    const checkLicense = async () => {
        const deviceId = getBrowserDeviceId();
        try {
            const response = await fetch(`/api/license?deviceId=${deviceId}`, { cache: 'no-store' });
            if (response.ok) {
                const data = await response.json();
                localStorage.setItem('cached_license_status', JSON.stringify(data));
                if (!data.isValid) {
                    router.push('/activate');
                }
            } else {
                throw new Error('API Error');
            }
        } catch (error) {
            console.error('Offline license check');
            const cached = localStorage.getItem('cached_license_status');
            if (cached) {
                const data = JSON.parse(cached);
                if (!data.isValid) {
                    router.push('/activate');
                }
            }
        }
    };

    const loadTransactions = async (userId: number, dateFilter: DateFilter, customStart?: string, customEnd?: string) => {
        setLoading(true);
        try {
            let startDate: string, endDate: string;
            let label = '';

            switch (dateFilter) {
                case 'today':
                    startDate = endDate = getTodayDate();
                    label = `اليوم: ${formatDate(startDate)}`;
                    break;
                case 'week':
                    const weekDates = getWeekDates();
                    startDate = weekDates.start;
                    endDate = weekDates.end;
                    label = `الأسبوع: ${formatDate(startDate)} - ${formatDate(endDate)}`;
                    break;
                case 'month':
                    const monthDates = getMonthDates();
                    startDate = monthDates.start;
                    endDate = monthDates.end;
                    label = `الشهر: ${formatDate(startDate)} - ${formatDate(endDate)}`;
                    break;
                case 'custom':
                    if (customStart && customEnd) {
                        startDate = customStart;
                        endDate = customEnd;
                        label = `من ${formatDate(startDate)} إلى ${formatDate(endDate)}`;
                    } else {
                        startDate = endDate = getTodayDate();
                        label = 'اختر نطاق التاريخ';
                    }
                    break;
                case 'all':
                    startDate = '2000-01-01';
                    endDate = '2100-12-31';
                    label = 'جميع الفترات';
                    break;
            }

            setDateRangeLabel(label);
            const results = await getTransactionsByDateRange(userId, startDate, endDate);
            console.log('📊 Loaded transactions:', results.length, 'for range:', startDate, 'to', endDate);
            console.log('📋 Transactions data:', results);
            setTransactions(results.sort((a, b) => {
                if (a.date !== b.date) return b.date.localeCompare(a.date);
                // Handle createdAt as string or Date
                const aTime = a.createdAt ? (typeof a.createdAt === 'string' ? new Date(a.createdAt).getTime() : a.createdAt.getTime()) : 0;
                const bTime = b.createdAt ? (typeof b.createdAt === 'string' ? new Date(b.createdAt).getTime() : b.createdAt.getTime()) : 0;
                return bTime - aTime;
            }));
        } catch (error) {
            console.error('Error loading transactions:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm('هل أنت متأكد من حذف هذه العملية؟')) return;

        try {
            await deleteTransaction(id);
            if (user) {
                loadTransactions(user.id, filter);
            }
        } catch (error) {
            console.error('Error deleting transaction:', error);
        }
    };

    const filteredTransactions = transactions.filter(t => {
        const query = searchQuery.toLowerCase();
        return (
            (t.note || '').toLowerCase().includes(query) ||
            (t.paymentMethod || '').toLowerCase().includes(query) ||
            t.amount.toString().includes(query)
        );
    });

    const calculateSummary = (): Summary => {
        let totalIncome = 0, totalExpense = 0;
        let actualIncome = 0, actualExpense = 0;
        let debtsOwedToMe = 0, debtsIOwe = 0;

        filteredTransactions.forEach(t => {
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
            totalIncome,
            totalExpense,
            profit: totalIncome - totalExpense,
            actualIncome,
            actualExpense,
            actualProfit: actualIncome - actualExpense,
            debtsOwedToMe,
            debtsIOwe
        };
    };

    const handleCustomDateSearch = () => {
        if (user && customStartDate && customEndDate) {
            loadTransactions(user.id, 'custom', customStartDate, customEndDate);
        }
    };

    const summary = calculateSummary();

    if (loading || !user) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="spinner"></div>
            </div>
        );
    }

    return (
        <div className="min-h-screen p-4 md:p-8" style={{ paddingBottom: '3rem' }}>
            {/* Fixed Home Button */}
            <a href="/" className="btn" style={{
                position: 'fixed',
                top: '1.5rem',
                left: '1.5rem',
                background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                color: 'white',
                border: 'none',
                fontWeight: '700',
                padding: '0.75rem 1.5rem',
                fontSize: '0.95rem',
                boxShadow: '0 4px 16px rgba(99, 102, 241, 0.4)',
                transition: 'all 0.3s ease',
                zIndex: 1000,
                borderRadius: '12px',
                textDecoration: 'none',
                display: 'inline-block'
            }}>
                🏠 الرئيسية
            </a>

            {/* Header */}
            <header className="container mx-auto mb-10">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div className="animate-fade-in">
                        <h1 style={{
                            fontSize: 'clamp(1.75rem, 5vw, 2.5rem)',
                            fontWeight: '900',
                            marginTop: '1.5rem',
                            marginBottom: '0.5rem',
                            background: 'linear-gradient(135deg, #1e293b 0%, #475569 100%)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            backgroundClip: 'text'
                        }}>
                            سجل العمليات
                        </h1>
                        <p style={{
                            color: 'var(--color-text-secondary)',
                            fontSize: '1.1rem',
                            fontWeight: '500'
                        }}>
                            عرض جميع المعاملات المالية
                        </p>
                    </div>
                </div>
            </header>

            {/* Filter Buttons */}
            <div className="container mx-auto mb-8">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '1rem' }}>
                    <button
                        onClick={() => setFilter('today')}
                        className={`btn ${filter === 'today' ? 'btn-primary' : 'glass'}`}
                        style={filter !== 'today' ? { background: 'rgba(255, 255, 255, 0.9)', color: 'var(--color-text-primary)' } : {}}
                    >
                        📅 اليوم
                    </button>
                    <button
                        onClick={() => setFilter('week')}
                        className={`btn ${filter === 'week' ? 'btn-primary' : 'glass'}`}
                        style={filter !== 'week' ? { background: 'rgba(255, 255, 255, 0.9)', color: 'var(--color-text-primary)' } : {}}
                    >
                        📆 هذا الأسبوع
                    </button>
                    <button
                        onClick={() => setFilter('month')}
                        className={`btn ${filter === 'month' ? 'btn-primary' : 'glass'}`}
                        style={filter !== 'month' ? { background: 'rgba(255, 255, 255, 0.9)', color: 'var(--color-text-primary)' } : {}}
                    >
                        🗓️ هذا الشهر
                    </button>
                    <button
                        onClick={() => setFilter('custom')}
                        className={`btn ${filter === 'custom' ? 'btn-primary' : 'glass'}`}
                        style={filter !== 'custom' ? { background: 'rgba(255, 255, 255, 0.9)', color: 'var(--color-text-primary)' } : {}}
                    >
                        📍 تاريخ مخصص
                    </button>
                    <button
                        onClick={() => setFilter('all')}
                        className={`btn ${filter === 'all' ? 'btn-primary' : 'glass'}`}
                        style={filter !== 'all' ? { background: 'rgba(255, 255, 255, 0.9)', color: 'var(--color-text-primary)' } : {}}
                    >
                        📋 الكل
                    </button>
                </div>

                {/* Custom Date Range Picker */}
                {filter === 'custom' && (
                    <div className="card" style={{ marginTop: '1rem', padding: '1.5rem' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '1rem', alignItems: 'end' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: 'var(--color-text-primary)' }}>
                                    من تاريخ
                                </label>
                                <input
                                    type="date"
                                    value={customStartDate}
                                    onChange={(e) => setCustomStartDate(e.target.value)}
                                    className="input"
                                    style={{ width: '100%' }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: 'var(--color-text-primary)' }}>
                                    إلى تاريخ
                                </label>
                                <input
                                    type="date"
                                    value={customEndDate}
                                    onChange={(e) => setCustomEndDate(e.target.value)}
                                    className="input"
                                    style={{ width: '100%' }}
                                />
                            </div>
                            <button
                                onClick={handleCustomDateSearch}
                                className="btn btn-primary"
                                disabled={!customStartDate || !customEndDate}
                                style={{ padding: '0.75rem 2rem' }}
                            >
                                🔍 بحث
                            </button>
                        </div>
                    </div>
                )}

                {/* Date Range Label */}
                {dateRangeLabel && (
                    <div style={{
                        marginTop: '1rem',
                        textAlign: 'center',
                        fontSize: '1.1rem',
                        fontWeight: '600',
                        color: 'var(--color-primary)',
                        padding: '0.75rem',
                        background: 'rgba(99, 102, 241, 0.05)',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid rgba(99, 102, 241, 0.2)'
                    }}>
                        📅 {dateRangeLabel}
                    </div>
                )}
            </div>

            {/* Summary Cards */}
            <div className="container mx-auto mb-8">
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
                    gap: '1.25rem',
                    width: '100%'
                }}>
                    {/* Total Income Card */}
                    <div className="card glass" style={{
                        background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
                        color: 'white',
                        padding: '1rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '1rem'
                    }}>
                        <div style={{ flex: 1, textAlign: 'right' }}>
                            <div style={{ fontSize: '1.5rem', marginBottom: '0.25rem' }}>📈</div>
                            <div style={{ fontSize: '0.85rem', opacity: '0.9' }}>الدخل</div>
                        </div>
                        <div style={{ fontSize: 'clamp(1.5rem, 3vw, 1.75rem)', fontWeight: '900', textAlign: 'left' }}>
                            {formatCurrency(summary.totalIncome)}
                        </div>
                    </div>

                    {/* Total Expense Card */}
                    <div className="card glass" style={{
                        background: 'linear-gradient(135deg, #dc2626 0%, #ef4444 100%)',
                        color: 'white',
                        padding: '1rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '1rem'
                    }}>
                        <div style={{ flex: 1, textAlign: 'right' }}>
                            <div style={{ fontSize: '1.5rem', marginBottom: '0.25rem' }}>📉</div>
                            <div style={{ fontSize: '0.85rem', opacity: '0.9' }}>المصروف</div>
                        </div>
                        <div style={{ fontSize: 'clamp(1.5rem, 3vw, 1.75rem)', fontWeight: '900', textAlign: 'left' }}>
                            {formatCurrency(summary.totalExpense)}
                        </div>
                    </div>

                    {/* Total Profit Card */}
                    <div className="card glass" style={{
                        background: summary.profit >= 0 ? 'linear-gradient(135deg, #10b981 0%, #34d399 100%)' : 'linear-gradient(135deg, #dc2626 0%, #ef4444 100%)',
                        color: 'white',
                        padding: '1rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '1rem'
                    }}>
                        <div style={{ flex: 1, textAlign: 'right' }}>
                            <div style={{ fontSize: '1.5rem', marginBottom: '0.25rem' }}>{summary.profit >= 0 ? '✅' : '⚠️'}</div>
                            <div style={{ fontSize: '0.85rem', opacity: '0.9' }}>الربح</div>
                        </div>
                        <div style={{ fontSize: 'clamp(1.5rem, 3vw, 1.75rem)', fontWeight: '900', textAlign: 'left' }}>
                            {formatCurrency(summary.profit)}
                        </div>
                    </div>

                    {/* Actual Profit Card */}
                    <div className="card glass" style={{
                        background: 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)',
                        color: 'white',
                        padding: '1rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '1rem'
                    }}>
                        <div style={{ flex: 1, textAlign: 'right' }}>
                            <div style={{ fontSize: '1.5rem', marginBottom: '0.25rem' }}>💰</div>
                            <div style={{ fontSize: '0.85rem', opacity: '0.9' }}>الصافي الفعلي</div>
                        </div>
                        <div style={{ fontSize: 'clamp(1.5rem, 3vw, 1.75rem)', fontWeight: '900', textAlign: 'left' }}>
                            {formatCurrency(summary.actualProfit)}
                        </div>
                    </div>

                    {/* Debts Owed To Me Card */}
                    <div className="card glass" style={{
                        background: 'linear-gradient(135deg, #3b82f6 0%, #60a5fa 100%)',
                        color: 'white',
                        padding: '1rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '1rem'
                    }}>
                        <div style={{ flex: 1, textAlign: 'right' }}>
                            <div style={{ fontSize: '1.5rem', marginBottom: '0.25rem' }}>📥</div>
                            <div style={{ fontSize: '0.85rem', opacity: '0.9' }}>ديون لي</div>
                        </div>
                        <div style={{ fontSize: 'clamp(1.5rem, 3vw, 1.75rem)', fontWeight: '900', textAlign: 'left' }}>
                            {formatCurrency(summary.debtsOwedToMe)}
                        </div>
                    </div>

                    {/* Debts I Owe Card */}
                    <div className="card glass" style={{
                        background: 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)',
                        color: 'white',
                        padding: '1rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '1rem'
                    }}>
                        <div style={{ flex: 1, textAlign: 'right' }}>
                            <div style={{ fontSize: '1.5rem', marginBottom: '0.25rem' }}>📤</div>
                            <div style={{ fontSize: '0.85rem', opacity: '0.9' }}>ديون علي</div>
                        </div>
                        <div style={{ fontSize: 'clamp(1.5rem, 3vw, 1.75rem)', fontWeight: '900', textAlign: 'left' }}>
                            {formatCurrency(summary.debtsIOwe)}
                        </div>
                    </div>
                </div>
            </div>

            {/* Search Bar */}
            <div className="container mx-auto mb-8">
                <div className="card glass" style={{ padding: '1rem', background: 'rgba(255, 255, 255, 0.8)' }}>
                    <div style={{ position: 'relative' }}>
                        <span style={{
                            position: 'absolute',
                            right: '1rem',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            fontSize: '1.25rem',
                            pointerEvents: 'none'
                        }}>🔍</span>
                        <input
                            type="text"
                            placeholder="بحث في الوصف، الاسم، المبلغ أو طريقة الدفع..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            style={{
                                width: '100%',
                                padding: '1rem 3rem 1rem 1rem',
                                borderRadius: '12px',
                                border: '2px solid rgba(99, 102, 241, 0.1)',
                                fontSize: '1rem',
                                outline: 'none',
                                transition: 'all 0.3s ease',
                                background: 'white'
                            }}
                            onFocus={(e) => e.target.style.borderColor = '#6366f1'}
                            onBlur={(e) => e.target.style.borderColor = 'rgba(99, 102, 241, 0.1)'}
                        />
                    </div>
                </div>
            </div>

            {/* Transactions List */}
            <div className="container mx-auto">
                {filteredTransactions.length === 0 ? (
                    <div className="card text-center" style={{ padding: '3rem' }}>
                        <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>📭</div>
                        <h3 style={{ color: 'var(--color-text-secondary)', fontSize: '1.25rem' }}>
                            لا توجد عمليات في هذه الفترة
                        </h3>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {filteredTransactions.map((transaction) => (
                            <div
                                key={transaction.id}
                                className="card animate-fade-in"
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '1rem',
                                    borderRight: `4px solid ${transaction.type === 'income' ? '#10b981' : '#ef4444'}`
                                }}
                            >
                                <div style={{ flex: 1 }}>
                                    <div style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.75rem',
                                        marginBottom: '0.5rem'
                                    }}>
                                        <span style={{ fontSize: '1.75rem' }}>
                                            {transaction.type === 'income' ? '💰' : '🔻'}
                                        </span>
                                        <div>
                                            <div style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '0.5rem',
                                            }}>
                                                <div style={{
                                                    fontSize: '1.25rem',
                                                    fontWeight: '800',
                                                    color: transaction.type === 'income' ? '#10b981' : '#ef4444'
                                                }}>
                                                    {formatCurrency(transaction.amount)}
                                                </div>
                                                {/* Payment Method Badge */}
                                                <div style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '0.25rem',
                                                    padding: '0.25rem 0.5rem',
                                                    borderRadius: '0.375rem',
                                                    fontSize: '0.75rem',
                                                    fontWeight: '700',
                                                    background: transaction.paymentMethod === 'نقدي' ? 'rgba(16, 185, 129, 0.1)' :
                                                        transaction.paymentMethod === 'تطبيق' ? 'rgba(99, 102, 241, 0.1)' :
                                                            'rgba(245, 158, 11, 0.1)',
                                                    color: transaction.paymentMethod === 'نقدي' ? '#10b981' :
                                                        transaction.paymentMethod === 'تطبيق' ? '#6366f1' :
                                                            '#f59e0b'
                                                }}>
                                                    <span>{transaction.paymentMethod === 'نقدي' ? '💵' :
                                                        transaction.paymentMethod === 'تطبيق' ? '📱' :
                                                            '📝'}</span>
                                                    <span>{transaction.paymentMethod || 'نقدي'}</span>
                                                </div>
                                            </div>
                                            <div style={{
                                                fontSize: '0.875rem',
                                                color: 'var(--color-text-secondary)',
                                                fontWeight: '500'
                                            }}>
                                                {transaction.type === 'income' ? 'دخل' : 'مصروف'} • {formatDate(transaction.date)}
                                            </div>
                                        </div>
                                    </div>
                                    {transaction.note && (
                                        <div style={{
                                            fontSize: '0.95rem',
                                            color: 'var(--color-text-secondary)',
                                            marginRight: '2.5rem',
                                            padding: '0.5rem',
                                            background: 'rgba(0, 0, 0, 0.05)',
                                            borderRadius: 'var(--radius-sm)'
                                        }}>
                                            {transaction.note}
                                        </div>
                                    )}
                                </div>
                                <button
                                    onClick={() => handleDelete(transaction.id!)}
                                    className="btn"
                                    style={{
                                        background: 'rgba(239, 68, 68, 0.1)',
                                        color: '#ef4444',
                                        padding: '0.5rem 1rem',
                                        fontSize: '1.25rem'
                                    }}
                                >
                                    🗑️
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
