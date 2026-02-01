'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminPage() {
    const router = useRouter();
    const [authenticated, setAuthenticated] = useState(false);
    const [password, setPassword] = useState('');
    const [stats, setStats] = useState<any>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const isAuth = sessionStorage.getItem('admin_auth') === 'true';
        if (isAuth) {
            setAuthenticated(true);
            loadStats();
        }
    }, []);

    const loadStats = async () => {
        setLoading(true);
        try {
            const response = await fetch('/api/admin/stats');
            if (response.ok) {
                const data = await response.json();
                setStats(data);
            }
        } catch (error) {
            console.error('Failed to load stats:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleLogin = (e: React.FormEvent) => {
        e.preventDefault();
        // Simple password check (you can change this)
        if (password === 'admin123') {
            sessionStorage.setItem('admin_auth', 'true');
            setAuthenticated(true);
            loadStats();
        } else {
            alert('كلمة مرور خاطئة');
        }
    };

    const handleLogout = () => {
        sessionStorage.removeItem('admin_auth');
        setAuthenticated(false);
        setStats(null);
    };

    if (!authenticated) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
                <div className="card" style={{ width: '100%', maxWidth: '400px', padding: '2rem' }}>
                    <h1 style={{ fontSize: '2rem', fontWeight: '800', marginBottom: '1.5rem', textAlign: 'center' }}>🔐 لوحة الإدارة</h1>
                    <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '700' }}>كلمة المرور</label>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="input"
                                style={{ width: '100%' }}
                                placeholder="أدخل كلمة المرور"
                                autoFocus
                            />
                        </div>
                        <button type="submit" className="btn" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', fontWeight: '800' }}>
                            دخول
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)', padding: '2rem' }}>
            <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                    <h1 style={{ fontSize: '2.5rem', fontWeight: '800' }}>📊 لوحة الإحصائيات</h1>
                    <div style={{ display: 'flex', gap: '1rem' }}>
                        <button onClick={loadStats} className="btn" style={{ background: '#10b981', color: 'white' }}>
                            🔄 تحديث
                        </button>
                        <button onClick={handleLogout} className="btn" style={{ background: '#ef4444', color: 'white' }}>
                            🚪 خروج
                        </button>
                    </div>
                </div>

                {loading ? (
                    <div style={{ textAlign: 'center', padding: '3rem' }}>
                        <div style={{ fontSize: '3rem' }}>⏳</div>
                        <p style={{ marginTop: '1rem', fontSize: '1.2rem' }}>جاري التحميل...</p>
                    </div>
                ) : stats ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
                        {/* Total Users */}
                        <div className="card" style={{ padding: '2rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}>
                            <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>👥</div>
                            <h2 style={{ fontSize: '1.2rem', marginBottom: '0.5rem', opacity: 0.9 }}>إجمالي المستخدمين</h2>
                            <p style={{ fontSize: '3rem', fontWeight: '800', margin: 0 }}>{stats.totalUsers}</p>
                        </div>

                        {/* Total Transactions */}
                        <div className="card" style={{ padding: '2rem', background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)', color: 'white' }}>
                            <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>💰</div>
                            <h2 style={{ fontSize: '1.2rem', marginBottom: '0.5rem', opacity: 0.9 }}>إجمالي المعاملات</h2>
                            <p style={{ fontSize: '3rem', fontWeight: '800', margin: 0 }}>{stats.totalTransactions}</p>
                        </div>

                        {/* Active Today */}
                        <div className="card" style={{ padding: '2rem', background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)', color: 'white' }}>
                            <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>⚡</div>
                            <h2 style={{ fontSize: '1.2rem', marginBottom: '0.5rem', opacity: 0.9 }}>نشط اليوم</h2>
                            <p style={{ fontSize: '3rem', fontWeight: '800', margin: 0 }}>{stats.activeToday}</p>
                        </div>

                        {/* Recent Users */}
                        <div className="card" style={{ padding: '2rem', gridColumn: 'span 2' }}>
                            <h2 style={{ fontSize: '1.5rem', fontWeight: '800', marginBottom: '1rem' }}>👤 آخر المستخدمين</h2>
                            {stats.recentUsers && stats.recentUsers.length > 0 ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                    {stats.recentUsers.map((user: any, index: number) => (
                                        <div key={index} style={{ padding: '1rem', background: '#f3f4f6', borderRadius: '8px', display: 'flex', justifyContent: 'space-between' }}>
                                            <span style={{ fontWeight: '700' }}>{user.username}</span>
                                            <span style={{ color: '#6b7280' }}>{user.email || 'لا يوجد بريد'}</span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p style={{ color: '#6b7280' }}>لا يوجد مستخدمين بعد</p>
                            )}
                        </div>

                        {/* Database Info */}
                        <div className="card" style={{ padding: '2rem' }}>
                            <h2 style={{ fontSize: '1.5rem', fontWeight: '800', marginBottom: '1rem' }}>💾 معلومات النظام</h2>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <span>قاعدة البيانات:</span>
                                    <span style={{ fontWeight: '700' }}>SQLite</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <span>الاستضافة:</span>
                                    <span style={{ fontWeight: '700' }}>Railway</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <span>آخر تحديث:</span>
                                    <span style={{ fontWeight: '700' }}>{new Date().toLocaleString('ar-EG')}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div style={{ textAlign: 'center', padding: '3rem' }}>
                        <p style={{ fontSize: '1.2rem' }}>اضغط "تحديث" لتحميل الإحصائيات</p>
                    </div>
                )}
            </div>
        </div>
    );
}
