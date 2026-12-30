import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { CalendarDays, CheckCircle2, MessageSquare, Send, Sparkles } from 'lucide-react';
import { API_URL } from '../context/AuthContext';

const moodLabels = { 1: '1 - Rough', 2: '2 - Low', 3: '3 - Okay', 4: '4 - Good', 5: '5 - Great' };

const DailyHabitForm = ({ onSuccess, onOpenGoals }) => {
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [habits, setHabits] = useState([]);
    const [values, setValues] = useState({});
    const [note, setNote] = useState('');
    const [mood, setMood] = useState('');
    const [existingEntry, setExistingEntry] = useState(null);
    const [comments, setComments] = useState([]);
    const [replyText, setReplyText] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [banner, setBanner] = useState(null);

    const flash = (text, type = 'success') => {
        setBanner({ text, type });
        setTimeout(() => setBanner(null), 4000);
    };

    const loadDay = useCallback(async (selectedDate) => {
        setLoading(true);
        try {
            const [hRes, eRes] = await Promise.all([
                axios.get(`${API_URL}/habits`),
                axios.get(`${API_URL}/entries/date/${selectedDate}`)
            ]);
            const activeHabits = hRes.data;
            setHabits(activeHabits);

            const entry = eRes.data;
            setExistingEntry(entry);
            setComments(entry?.comments || []);
            setNote(entry?.note || '');
            setMood(entry?.mood ? String(entry.mood) : '');

            const initialValues = {};
            activeHabits.forEach((h) => {
                initialValues[h._id] = h.type === 'boolean' ? false : '';
            });

            if (entry?.responses) {
                entry.responses.forEach((r) => {
                    initialValues[r.habit_id] = r.value ?? (r.type === 'boolean' ? false : '');
                });
            }
            setValues(initialValues);
        } catch (err) {
            console.error('Error loading day:', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadDay(date);
    }, [date, loadDay]);

    const handleValueChange = (habitId, val) => {
        setValues((prev) => ({ ...prev, [habitId]: val }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const res = await axios.post(`${API_URL}/entries`, {
                date,
                values,
                note,
                mood: mood ? Number(mood) : null
            });
            setExistingEntry((prev) => ({ ...res.data, comments: prev?.comments || [] }));
            flash(`Saved! Auto-calculated score: ${res.data.autoScore}% (${res.data.completedCount}/${res.data.scorableCount} goals met).`);
            onSuccess?.(res.data);
        } catch (err) {
            flash(err.response?.data?.message || 'Error saving entry', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleReply = async () => {
        if (!replyText.trim() || !existingEntry?._id) return;
        try {
            const res = await axios.post(`${API_URL}/entries/comment`, {
                entry_id: existingEntry._id,
                message: replyText.trim()
            });
            setComments((prev) => [...prev, res.data]);
            setReplyText('');
        } catch {
            flash('Could not send message', 'error');
        }
    };

    // Group active habits by category
    const grouped = habits.reduce((acc, h) => {
        const cat = h.category || 'General';
        if (!acc[cat]) acc[cat] = [];
        acc[cat].push(h);
        return acc;
    }, {});

    const formatTarget = (h) => {
        if (h.comparison === 'info' || h.type === 'text') return 'Optional note';
        if (h.type === 'boolean') return 'Done / Not done';
        const op = h.comparison === 'lte' ? '≤' : h.comparison === 'eq' ? '=' : '≥';
        return `Target: ${op} ${h.target ?? '—'}${h.unit ? ` ${h.unit}` : ''}`;
    };

    return (
        <div className="fade-in" style={{ maxWidth: '1000px', margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                    <h2 style={{ margin: 0 }}>Daily Check-In</h2>
                    <p style={{ fontSize: '13px', color: '#64748b' }}>
                        Log your day — your score is auto-calculated instantly. You can edit entries anytime.
                    </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <CalendarDays size={18} color="#1A3263" />
                    <input
                        type="date"
                        className="input"
                        style={{ marginBottom: 0, width: '170px' }}
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                    />
                </div>
            </div>

            {banner && (
                <div className={`toast-banner toast-banner--${banner.type}`}>{banner.text}</div>
            )}

            {existingEntry && (
                <div className="card-static" style={{ marginBottom: '20px', borderLeft: '5px solid var(--accent)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                        <span className={`badge badge--${existingEntry.status}`}>{existingEntry.status.replace('_', ' ')}</span>
                        <p style={{ fontSize: '13px', color: '#475569', marginTop: '6px' }}>
                            Goals met: <strong>{existingEntry.completedCount}/{existingEntry.scorableCount}</strong>
                            {existingEntry.reviewed_by && (
                                <> &bull; Reviewed by <strong>{existingEntry.reviewed_by.name}</strong></>
                            )}
                        </p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '28px', fontWeight: 900, color: 'var(--primary)', lineHeight: 1 }}>
                            {existingEntry.finalScore ?? existingEntry.autoScore ?? 0}%
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                            {existingEntry.isOverridden ? `Mentor adjusted (Auto: ${existingEntry.autoScore}%)` : 'Auto Score'}
                        </div>
                    </div>
                </div>
            )}

            {loading ? (
                <div className="card-static empty-state">Loading your habits...</div>
            ) : habits.length === 0 ? (
                <div className="card-static empty-state">
                    <Sparkles size={40} color="#FAB95B" style={{ marginBottom: '10px' }} />
                    <h3>No active habits yet!</h3>
                    <p style={{ margin: '8px 0 18px', fontSize: '14px' }}>
                        Pick a starter template (Fitness, Study, Wellness, Productivity) or create your own custom goals to start logging.
                    </p>
                    <button className="btn btn-accent" onClick={onOpenGoals}>
                        Set Up Goals &amp; Templates
                    </button>
                </div>
            ) : (
                <form onSubmit={handleSubmit}>
                    <div className="form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
                        {Object.entries(grouped).map(([category, items]) => (
                            <div key={category} className="card-static">
                                <h3 style={{ marginBottom: '16px', fontSize: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '8px' }}>
                                    {category}
                                </h3>
                                {items.map((h) => {
                                    const val = values[h._id];
                                    return (
                                        <div key={h._id} style={{ marginBottom: '16px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                                                <label style={{ margin: 0, color: 'var(--primary)', fontSize: '13px', fontWeight: 700 }}>
                                                    {h.title}
                                                    {h.source === 'mentor' && (
                                                        <span className="badge badge--mentor" style={{ marginLeft: '6px', fontSize: '9px' }}>Mentor</span>
                                                    )}
                                                </label>
                                                <span style={{ fontSize: '11px', background: 'rgba(250,185,91,0.2)', color: '#92400e', padding: '2px 8px', borderRadius: '999px', fontWeight: 600 }}>
                                                    {formatTarget(h)}
                                                </span>
                                            </div>

                                            {h.type === 'boolean' && (
                                                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '8px 12px', borderRadius: '10px', border: '1.5px solid #e2e8f0', background: val ? '#dcfce7' : '#fff', width: '100%' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean(val)}
                                                        onChange={(e) => handleValueChange(h._id, e.target.checked)}
                                                        style={{ width: '18px', height: '18px' }}
                                                    />
                                                    <span style={{ color: val ? '#166534' : '#475569', fontWeight: 600 }}>
                                                        {val ? 'Completed' : 'Mark as done'}
                                                    </span>
                                                </label>
                                            )}

                                            {h.type === 'number' && (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    <input
                                                        type="number"
                                                        step="any"
                                                        className="input"
                                                        style={{ marginBottom: 0 }}
                                                        placeholder={`Enter value${h.unit ? ` (${h.unit})` : ''}`}
                                                        value={val ?? ''}
                                                        onChange={(e) => handleValueChange(h._id, e.target.value)}
                                                    />
                                                    {h.unit && <span style={{ fontSize: '13px', color: '#64748b', whiteSpace: 'nowrap' }}>{h.unit}</span>}
                                                </div>
                                            )}

                                            {h.type === 'time' && (
                                                <input
                                                    type="time"
                                                    className="input"
                                                    style={{ marginBottom: 0 }}
                                                    value={val || ''}
                                                    onChange={(e) => handleValueChange(h._id, e.target.value)}
                                                />
                                            )}

                                            {h.type === 'rating' && (
                                                <div style={{ display: 'flex', gap: '8px' }}>
                                                    {[1, 2, 3, 4, 5].map((n) => (
                                                        <button
                                                            key={n}
                                                            type="button"
                                                            onClick={() => handleValueChange(h._id, n)}
                                                            style={{
                                                                flex: 1,
                                                                padding: '8px 0',
                                                                borderRadius: '10px',
                                                                border: Number(val) === n ? '2px solid var(--primary)' : '1px solid #cbd5e1',
                                                                background: Number(val) === n ? 'var(--primary)' : '#fff',
                                                                color: Number(val) === n ? '#fff' : '#334155',
                                                                fontWeight: 700,
                                                                cursor: 'pointer'
                                                            }}
                                                        >
                                                            {n}
                                                        </button>
                                                    ))}
                                                </div>
                                            )}

                                            {h.type === 'text' && (
                                                <textarea
                                                    className="input"
                                                    rows="2"
                                                    style={{ marginBottom: 0 }}
                                                    placeholder="Write your update..."
                                                    value={val || ''}
                                                    onChange={(e) => handleValueChange(h._id, e.target.value)}
                                                />
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        ))}
                    </div>

                    {/* Daily Mood & Note */}
                    <div className="card-static" style={{ marginTop: '20px' }}>
                        <h3 style={{ marginBottom: '12px', fontSize: '16px' }}>Daily Reflection (Optional)</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
                            <div>
                                <label>Mood</label>
                                <select className="input" value={mood} onChange={(e) => setMood(e.target.value)}>
                                    <option value="">Select mood</option>
                                    {[1, 2, 3, 4, 5].map((n) => (
                                        <option key={n} value={n}>{moodLabels[n]}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label>Daily Note</label>
                                <textarea
                                    className="input"
                                    rows="2"
                                    placeholder="Wins, blockers, or thoughts for today..."
                                    value={note}
                                    onChange={(e) => setNote(e.target.value)}
                                />
                            </div>
                        </div>

                        <button type="submit" disabled={saving} className="btn btn-primary" style={{ width: '100%', padding: '14px' }}>
                            <CheckCircle2 size={18} /> {saving ? 'Saving...' : existingEntry ? 'Update Daily Entry' : 'Submit Daily Entry'}
                        </button>
                    </div>
                </form>
            )}

            {/* Mentor Comments Thread */}
            {existingEntry && (
                <div className="card-static" style={{ marginTop: '20px' }}>
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', fontSize: '16px' }}>
                        <MessageSquare size={18} /> Feedback &amp; Comments ({comments.length})
                    </h3>
                    {comments.length === 0 ? (
                        <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '12px' }}>No comments yet.</p>
                    ) : (
                        <div style={{ marginBottom: '14px' }}>
                            {comments.map((c) => (
                                <div key={c._id} style={{ padding: '10px 14px', borderRadius: '10px', background: '#f8fafc', borderLeft: `4px solid ${c.role === 'mentor' ? '#6b4a2e' : c.role === 'admin' ? '#3d2e6b' : '#1A3263'}`, marginBottom: '8px' }}>
                                    <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--primary)' }}>
                                        {c.user_id?.name || 'User'} <span className={`badge badge--${c.role}`} style={{ marginLeft: '6px' }}>{c.role}</span>
                                    </div>
                                    <p style={{ fontSize: '14px', marginTop: '4px', color: '#334155' }}>{c.message}</p>
                                </div>
                            ))}
                        </div>
                    )}
                    <div style={{ display: 'flex', gap: '8px' }}>
                        <input
                            className="input"
                            style={{ marginBottom: 0 }}
                            placeholder="Write a note or reply to your mentor..."
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleReply(); } }}
                        />
                        <button type="button" className="btn btn-accent" onClick={handleReply}>
                            <Send size={15} /> Send
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DailyHabitForm;
