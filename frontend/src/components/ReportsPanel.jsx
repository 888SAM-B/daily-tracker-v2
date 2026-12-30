import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { Download, Printer, BarChart2, Users, ClipboardList, CheckCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import { API_URL } from '../context/AuthContext';
import ScoreTrendChart from './ScoreTrendChart';

const dateDaysAgo = (days) => {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d.toISOString().split('T')[0];
};

const ReportsPanel = ({ role = 'mentor', title = 'Reports & Analytics' }) => {
    const [from, setFrom] = useState(dateDaysAgo(27));
    const [to, setTo] = useState(new Date().toISOString().split('T')[0]);
    const [mentorId, setMentorId] = useState('all');
    const [userId, setUserId] = useState('all');
    const [status, setStatus] = useState('all');
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState('users'); // 'users' | 'entries'
    const [exporting, setExporting] = useState(false);

    const fetchReport = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (from) params.from = from;
            if (to) params.to = to;
            if (role === 'admin' && mentorId) params.mentorId = mentorId;
            if (userId && userId !== 'all') params.userId = userId;
            if (status && status !== 'all') params.status = status;

            const res = await axios.get(`${API_URL}/reports/summary`, { params });
            setReport(res.data);
        } catch (err) {
            console.error('Report load failed:', err);
        } finally {
            setLoading(false);
        }
    }, [from, to, mentorId, userId, status, role]);

    useEffect(() => {
        fetchReport();
    }, [fetchReport]);

    const applyPreset = (days) => {
        if (days === 'all') {
            setFrom('');
            setTo('');
        } else {
            setFrom(dateDaysAgo(days - 1));
            setTo(new Date().toISOString().split('T')[0]);
        }
    };

    const handleDownloadCsv = async (mode) => {
        setExporting(true);
        try {
            const params = { mode };
            if (from) params.from = from;
            if (to) params.to = to;
            if (role === 'admin' && mentorId) params.mentorId = mentorId;
            if (userId && userId !== 'all') params.userId = userId;
            if (status && status !== 'all') params.status = status;

            const res = await axios.get(`${API_URL}/reports/export.csv`, {
                params,
                responseType: 'blob'
            });
            const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `daily-tracker-${mode}-${new Date().toISOString().split('T')[0]}.csv`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch {
            alert('Failed to export CSV report.');
        } finally {
            setExporting(false);
        }
    };

    const selectedMentorLabel = role === 'admin'
        ? (mentorId === 'all'
            ? 'All Mentors'
            : mentorId === 'unassigned'
                ? 'Unassigned Users'
                : (report?.mentors?.find((m) => m._id === mentorId)?.name || 'Selected Mentor'))
        : 'My Assigned Users';

    return (
        <div className="fade-in">
            {/* Printable report header */}
            <div className="print-only" style={{ marginBottom: '20px', borderBottom: '2px solid #1A3263', paddingBottom: '12px' }}>
                <h1 style={{ margin: 0 }}>Daily Tracker — {title}</h1>
                <p style={{ fontSize: '13px', color: '#475569', marginTop: '4px' }}>
                    Scope: <strong>{selectedMentorLabel}</strong> &bull;
                    Date Range: <strong>{from || 'Beginning'}</strong> to <strong>{to || 'Today'}</strong> &bull;
                    Generated: {new Date().toLocaleString()}
                </p>
            </div>

            <div className="page-header no-print" style={{ marginBottom: '20px', alignItems: 'center' }}>
                <div>
                    <h2 style={{ margin: 0 }}>{title}</h2>
                    <p style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
                        {role === 'admin'
                            ? 'Filter across all users, dates, statuses, or by mentor.'
                            : 'Analyze performance and export reports for your assigned users.'}
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                        className="btn btn-outline btn-sm"
                        disabled={exporting}
                        onClick={() => handleDownloadCsv('users')}
                    >
                        <Download size={14} /> Users CSV
                    </button>
                    <button
                        className="btn btn-outline btn-sm"
                        disabled={exporting}
                        onClick={() => handleDownloadCsv('entries')}
                    >
                        <Download size={14} /> Entries CSV
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
                        <Printer size={14} /> Print / PDF
                    </button>
                </div>
            </div>

            {/* Filters */}
            <div className="card-static no-print" style={{ marginBottom: '20px', padding: '18px 20px' }}>
                <div style={{ display: 'flex', gap: '6px', marginBottom: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', marginRight: '4px' }}>Quick Range:</span>
                    {[
                        { label: '7 Days', val: 7 },
                        { label: '28 Days', val: 28 },
                        { label: '30 Days', val: 30 },
                        { label: 'All Time', val: 'all' }
                    ].map((p) => (
                        <button key={p.label} type="button" className="btn btn-outline btn-sm" onClick={() => applyPreset(p.val)}>
                            {p.label}
                        </button>
                    ))}
                </div>

                <div className="filter-bar" style={{ marginBottom: 0 }}>
                    <div className="field">
                        <label>From Date</label>
                        <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
                    </div>
                    <div className="field">
                        <label>To Date</label>
                        <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
                    </div>

                    {role === 'admin' && (
                        <div className="field" style={{ minWidth: '180px' }}>
                            <label>Filter by Mentor</label>
                            <select
                                className="input"
                                value={mentorId}
                                onChange={(e) => {
                                    setMentorId(e.target.value);
                                    setUserId('all');
                                }}
                            >
                                <option value="all">All Mentors</option>
                                <option value="unassigned">Unassigned Only</option>
                                {(report?.mentors || []).map((m) => (
                                    <option key={m._id} value={m._id}>{m.name}</option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div className="field" style={{ minWidth: '170px' }}>
                        <label>User</label>
                        <select className="input" value={userId} onChange={(e) => setUserId(e.target.value)}>
                            <option value="all">All Users</option>
                            {(report?.users || []).map((u) => (
                                <option key={u._id} value={u._id}>{u.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="field" style={{ minWidth: '150px' }}>
                        <label>Entry Status</label>
                        <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
                            <option value="all">All Statuses</option>
                            <option value="logged">Logged</option>
                            <option value="reviewed">Reviewed</option>
                            <option value="needs_attention">Needs Attention</option>
                        </select>
                    </div>

                    <button type="button" className="btn btn-accent btn-sm" onClick={fetchReport} style={{ height: '38px' }}>
                        <RefreshCw size={14} /> Refresh
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="card-static empty-state">Loading report data...</div>
            ) : !report ? (
                <div className="card-static empty-state">Could not load report.</div>
            ) : (
                <>
                    {/* KPI Cards */}
                    <div className="stats-grid" style={{ marginBottom: '22px' }}>
                        {[
                            { label: 'Users', value: report.overview.totalUsers, sub: `${report.overview.activeUsers} active`, Icon: Users, bg: '#e0f2fe' },
                            { label: 'Total Logs', value: report.overview.totalEntries, Icon: ClipboardList, bg: '#fef3c7' },
                            { label: 'Avg Score', value: `${report.overview.overallAvgScore}%`, Icon: BarChart2, bg: '#e0e7ff' },
                            { label: 'Reviewed', value: report.overview.reviewedCount, Icon: CheckCircle, bg: '#dcfce7' },
                            { label: 'Needs Attention', value: report.overview.needsAttentionCount, Icon: AlertTriangle, bg: '#fee2e2' }
                        ].map(({ label, value, sub, Icon, bg }) => (
                            <div key={label} className="card-static stat-card">
                                <div className="stat-card__icon" style={{ background: bg }}>
                                    <Icon size={20} />
                                </div>
                                <p className="stat-card__value">{value}</p>
                                <p className="stat-card__label">{label}</p>
                                {sub && <p style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>{sub}</p>}
                            </div>
                        ))}
                    </div>

                    {/* Trend Chart */}
                    <div className="card-static" style={{ marginBottom: '22px' }}>
                        <h3 style={{ marginBottom: '16px', fontSize: '16px' }}>Average Daily Score Trend</h3>
                        <ScoreTrendChart data={report.dailyTrend} label="Avg Score" />
                    </div>

                    {/* View Toggle */}
                    <div className="tabs-bar no-print" style={{ marginBottom: '14px' }}>
                        <button
                            className={`tab-btn ${viewMode === 'users' ? 'tab-btn--active' : ''}`}
                            onClick={() => setViewMode('users')}
                        >
                            <Users size={15} /> User Summary ({report.users.length})
                        </button>
                        <button
                            className={`tab-btn ${viewMode === 'entries' ? 'tab-btn--active' : ''}`}
                            onClick={() => setViewMode('entries')}
                        >
                            <ClipboardList size={15} /> Entry Log ({report.entries.length})
                        </button>
                    </div>

                    {/* User Summary Table */}
                    {viewMode === 'users' && (
                        <div className="card-static">
                            <h3 style={{ marginBottom: '14px', fontSize: '16px' }}>User Performance Summary</h3>
                            {report.users.length === 0 ? (
                                <div className="empty-state">No users match the selected filter.</div>
                            ) : (
                                <div className="responsive-table-wrap">
                                    <table>
                                        <thead>
                                            <tr style={{ borderBottom: '2px solid #e2e8f0' }}>
                                                <th>User</th>
                                                {role === 'admin' && <th>Mentor</th>}
                                                <th>Habits</th>
                                                <th>Entries</th>
                                                <th>Avg Score</th>
                                                <th>Best</th>
                                                <th>Streak</th>
                                                <th>Reviewed</th>
                                                <th>Last Log</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {report.users.map((u) => (
                                                <tr key={u._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                                    <td>
                                                        <div style={{ fontWeight: 700, color: 'var(--primary)' }}>{u.name}</div>
                                                        <div style={{ fontSize: '12px', color: '#64748b' }}>{u.email}</div>
                                                    </td>
                                                    {role === 'admin' && (
                                                        <td>
                                                            {u.mentor ? (
                                                                <span className="badge badge--mentor">{u.mentor.name}</span>
                                                            ) : (
                                                                <span style={{ fontSize: '12px', color: '#94a3b8' }}>Unassigned</span>
                                                            )}
                                                        </td>
                                                    )}
                                                    <td>{u.activeHabits}</td>
                                                    <td>{u.totalEntries}</td>
                                                    <td><strong>{u.avgScore}%</strong></td>
                                                    <td>{u.bestScore}%</td>
                                                    <td>{u.currentStreak}d <span style={{ fontSize: '11px', color: '#94a3b8' }}>(max {u.longestStreak}d)</span></td>
                                                    <td>{u.reviewedCount}</td>
                                                    <td style={{ fontSize: '12px', color: '#64748b' }}>{u.lastLoggedDate || '—'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Detailed Entries Table */}
                    {viewMode === 'entries' && (
                        <div className="card-static">
                            <h3 style={{ marginBottom: '14px', fontSize: '16px' }}>Daily Entries Report</h3>
                            {report.entries.length === 0 ? (
                                <div className="empty-state">No entries found for the selected filters.</div>
                            ) : (
                                <div className="responsive-table-wrap">
                                    <table>
                                        <thead>
                                            <tr style={{ borderBottom: '2px solid #e2e8f0' }}>
                                                <th>Date</th>
                                                <th>User</th>
                                                {role === 'admin' && <th>Mentor</th>}
                                                <th>Habits Met</th>
                                                <th>Auto</th>
                                                <th>Final</th>
                                                <th>Mood</th>
                                                <th>Status</th>
                                                <th>Reviewer</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {report.entries.map((e) => (
                                                <tr key={e._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                                    <td style={{ fontWeight: 600 }}>{e.date}</td>
                                                    <td>{e.userName}</td>
                                                    {role === 'admin' && <td style={{ fontSize: '12px', color: '#64748b' }}>{e.mentorName}</td>}
                                                    <td>{e.completedCount}/{e.scorableCount}</td>
                                                    <td>{e.autoScore}%</td>
                                                    <td>
                                                        <strong>{e.finalScore}%</strong>
                                                        {e.isOverridden && (
                                                            <span style={{ fontSize: '10px', color: '#92400e', marginLeft: '4px' }}>(adj)</span>
                                                        )}
                                                    </td>
                                                    <td>{e.mood ? `${e.mood}/5` : '—'}</td>
                                                    <td><span className={`badge badge--${e.status}`}>{e.status.replace('_', ' ')}</span></td>
                                                    <td style={{ fontSize: '12px', color: '#64748b' }}>{e.reviewedBy || '—'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default ReportsPanel;
