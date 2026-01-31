'use client';

import { Insight } from '@/lib/insights';

interface InsightsPanelProps {
    insights: Insight[];
}

export default function InsightsPanel({ insights }: InsightsPanelProps) {
    if (insights.length === 0) return null;

    const getInsightColor = (type: Insight['type']) => {
        switch (type) {
            case 'warning':
                return 'linear-gradient(135deg, #f59e0b 0%, #f97316 100%)';
            case 'info':
                return 'linear-gradient(135deg, #3b82f6 0%, #60a5fa 100%)';
            case 'success':
                return 'linear-gradient(135deg, #10b981 0%, #34d399 100%)';
            case 'tip':
                return 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)';
            case 'reminder':
                return 'linear-gradient(135deg, #ec4899 0%, #f472b6 100%)';
        }
    };

    return (
        <div className="container mx-auto mb-8">
            <h2 style={{
                fontSize: 'clamp(1.25rem, 3.5vw, 1.75rem)',
                fontWeight: '800',
                marginBottom: '1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
            }}>
                <span style={{
                    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text'
                }}>
                    💡 نصائح ذكية
                </span>
            </h2>

            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '1rem'
            }}>
                {insights.map((insight) => (
                    <div
                        key={insight.id}
                        className="card"
                        style={{
                            background: getInsightColor(insight.type),
                            color: 'white',
                            padding: '1.25rem',
                            position: 'relative',
                            overflow: 'hidden',
                            border: 'none',
                            cursor: 'default',
                            transition: 'transform 0.2s ease',
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.transform = 'translateY(-2px)';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.transform = 'translateY(0)';
                        }}
                    >
                        {/* Background decoration */}
                        <div style={{
                            position: 'absolute',
                            top: '-20px',
                            right: '-20px',
                            fontSize: '5rem',
                            opacity: '0.15',
                            pointerEvents: 'none'
                        }}>
                            {insight.icon}
                        </div>

                        <div style={{ position: 'relative', zIndex: 1 }}>
                            {/* Icon and Title */}
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                marginBottom: '0.5rem'
                            }}>
                                <span style={{ fontSize: '1.75rem' }}>{insight.icon}</span>
                                <h3 style={{
                                    fontSize: '1.1rem',
                                    fontWeight: '700',
                                    margin: 0
                                }}>
                                    {insight.title}
                                </h3>
                            </div>

                            {/* Message */}
                            <p style={{
                                fontSize: '0.95rem',
                                opacity: '0.95',
                                margin: 0,
                                lineHeight: '1.5'
                            }}>
                                {insight.message}
                            </p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
