'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { exportDatabase, importDatabase, getCurrentUser, clearCurrentUser } from '@/lib/db';
import { formatDate, getTodayDate, getBrowserDeviceId } from '@/lib/utils';
import '../globals.css';

export default function SettingsPage() {
    const router = useRouter();
    const [user, setUser] = useState<any>(null);
    const [licenseStatus, setLicenseStatus] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const currentUser = getCurrentUser();
        if (!currentUser) {
            router.push('/login');
            return;
        }
        setUser(currentUser);
        checkLicense();
    }, []);

    const checkLicense = async () => {
        const deviceId = getBrowserDeviceId();
        if (!deviceId) return;

        try {
            const response = await fetch(`/api/license?deviceId=${deviceId}`, { cache: 'no-store' });
            const data = await response.json();
            setLicenseStatus(data);
        } catch (error) {
            console.error('Failed to check license');
        } finally {
            setLoading(false);
        }
    };

    const handleExport = async () => {
        try {
            const backup = await exportDatabase();
            const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const date = new Date().toISOString().split('T')[0];
            a.href = url;
            a.download = `MicroBiz_Backup_${date}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            alert('تم تحميل النسخة الاحتياطية بنجاح! 💾');
        } catch (error) {
            alert('فشل تصدير البيانات');
        }
    };

    const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!confirm('تحذير: استيراد بيانات جديدة سيؤدي لمسح البيانات الحالية واستبدالها بالكامل. هل أنت متأكد؟')) {
            e.target.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const json = JSON.parse(event.target?.result as string);
                await importDatabase(json);
                alert('تم استعادة البيانات بنجاح! سيتم تحديث الصفحة الآن.');
                router.push('/');
                setTimeout(() => window.location.reload(), 500);
            } catch (error) {
                alert('فشل استيراد البيانات: ملف غير صالح');
            }
        };
        reader.readAsText(file);
        e.target.value = '';
    };

    const handleLogout = () => {
        if (confirm('هل أنت متأكد من تسجيل الخروج؟')) {
            clearCurrentUser();
            router.push('/login');
        }
    };

    if (loading) {
        return <div className="min-h-screen flex items-center justify-center"><div className="spinner"></div></div>;
    }

    return (
        <div className="min-h-screen bg-slate-50 p-4 md:p-8">
            <div className="max-w-2xl mx-auto">
                {/* Header */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
                    <a
                        href="/"
                        style={{
                            background: 'white',
                            border: '1px solid #e2e8f0',
                            borderRadius: '12px',
                            padding: '0.5rem 1rem',
                            fontSize: '1.2rem',
                            cursor: 'pointer',
                            boxShadow: 'var(--shadow-sm)',
                            textDecoration: 'none',
                            color: 'inherit',
                            display: 'inline-block'
                        }}
                    >
                        →
                    </a>
                    <h1 style={{ fontSize: '1.75rem', fontWeight: '800', margin: 0 }}>⚙️ الإعدادات</h1>
                </div>

                {/* Profile Card */}
                <div className="card" style={{ marginBottom: '1.5rem', padding: '1.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{
                            width: '50px',
                            height: '50px',
                            background: 'var(--gradient-primary)',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '1.5rem'
                        }}>
                            👤
                        </div>
                        <div>
                            <div style={{ fontSize: '1.1rem', fontWeight: '700' }}>{user?.name}</div>
                            <div style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>{user?.email}</div>
                        </div>
                    </div>
                </div>

                {/* License Status */}
                <div className="card" style={{ marginBottom: '1.5rem', padding: '1.5rem' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        🔐 حالة الترخيص
                    </h3>
                    <div style={{
                        background: licenseStatus?.licenseType === 'trial' ? 'rgba(245, 158, 11, 0.05)' : 'rgba(16, 185, 129, 0.05)',
                        border: `1px solid ${licenseStatus?.licenseType === 'trial' ? '#f59e0b33' : '#10b98133'}`,
                        padding: '1rem',
                        borderRadius: '12px'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                            <span style={{ fontWeight: '600' }}>نوع النسخة:</span>
                            <span style={{ color: licenseStatus?.licenseType === 'trial' ? '#f59e0b' : '#10b981', fontWeight: '800' }}>
                                {licenseStatus?.licenseType === 'trial' ? 'تجريبية' : 'مدفوعة (كاملة)'}
                            </span>
                        </div>
                        {licenseStatus?.licenseType === 'trial' && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontWeight: '600' }}>المتبقي:</span>
                                <span style={{ fontWeight: '800' }}>{licenseStatus?.daysRemaining} أيام</span>
                            </div>
                        )}
                        {licenseStatus?.licenseType === 'trial' && (
                            <a
                                href="/activate"
                                className="btn btn-primary"
                                style={{
                                    width: '100%',
                                    marginTop: '1rem',
                                    padding: '0.75rem',
                                    textDecoration: 'none',
                                    display: 'block',
                                    textAlign: 'center'
                                }}
                            >
                                تفعيل النسخة الكاملة 🔑
                            </a>
                        )}
                    </div>
                    <div style={{ marginTop: '1rem', fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                        معرف الجهاز: <code style={{ background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>{localStorage.getItem('browser_device_id')}</code>
                    </div>
                </div>

                {/* Backup & Restore */}
                <div className="card" style={{ marginBottom: '1.5rem', padding: '1.5rem' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        💾 النسخ الاحتياطي
                    </h3>
                    <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>
                        قم بتنزيل نسخة من بياناتك بشكل دوري للحفاظ عليها من الضياع.
                    </p>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <button
                            onClick={handleExport}
                            className="btn"
                            style={{
                                background: '#f8fafc',
                                color: '#475569',
                                border: '1px solid #cbd5e1',
                                padding: '1rem',
                                fontSize: '1rem',
                                width: '100%',
                                fontWeight: '600'
                            }}
                        >
                            🚀 تصدير نسخة احتياطية (Download)
                        </button>

                        <label className="btn" style={{
                            background: '#f8fafc',
                            color: '#475569',
                            border: '1px solid #cbd5e1',
                            padding: '1rem',
                            fontSize: '1rem',
                            width: '100%',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: '600'
                        }}>
                            📥 استيراد نسخة احتياطية (Restore)
                            <input type="file" accept=".json" onChange={handleImport} style={{ display: 'none' }} />
                        </label>
                    </div>
                </div>

                {/* Danger Zone */}
                <div className="card" style={{ padding: '1.5rem', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '1.5rem', color: '#ef4444' }}>🚪 خروج</h3>
                    <button
                        onClick={handleLogout}
                        className="btn btn-expense"
                        style={{
                            width: '100%',
                            padding: '1rem',
                            fontSize: '1rem',
                            fontWeight: '700'
                        }}
                    >
                        تسجيل الخروج من الحساب
                    </button>
                </div>

                <div style={{ textAlign: 'center', marginTop: '3rem', color: '#94a3b8', fontSize: '0.8rem' }}>
                    الدفتر v1.0.0
                </div>
            </div>
        </div>
    );
}
