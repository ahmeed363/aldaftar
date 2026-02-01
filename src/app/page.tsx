'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { db, calculateDailySummary, addTransaction, User } from '@/lib/db';
import { formatCurrency, getTodayDate, getBrowserDeviceId } from '@/lib/utils';

// --- INLINED TYPES ---
interface Insight {
  id: string;
  type: 'warning' | 'info' | 'success' | 'tip' | 'reminder';
  icon: string;
  title: string;
  message: string;
  priority: number;
}

// --- CONSOLIDATED COMPONENTS ---

// 1. Autocomplete Input Component
function AutocompleteInput({
  id, value, onChange, placeholder = '', className = '', style = {}, wordFrequency, phraseFrequency, maxSuggestions = 5, rows = 3
}: {
  id: string; value: string; onChange: (value: string) => void; placeholder?: string; className?: string; style?: React.CSSProperties; wordFrequency: Map<string, number>; phraseFrequency?: Map<string, number>; maxSuggestions?: number; rows?: number;
}) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [cursorPosition, setCursorPosition] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const getCurrentWord = (text: string, position: number) => {
    const beforeCursor = text.substring(0, position);
    const afterCursor = text.substring(position);
    const startMatch = beforeCursor.match(/\S+$/);
    const endMatch = afterCursor.match(/^\S+/);
    const start = startMatch ? position - (startMatch[0]?.length || 0) : position;
    const end = endMatch ? position + (endMatch[0]?.length || 0) : position;
    return { word: text.substring(start, end), start, end };
  };

  useEffect(() => {
    const currentWord = getCurrentWord(value, cursorPosition);
    if (currentWord.word.trim().length > 0) {
      const inputLower = currentWord.word.toLowerCase();
      const words = Array.from(wordFrequency.entries());
      const startsWith = words.filter(([word]) => word.toLowerCase().startsWith(inputLower)).sort((a, b) => b[1] - a[1]);
      const contains = words.filter(([word]) => !word.toLowerCase().startsWith(inputLower) && word.toLowerCase().includes(inputLower)).sort((a, b) => b[1] - a[1]);
      const wordSugs = [...startsWith, ...contains].slice(0, maxSuggestions).map(([word]) => word);

      let phraseSugs: string[] = [];
      if (phraseFrequency && value.trim().length > 0) {
        phraseSugs = Array.from(phraseFrequency.entries())
          .filter(([phrase]) => phrase.toLowerCase().startsWith(value.toLowerCase()))
          .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([phrase]) => phrase);
      }
      const allSuggestions = [...new Set([...phraseSugs, ...wordSugs])].slice(0, maxSuggestions);
      setSuggestions(allSuggestions);
      setShowSuggestions(allSuggestions.length > 0);
    } else {
      setShowSuggestions(false);
    }
  }, [value, cursorPosition, wordFrequency, phraseFrequency]);

  const selectSuggestion = (suggestion: string) => {
    const currentWord = getCurrentWord(value, cursorPosition);
    const newValue = value.substring(0, currentWord.start) + suggestion + ' ' + value.substring(currentWord.end);
    onChange(newValue.trim());
    setShowSuggestions(false);
    setTimeout(() => {
      if (textareaRef.current) {
        const pos = currentWord.start + suggestion.length + 1;
        textareaRef.current.setSelectionRange(pos, pos);
        textareaRef.current.focus();
      }
    }, 0);
  };

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <textarea
        ref={textareaRef} id={id} className={className} style={style} value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (!showSuggestions) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIndex(p => (p + 1) % suggestions.length); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setSelectedIndex(p => (p - 1 + suggestions.length) % suggestions.length); }
          else if (e.key === 'Enter' && selectedIndex >= 0) { e.preventDefault(); selectSuggestion(suggestions[selectedIndex]); }
          else if (e.key === 'Escape') { setShowSuggestions(false); }
        }}
        onSelect={() => textareaRef.current && setCursorPosition(textareaRef.current.selectionStart)}
        placeholder={placeholder} rows={rows}
      />
      {showSuggestions && (
        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'white', border: '2px solid #e2e8f0', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', zIndex: 1000, maxHeight: '200px', overflowY: 'auto' }}>
          {suggestions.map((s, i) => (
            <div key={i} onClick={() => selectSuggestion(s)} style={{ padding: '0.75rem 1rem', cursor: 'pointer', background: i === selectedIndex ? '#6366f1' : 'white', color: i === selectedIndex ? 'white' : 'inherit', fontWeight: i === selectedIndex ? '700' : '500' }}>{s}</div>
          ))}
        </div>
      )}
    </div>
  );
}

