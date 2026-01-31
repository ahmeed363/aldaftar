'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import '../globals.css';

export default function LoginPage() {
    const [name, setName] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, password })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'فشل تسجيل الدخول');
            }

            // Save token and user to localStorage
            localStorage.setItem('token', data.token);
            localStorage.setItem('currentUser', JSON.stringify(data.user));

            // Redirect to home
            router.push('/');
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-4" style={{
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
        }}>
            <div className="card w-full max-w-md animate-fade-in">
                <div className="text-center mb-8">
                    <h1 className="text-4xl font-bold mb-2" style={{ color: 'var(--color-primary)' }}>
                        📖 الدفتر
                    </h1>
                    <p className="text-lg" style={{ color: 'var(--color-text-secondary)' }}>
                        دفتر الحسابات اليومية
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <label htmlFor="name" className="label">
                            اسم المستخدم
                        </label>
                        <input
                            id="name"
                            type="text"
                            className="input"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                            placeholder="أدخل اسمك"
                            autoComplete="username"
                        />
                    </div>

                    <div>
                        <label htmlFor="password" className="label">
                            كلمة المرور
                        </label>
                        <input
                            id="password"
                            type="password"
                            className="input"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            placeholder="••••••••"
                            autoComplete="current-password"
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

                    <button
                        type="submit"
                        className="btn btn-primary w-full text-lg"
                        disabled={loading}
                    >
                        {loading ? (
                            <div className="spinner mx-auto" style={{ width: '24px', height: '24px' }}></div>
                        ) : (
                            '🔐 تسجيل الدخول'
                        )}
                    </button>
                </form>

                <div className="mt-6 text-center">
                    <p style={{ color: 'var(--color-text-secondary)' }}>
                        ليس لديك حساب؟{' '}
                        <Link
                            href="/register"
                            className="font-bold"
                            style={{ color: 'var(--color-primary)' }}
                        >
                            إنشاء حساب جديد
                        </Link>
                    </p>
                </div>

                <div className="mt-8 pt-6 border-t" style={{ borderColor: 'var(--color-border)' }}>
                    <p className="text-sm text-center" style={{ color: 'var(--color-text-secondary)' }}>
                        💡 تطبيق بسيط لإدارة الدخل والمصروفات اليومية
                    </p>
                </div>
            </div>
        </div>
    );
}
