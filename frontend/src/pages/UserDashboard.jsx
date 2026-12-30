import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import {
    LogOut, LayoutDashboard, ClipboardList, Target, Menu, X,
    Flame, Award, CheckCircle, CalendarDays, BookOpen, MessageSquare
} from 'lucide-react';
import { useAuth, API_URL } from '../context/AuthContext';
import DailyHabitForm from '../components/DailyHabitForm';
import HabitManager from '../components/HabitManager';
import ScoreTrendChart from '../components/ScoreTrendChart';
import MentorAndQAPanel from '../components/MentorAndQAPanel';

const navItems = [
    { key: 'overview', icon: LayoutDashboard, label: 'Overview' },
    { key: 'checkin',  icon: ClipboardList,   label: 'Daily Check-In' },
    { key: 'goals',    icon: Target,          label: 'Goals & Templates' },
    { key: 'mentor',   icon: MessageSquare,   label: 'Mentor & Q&A' }
];

const UserDashboard = () => {
    const { user, logout } = useAuth();
    const [view, setView] = useState('overview');
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [history, setHistory] = useState({ entries: [], stats: { totalEntries: 0, avgScore: 0, bestScore: 0, currentStreak: 0, longestStreak: 0, reviewedCount: 0, habitStats: [] } });
    const [expandedId, setExpandedId] = useState(null);

    const fetchHistory = useCallback(async () => {
        try {
            const res = await axios.get(`${API_URL}/entries/history`);
            setHistory(res.data);
        } catch (err) {
            console.error(err);
        }
    }, []);

    useEffect(() => {
        fetchHistory();
    }, [fetchHistory]);

    const { entries, stats } = history;
    const trendData = [...entries]
        .slice(0, 14)
        .reverse()
        .map((e) => ({ date: e.date, score: e.finalScore ?? e.autoScore ?? 0 }));

    // Calculate challenge progress if in timed challenge mode
    let challengeLabel = 'Continuous Tracking';
    let challengePercent = 0;
    if (user?.program?.mode === 'challenge' && user?.program?.startDate && user?.program?.durationDays) {
        const start = new Date(`${user.program.startDate}T00:00:00Z`);
        const today = new Date(`${new Date().toISOString().split('T')[0]}T00:00:00Z`);
        const dayNum = Math.max(1, Math.min(user.program.durationDays, Math.floor((today - start) / 86400000) + 1));
        challengeLabel = `Day ${dayNum} of ${user.program.durationDays}`;
        challengePercent = Math.round((dayNum / user.program.durationDays) * 100);
    }

    const switchView = (key) => {
        setView(key);
        setSidebarOpen(false);
    };

    return (
        <div className="layout">
            {/* Mobile header */}
            <div className="mobile-header">
                <button className="hamburger" onClick={() => setSidebarOpen((o) => !o)} aria-label="Toggle menu">
                    {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
                </button>
                <span className="mobile-header__brand">Daily Tracker</span>
                <button className="hamburger" onClick={logout} aria-label="Logout">
                    <LogOut size={20} color="#ff6b6b" />
                </button>
            </div>

            <div className={`sidebar-overlay${sidebarOpen ? ' sidebar-overlay--open' : ''}`} onClick={() => setSidebarOpen(false)} />

            <aside className={`sidebar${sidebarOpen ? ' sidebar--open' : ''}`}>
                <div className="sidebar__brand">
                    <h3>Daily Tracker</h3>
                    <p>{user?.program?.title || 'Personal Goals'}</p>
                </div>

                <nav className="sidebar__nav">
                    {navItems.map(({ key, icon: Icon, label }) => (
                        <button
                            key={key}
                            className={`sidebar__nav-btn ${view === key ? 'sidebar__nav-btn--active' : 'sidebar__nav-btn--inactive'}`}
                            onClick={() => switchView(key)}
                        >
                            <Icon size={18} /> {label}
                        </button>
                    ))}
                </nav>

                {user?.mentor_id?.name && (
                    <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: '12px', padding: '12px', marginBottom: '16px', fontSize: '12px' }}>
                        <div style={{ opacity: 0.7, display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <BookOpen size={13} /> Assigned Mentor
                        </div>
                        <div style={{ fontWeight: 700, color: '#FAB95B', marginTop: '4px' }}>{user.mentor_id.name}</div>
                    </div>
                )}

                <button className="sidebar__logout" onClick={logout}>
                    <LogOut size={18} /> Logout
                </button>
            </aside>

            <main className="main-content">
                <div className="page-header">
                    <div>
                        <h1>Hello, {user?.name}</h1>
                        <p style={{ color: '#64748b', marginTop: '4px', fontSize: '14px' }}>
                            {challengeLabel}
                            {user?.mentor_id?.name ? ` • Mentor: ${user.mentor_id.name}` : ' • Self-tracking mode'}
                        </p>
                    </div>

                    <div className="weekly-score">
                        <p className="weekly-score__label">{user?.program?.mode === 'challenge' ? 'CHALLENGE PROGRESS' : 'AVG SCORE'}</p>
                        <p className="weekly-score__value">{user?.program?.mode === 'challenge' ? `${challengePercent}%` : `${stats.avgScore}%`}</p>
                        <p className="weekly-score__sub">{challengeLabel}</p>
                        <div className="progress-bar-wrap">
                            <div
                                className="progress-bar-fill"
                                style={{ width: `${user?.program?.mode === 'challenge' ? challengePercent : stats.avgScore}%` }}
                            />
                        </div>
                    </div>
                </div>

                {view === 'overview' && (
                    <div className="fade-in">
                        <div className="stats-grid">
                            {[
                                { label: 'Current Streak', value: `${stats.currentStreak}d`, Icon: Flame, bg: '#ffedd5' },
                                { label: 'Longest Streak', value: `${stats.longestStreak}d`, Icon: Award, bg: '#fef3c7' },
                                { label: 'Avg Score', value: `${stats.avgScore}%`, Icon: Target, bg: '#e0e7ff' },
                                { label: 'Days Logged', value: stats.totalEntries, Icon: CalendarDays, bg: '#e0f2fe' },
                                { label: 'Reviewed', value: stats.reviewedCount, Icon: CheckCircle, bg: '#dcfce7' }
                            ].map(({ label, value, Icon, bg }) => (
                                <div key={label} className="card-static stat-card">
                                    <div className="stat-card__icon" style={{ background: bg }}>
                                        <Icon size={20} />
                                    </div>
                                    <p className="stat-card__value">{value}</p>
                                    <p className="stat-card__label">{label}</p>
                                </div>
                            ))}
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginBottom: '24px' }}>
                            <div className="card-static">
                                <h3 style={{ marginBottom: '14px', fontSize: '16px' }}>Last 14 Days Score Trend</h3>
                                <ScoreTrendChart data={trendData} label="Daily Score" />
                            </div>

                            <div className="card-static">
                                <h3 style={{ marginBottom: '14px', fontSize: '16px' }}>Habit Consistency</h3>
                                {stats.habitStats?.length === 0 ? (
                                    <div className="empty-state">
                                        <p style={{ marginBottom: '12px' }}>No habit logs yet.</p>
                                        <button className="btn btn-accent btn-sm" onClick={() => setView('goals')}>
                                            Choose Starter Template
                                        </button>
                                    </div>
                                ) : (
                                    stats.habitStats.slice(0, 7).map((h) => (
                                        <div key={h.title} style={{ marginBottom: '12px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px' }}>
                                                <span style={{ fontWeight: 600 }}>{h.title}</span>
                                                <span style={{ color: '#64748b' }}>{h.completionRate}% ({h.met}/{h.total})</span>
                                            </div>
                                            <div style={{ background: '#e2e8f0', borderRadius: '999px', height: '8px', overflow: 'hidden' }}>
                                                <div style={{ width: `${h.completionRate}%`, height: '100%', background: h.completionRate >= 70 ? '#22c55e' : '#FAB95B', borderRadius: '999px' }} />
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        <div className="card-static">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                                <h3 style={{ margin: 0, fontSize: '16px' }}>Recent Entry History</h3>
                                <button className="btn btn-primary btn-sm" onClick={() => setView('checkin')}>
                                    + Log Today
                                </button>
                            </div>

                            {entries.length === 0 ? (
                                <div className="empty-state">
                                    No entries yet! Click <strong>Goals &amp; Templates</strong> to pick a starter template or add habits, then log your first day.
                                </div>
                            ) : (
                                entries.map((entry) => {
                                    const open = expandedId === entry._id;
                                    return (
                                        <div key={entry._id} className="entry-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                                            <div
                                                onClick={() => setExpandedId(open ? null : entry._id)}
                                                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', gap: '12px', flexWrap: 'wrap' }}
                                            >
                                                <div>
                                                    <div className="entry-row__date">
                                                        <CalendarDays size={15} /> {entry.date}
                                                    </div>
                                                    <div style={{ display: 'flex', gap: '6px', marginTop: '4px', flexWrap: 'wrap', alignItems: 'center' }}>
                                                        <span className={`badge badge--${entry.status}`}>{entry.status.replace('_', ' ')}</span>
                                                        <span style={{ fontSize: '12px', color: '#64748b' }}>
                                                            {entry.completedCount}/{entry.scorableCount} goals met
                                                        </span>
                                                        {entry.mood && <span style={{ fontSize: '12px', color: '#64748b' }}>&bull; Mood: {entry.mood}/5</span>}
                                                    </div>
                                                </div>
                                                <div className="entry-row__score">
                                                    {entry.finalScore ?? entry.autoScore ?? 0}%
                                                    {entry.isOverridden && (
                                                        <div style={{ fontSize: '10px', color: '#92400e', fontWeight: 600 }}>Adjusted (Auto {entry.autoScore}%)</div>
                                                    )}
                                                </div>
                                            </div>

                                            {open && (
                                                <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #e2e8f0', fontSize: '13px' }}>
                                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' }}>
                                                        {(entry.responses || []).map((r) => (
                                                            <div key={r.habit_id} style={{ padding: '8px 10px', background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                                <div style={{ fontWeight: 600, color: 'var(--primary)' }}>{r.title}</div>
                                                                <div style={{ color: r.met ? '#16a34a' : '#64748b', marginTop: '2px' }}>
                                                                    {r.type === 'boolean' ? (r.value ? 'Done' : 'Not done') : `${r.value ?? '—'}${r.unit ? ` ${r.unit}` : ''}`}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                    {entry.note && (
                                                        <p style={{ marginTop: '10px', color: '#475569' }}><strong>Note:</strong> {entry.note}</p>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                )}

                {view === 'checkin' && (
                    <DailyHabitForm
                        onSuccess={fetchHistory}
                        onOpenGoals={() => setView('goals')}
                    />
                )}

                {view === 'goals' && (
                    <HabitManager onChanged={fetchHistory} />
                )}

                {view === 'mentor' && (
                    <MentorAndQAPanel />
                )}
            </main>
        </div>
    );
};

export default UserDashboard;