// 2. Insights Panel Component
function InsightsPanel({ insights }: { insights: Insight[] }) {
  if (insights.length === 0) return null;
  const getColor = (type: string) => {
    if (type === 'warning') return 'linear-gradient(135deg, #f59e0b 0%, #f97316 100%)';
    if (type === 'success') return 'linear-gradient(135deg, #10b981 0%, #34d399 100%)';
    if (type === 'tip') return 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)';
    return 'linear-gradient(135deg, #3b82f6 0%, #60a5fa 100%)';
  };
  return (
    <div className="container mx-auto" style={{ marginBottom: '2.5rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
        {insights.map(item => (
          <div key={item.id} className="card animate-fade-in" style={{
            background: getColor(item.type),
            color: 'white',
            padding: '1.5rem',
            border: 'none',
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            boxShadow: '0 8px 20px rgba(0,0,0,0.1)'
          }}>
            <div style={{ position: 'absolute', top: '-15px', right: '-15px', fontSize: '5rem', opacity: '0.12', transform: 'rotate(-15deg)' }}>{item.icon}</div>
            <div style={{ position: 'relative', zIndex: 1 }}>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginBottom: '0.75rem' }}>
                <div style={{ background: 'rgba(255,255,255,0.2)', padding: '0.5rem', borderRadius: '12px', display: 'flex' }}>
                  <span style={{ fontSize: '1.5rem' }}>{item.icon}</span>
                </div>
                <h3 style={{ fontWeight: '800', fontSize: '1.1rem', margin: 0, letterSpacing: '0' }}>{item.title}</h3>
              </div>
              <p style={{ fontSize: '1rem', lineHeight: '1.5', margin: 0, opacity: '0.95', fontWeight: '500' }}>{item.message}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// --- MAIN PAGE COMPONENT ---
export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [summary, setSummary] = useState({ income: 0, expense: 0, profit: 0, actualIncome: 0, actualExpense: 0, actualProfit: 0, debtsOwedToMe: 0, debtsIOwe: 0, netDebts: 0 });
  const [loading, setLoading] = useState(true);
  const [showIncomeDialog, setShowIncomeDialog] = useState(false);
  const [showExpenseDialog, setShowExpenseDialog] = useState(false);
  const [insights, setInsights] = useState<Insight[]>([]);
  const [isOfflineReady, setIsOfflineReady] = useState(false);
  const [licenseStatus, setLicenseStatus] = useState<any>(null);
  const router = useRouter();

  useEffect(() => {
    const userStr = localStorage.getItem('currentUser');
    if (!userStr) { router.push('/login'); return; }
    try {
      const currentUser = JSON.parse(userStr);
      setUser(currentUser);
      const browserId = getBrowserDeviceId();
      checkLicense(browserId);
      if (currentUser.id) loadSummary(currentUser.id);
    } catch (e) {
      console.error('Session error:', e);
      router.push('/login');
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then(() => setIsOfflineReady(true));
    }
  }, [router]);

  const checkLicense = async (deviceId: string) => {
    try {
      const response = await fetch(`/api/license?deviceId=${deviceId}`, { cache: 'no-store' });
      if (response.ok) {
        const data = await response.json();
        setLicenseStatus(data);
        localStorage.setItem('cached_license_status', JSON.stringify(data));
        if (!data.isValid) router.push('/activate');
      } else throw new Error();
    } catch {
      const cached = localStorage.getItem('cached_license_status');
      if (cached) {
        const data = JSON.parse(cached);
        setLicenseStatus(data);
        if (!data.isValid) router.push('/activate');
      }
    }
  };

  const loadSummary = async (userId: number) => {
    setLoading(true);
    try {
      const dailyData = await calculateDailySummary(userId, getTodayDate());
      setSummary(dailyData);

      // Attempt to fetch fresh insights
      try {
        const insightsResponse = await fetch('/api/insights', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, todaySummary: dailyData })
        });

        if (insightsResponse.ok) {
          const data = await insightsResponse.json();
          const freshInsights = data.insights || [];
          setInsights(freshInsights);
          localStorage.setItem('cached_insights', JSON.stringify(freshInsights));
        }
      } catch (apiErr) {
        console.warn('Insights API failed, using cache:', apiErr);
        const cached = localStorage.getItem('cached_insights');
        if (cached) setInsights(JSON.parse(cached));
      }
    } catch (e) {
      console.error('Summary load error:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleTransaction = async (data: any) => {
    if (!user?.id) return;
    await addTransaction({ ...data, userId: user.id, date: getTodayDate() });
    setShowIncomeDialog(false);
    setShowExpenseDialog(false);
    loadSummary(user.id);
  };

  if (loading || !user) return <div className="min-h-screen flex items-center justify-center"><div className="spinner"></div></div>;

  return (
    <div className="min-h-screen">
      <header className="page-header container mx-auto" style={{ padding: '2rem 1rem 6rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: 'clamp(1.5rem, 5vw, 2.5rem)', fontWeight: '900', color: 'white', textShadow: '0 2px 4px rgba(0,0,0,0.2)' }}>أهلاً، {user.name} 👋</h1>
            <p style={{ color: 'rgba(255, 255, 255, 0.9)', fontSize: '1.1rem', fontWeight: '500' }}>إليك ملخص أداء عملك لليوم</p>
            {licenseStatus && licenseStatus.licenseType === 'trial' && (
              <div style={{ fontSize: '0.85rem', color: '#ffedd5', marginTop: '0.5rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                🗓️ باقي {licenseStatus.daysRemaining} أيام على الفترة التجريبية
              </div>
            )}
            {isOfflineReady && (
              <div style={{ fontSize: '0.75rem', color: 'rgba(255, 255, 255, 0.7)', marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span style={{ width: '8px', height: '8px', background: '#10b981', borderRadius: '50%' }}></span> جاهز للعمل بدون إنترنت
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', zIndex: 100 }}>
            <a href="/settings" className="btn" style={{ background: 'rgba(255,255,255,0.2)', backdropFilter: 'blur(10px)', color: 'white', padding: '0.75rem 1rem', textDecoration: 'none', fontWeight: '700', position: 'relative' }}>⚙️</a>
            <a href="/transactions" className="btn" style={{ background: 'rgba(255,255,255,0.2)', backdropFilter: 'blur(10px)', color: 'white', padding: '0.75rem 1.5rem', textDecoration: 'none', fontWeight: '700', position: 'relative' }}>السجل</a>
          </div>
        </div>
      </header>

      <main className="container mx-auto" style={{ marginTop: '-4rem', padding: '0 1rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
          <SummaryCard title="الدخل اليومي" value={summary.actualIncome} icon="📈" color="#10b981" />
          <SummaryCard title="المصروف اليومي" value={summary.actualExpense} icon="📉" color="#ef4444" />
          <SummaryCard title="الصافي الفعلي" value={summary.actualProfit} icon="💰" color="#8b5cf6" />
        </div>

        {insights.length > 0 && <InsightsPanel insights={insights} />}

        <div style={{ borderTop: '2px dashed #e2e8f0', marginTop: '2.5rem', paddingTop: '2rem' }}>
          <h3 style={{ fontWeight: '800', marginBottom: '1.5rem', color: '#64748b' }}>📊 الديون والعمليات الآجلة</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div className="card" style={{ padding: '1rem', borderRight: '4px solid #3b82f6' }}>
              <div style={{ fontSize: '0.85rem', color: '#64748b' }}>ديون لي (عند الناس)</div>
              <div style={{ fontSize: '1.5rem', fontWeight: '900', color: '#3b82f6' }}>{formatCurrency(summary.debtsOwedToMe)}</div>
            </div>
            <div className="card" style={{ padding: '1rem', borderRight: '4px solid #f59e0b' }}>
              <div style={{ fontSize: '0.85rem', color: '#64748b' }}>ديون علي (للموردين)</div>
              <div style={{ fontSize: '1.5rem', fontWeight: '900', color: '#f59e0b' }}>{formatCurrency(summary.debtsIOwe)}</div>
            </div>
          </div>
        </div>
      </main>

      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', height: '5rem', boxShadow: '0 -4px 20px rgba(0,0,0,0.1)', zIndex: 100 }}>
        <button onClick={() => setShowIncomeDialog(true)} className="btn" style={{ background: '#10b981', color: 'white', borderRadius: 0, fontSize: '1.2rem', fontWeight: '800' }}>💰  إضافة دخل و مبيعات</button>
        <button onClick={() => setShowExpenseDialog(true)} className="btn" style={{ background: '#ef4444', color: 'white', borderRadius: 0, fontSize: '1.2rem', fontWeight: '800' }}>🔻 إضافة مصروف و مشتريات</button>
      </div>

      {showIncomeDialog && <TransactionDialog type="income" onClose={() => setShowIncomeDialog(false)} onSubmit={handleTransaction} />}
      {showExpenseDialog && <TransactionDialog type="expense" onClose={() => setShowExpenseDialog(false)} onSubmit={handleTransaction} />}
    </div>
  );
}

function SummaryCard({ title, value, icon, color }: any) {
  return (
    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div><div style={{ fontSize: '2rem' }}>{icon}</div><div style={{ fontSize: '0.9rem', color: '#64748b', fontWeight: '600' }}>{title}</div></div>
      <div style={{ fontSize: '1.75rem', fontWeight: '900', color }}>{formatCurrency(value)}</div>
    </div>
  );
}

function TransactionDialog({ type, onClose, onSubmit }: any) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'نقدي' | 'تطبيق' | 'أجل'>('نقدي');
  const [suggestions, setSuggestions] = useState({ words: new Map(), phrases: new Map() });

  useEffect(() => {
    const load = async () => {
      try {
        const u = localStorage.getItem('currentUser');
        if (!u) return;
        const cur = JSON.parse(u);
        const trans = await db.transactions.where('userId').equals(cur.id).toArray();
        const words = new Map();
        const phrases = new Map();
        trans.forEach(t => {
          if (!t.note) return;
          const w = t.note.split(/\s+/).map(x => x.trim()).filter(x => x.length > 0);
          w.forEach(x => words.set(x, (words.get(x) || 0) + 1));
          phrases.set(t.note.trim(), (phrases.get(t.note.trim()) || 0) + 1);
        });
        setSuggestions({ words, phrases });
      } catch (e) { console.error('Suggestion load error:', e); }
    };
    load();
  }, []);

  const config = type === 'income' ? { title: 'إضافة دخل جديد', gradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', icon: '💰' } : { title: 'إضافة مصروف جديد', gradient: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', icon: '🔻' };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({ amount: Number(amount), note, paymentMethod, type });
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 1000 }}>
      <div className="card" style={{ width: '100%', maxWidth: '500px', padding: 0, overflow: 'hidden' }}>
        <div style={{ background: config.gradient, color: 'white', padding: '1.5rem', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button onClick={onClose} type="button" style={{ background: 'white', border: 'none', borderRadius: '50%', width: '30px', height: '30px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800' }}>✕</button>
          <h2 style={{ fontSize: '1.5rem', fontWeight: '800', margin: 0, flex: 1, textAlign: 'center' }}>{config.title}</h2>
          <button onClick={handleSubmit} type="button" className="btn" style={{ background: 'white', color: config.gradient.includes('10b981') ? '#10b981' : '#ef4444', fontSize: '1rem', padding: '0.5rem 1rem', fontWeight: '800', border: 'none', borderRadius: '8px', boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}>{config.icon} حفظ</button>
        </div>
        <form onSubmit={handleSubmit} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div><label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '700' }}>المبلغ</label><input type="number" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} required className="input" style={{ width: '100%', fontSize: '1.5rem', fontWeight: '800' }} placeholder="0.00" autoFocus /></div>
          <div><label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '700' }}>البيان / الوصف</label><AutocompleteInput id="note" value={note} onChange={setNote} placeholder="مثال: مبيعات الصباح..." className="input" style={{ width: '100%' }} wordFrequency={suggestions.words} phraseFrequency={suggestions.phrases} /></div>
          <div><label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '700' }}>طريقة الدفع</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
              {(['نقدي', 'تطبيق', 'أجل'] as const).map(m => (
                <button key={m} type="button" onClick={() => setPaymentMethod(m)} style={{ padding: '0.75rem', borderRadius: '10px', border: paymentMethod === m ? '2px solid #6366f1' : '2px solid #e2e8f0', background: paymentMethod === m ? '#6366f111' : 'white', fontWeight: '700' }}>{m === 'نقدي' ? '💵 نقدي' : m === 'تطبيق' ? '📱 تطبيق' : '📝 أجل'}</button>
              ))}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
