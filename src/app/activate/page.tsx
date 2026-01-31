'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import '../globals.css';

export default function ActivatePage() {
    const [licenseKey, setLicenseKey] = useState('');
    const [deviceId, setDeviceId] = useState('');
    const [status, setStatus] = useState<any>(null);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    useEffect(() => {
        // 1. Get or Generate Browser-Unique Device ID
        let browserId = localStorage.getItem('browser_device_id');
        if (!browserId) {
            browserId = (typeof crypto !== 'undefined' && crypto.randomUUID)
                ? crypto.randomUUID()
                : Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
            localStorage.setItem('browser_device_id', browserId);
        }
        setDeviceId(browserId);
        fetchStatus(browserId);
    }, []);

    const fetchStatus = async (bid?: string) => {
        const id = bid || deviceId;
        if (!id) return;

        try {
            const response = await fetch(`/api/license?deviceId=${id}`);
            const data = await response.json();
            setStatus(data);

            if (data.isValid && data.licenseType === 'paid') {
                router.push('/');
            }
        } catch (err) {
            console.error('Failed to fetch license status');
        }
    };

    const handleActivate = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setLoading(true);

        try {
            const response = await fetch('/api/license', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ licenseKey, deviceId })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'فشل التفعيل');
            }

            setSuccess(data.message);

            // Wait a bit then redirect or refresh status
            setTimeout(() => {
                if (data.license?.type === 'paid') {
                    router.push('/');
                } else {
                    fetchStatus();
                }
            }, 2000);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const copyDeviceId = () => {
        navigator.clipboard.writeText(deviceId);
        alert('تم نسخ معرف الجهاز بنجاح! أرسله للمسؤول للحصول على مفتاح الترخيص.');
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-4" style={{
            background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)'
        }}>
            <div className="card w-full max-w-lg animate-fade-in" style={{ background: 'white' }}>
                <div className="text-center mb-8">
                    <h1 className="text-4xl font-bold mb-2" style={{ color: 'var(--color-primary)' }}>
                        🔐 تفعيل البرنامج
                    </h1>
                    <p className="text-lg" style={{ color: 'var(--color-text-secondary)' }}>
                        يرجى تفعيل النسخة للمتابعة
                    </p>
                </div>

                {status && !status.isValid && (
                    <div className="p-4 mb-6 rounded-lg text-center" style={{
                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                        color: 'var(--color-error)',
                        border: '1px solid var(--color-error)'
                    }}>
                        <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⚠️</div>
                        <p className="font-bold">{status.message}</p>
                    </div>
                )}

                {status && status.isValid && status.licenseType === 'trial' && (
                    <div className="p-4 mb-6 rounded-lg text-center" style={{
                        backgroundColor: 'rgba(59, 130, 246, 0.1)',
                        color: '#2563eb',
                        border: '1px solid #3b82f6'
                    }}>
                        <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⏳</div>
                        <p className="font-bold">أنت تستخدم النسخة التجريبية</p>
                        <p>متبقي لك {status.daysRemaining} أيام</p>
                    </div>
                )}

                <div className="mb-8 p-4 rounded-xl bg-gray-50 border border-gray-100">
                    <label className="label text-sm text-gray-500 mb-1">معرف الجهاز الخاص بك (Device ID):</label>
                    <div className="flex gap-2">
                        <code className="flex-1 p-2 bg-gray-100 rounded border border-gray-200 font-mono text-xs break-all flex items-center">
                            {deviceId}
                        </code>
                        <button
                            onClick={copyDeviceId}
                            className="btn btn-secondary text-xs py-1 px-3"
                            style={{ padding: '0.5rem' }}
                        >
                            نسخ 📋
                        </button>
                    </div>
                    <p className="text-xs mt-2 text-gray-400">
                        * يرجى إرسال هذا الكود للمسؤول للحصول على مفتاح التفعيل الدائم.
                    </p>
                </div>

                <form onSubmit={handleActivate} className="space-y-6">
                    <div>
                        <label htmlFor="licenseKey" className="label">
                            مفتاح الترخيص (License Key)
                        </label>
                        <textarea
                            id="licenseKey"
                            className="input w-full font-mono text-sm"
                            style={{ height: '80px', padding: '1rem', resize: 'none' }}
                            value={licenseKey}
                            onChange={(e) => setLicenseKey(e.target.value)}
                            required
                            placeholder="BAYAN-XXXX-XXXX-..."
                        />
                    </div>

                    {error && (
                        <div className="p-4 rounded-lg" style={{
                            backgroundColor: 'rgba(239, 68, 68, 0.1)',
                            color: 'var(--color-error)',
                            border: '1px solid var(--color-error)'
                        }}>
                            {error}
                        </div>
                    )}

                    {success && (
                        <div className="p-4 rounded-lg" style={{
                            backgroundColor: 'rgba(16, 185, 129, 0.1)',
                            color: '#10b981',
                            border: '1px solid #10b981'
                        }}>
                            {success}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="btn btn-primary w-full text-lg py-3"
                        disabled={loading}
                    >
                        {loading ? (
                            <div className="spinner mx-auto" style={{ width: '24px', height: '24px' }}></div>
                        ) : (
                            '🚀 تفعيل الآن'
                        )}
                    </button>

                    {status && status.isValid && status.licenseType === 'trial' && (
                        <button
                            type="button"
                            onClick={() => router.push('/')}
                            className="btn w-full text-gray-500 mt-2"
                            style={{ background: 'transparent', border: '1px solid #e2e8f0' }}
                        >
                            إغلاق والمتابعة بالنسخة التجريبية
                        </button>
                    )}
                </form>

                <div className="mt-8 pt-6 border-t text-center" style={{ borderColor: 'var(--color-border)' }}>
                    <p className="text-sm text-gray-500 mb-2">
                        للدعم الفني والاستفسار، يرجى التواصل مع مسؤول النظام:
                    </p>
                    <a
                        href="https://wa.me/972598828697"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-green-50 text-green-600 font-bold hover:bg-green-100 transition-colors no-underline"
                        style={{ fontSize: '0.9rem' }}
                    >
                        <span>💬 م. أحمد الصفدي</span>
                    </a>
                </div>
            </div>
        </div>
    );
}
