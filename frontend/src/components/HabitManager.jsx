import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Plus, Trash2, RotateCcw, Sparkles, Edit3, Target, Calendar } from 'lucide-react';
import { API_URL, useAuth } from '../context/AuthContext';

const emptyHabit = {
    title: '',
    category: 'General',
    type: 'boolean',
    target: true,
    unit: '',
    comparison: 'eq',
    points: 10
};

const typeDefaults = (type) => {
    switch (type) {
        case 'boolean': return { target: true, unit: '', comparison: 'eq', points: 10 };
        case 'number':  return { target: 30, unit: 'mins', comparison: 'gte', points: 15 };
        case 'time':    return { target: '06:30', unit: '', comparison: 'lte', points: 15 };
        case 'rating':  return { target: 4, unit: '/5', comparison: 'gte', points: 10 };
        case 'text':    return { target: '', unit: '', comparison: 'info', points: 0 };
        default:        return { target: true, unit: '', comparison: 'eq', points: 10 };
    }
};

const HabitManager = ({ onChanged }) => {
    const { user, refreshUser } = useAuth();
    const [habits, setHabits] = useState([]);
    const [templates, setTemplates] = useState([]);
    const [showArchived, setShowArchived] = useState(false);
    const [form, setForm] = useState(emptyHabit);
    const [editingId, setEditingId] = useState(null);
    const [programForm, setProgramForm] = useState({
        mode: user?.program?.mode || 'continuous',
        title: user?.program?.title || 'Daily Tracker',
        startDate: user?.program?.startDate || new Date().toISOString().split('T')[0],
        durationDays: user?.program?.durationDays || 28
    });
    const [message, setMessage] = useState(null);

    const flash = (text, type = 'success') => {
        setMessage({ text, type });
        setTimeout(() => setMessage(null), 3500);
    };

    const loadData = useCallback(async () => {
        const [hRes, tRes] = await Promise.all([
            axios.get(`${API_URL}/habits?includeArchived=true`),
            axios.get(`${API_URL}/templates`)
        ]);
        setHabits(hRes.data);
        setTemplates(tRes.data);
    }, []);

    useEffect(() => {
        loadData().catch(() => {});
    }, [loadData]);

    useEffect(() => {
        if (user?.program) {
            setProgramForm({
                mode: user.program.mode || 'continuous',
                title: user.program.title || 'Daily Tracker',
                startDate: user.program.startDate || new Date().toISOString().split('T')[0],
                durationDays: user.program.durationDays || 28
            });
        }
    }, [user]);

    const handleTypeChange = (type) => {
        const d = typeDefaults(type);
        setForm((prev) => ({ ...prev, type, ...d }));
    };

    const handleSaveHabit = async (e) => {
        e.preventDefault();
        try {
            const payload = {
                ...form,
                target: form.type === 'number' || form.type === 'rating'
                    ? (form.target === '' ? null : Number(form.target))
                    : form.target,
                points: form.comparison === 'info' ? 0 : Number(form.points || 0)
            };

            if (editingId) {
                await axios.put(`${API_URL}/habits/${editingId}`, payload);
                flash('Habit updated!');
            } else {
                await axios.post(`${API_URL}/habits`, payload);
                flash('Habit added!');
            }
            setForm(emptyHabit);
            setEditingId(null);
            await loadData();
            onChanged?.();
        } catch (err) {
            flash(err.response?.data?.message || 'Error saving habit', 'error');
        }
    };

    const startEdit = (h) => {
        setEditingId(h._id);
        setForm({
            title: h.title,
            category: h.category || 'General',
            type: h.type,
            target: h.target ?? '',
            unit: h.unit || '',
            comparison: h.comparison || 'gte',
            points: h.points ?? 10
        });
    };

    const archiveHabit = async (id) => {
        try {
            await axios.delete(`${API_URL}/habits/${id}`);
            flash('Habit archived (past history preserved).');
            await loadData();
            onChanged?.();
        } catch {
            flash('Failed to archive habit', 'error');
        }
    };

    const restoreHabit = async (id) => {
        try {
            await axios.put(`${API_URL}/habits/${id}`, { is_active: true });
            flash('Habit restored!');
            await loadData();
            onChanged?.();
        } catch {
            flash('Failed to restore habit', 'error');
        }
    };

    const applyTemplate = async (template, mode) => {
        if (mode === 'replace' && !window.confirm(`Replace your current active habits with "${template.name}"? (Past daily entries will remain intact.)`)) {
            return;
        }
        try {
            await axios.post(`${API_URL}/templates/${template._id}/apply`, { mode, startChallenge: true });
            await refreshUser();
            await loadData();
            onChanged?.();
            flash(`Applied "${template.name}" template (${mode === 'replace' ? 'replaced active habits' : 'added to your goals'}).`);
        } catch (err) {
            flash(err.response?.data?.message || 'Failed to apply template', 'error');
        }
    };

    const saveProgram = async (e) => {
        e.preventDefault();
        try {
            await axios.put(`${API_URL}/auth/me/program`, programForm);
            await refreshUser();
            flash('Tracking program updated!');
        } catch {
            flash('Failed to update program', 'error');
        }
    };

    const activeHabits = habits.filter((h) => h.is_active);
    const archivedHabits = habits.filter((h) => !h.is_active);
    const displayedHabits = showArchived ? archivedHabits : activeHabits;

    const formatTarget = (h) => {
        if (h.comparison === 'info' || h.type === 'text') return 'Note / reflection';
        if (h.type === 'boolean') return 'Done / Not done';
        const op = h.comparison === 'lte' ? '≤' : h.comparison === 'eq' ? '=' : '≥';
        return `${op} ${h.target ?? '—'}${h.unit ? ` ${h.unit}` : ''}`;
    };

    return (
        <div className="fade-in">
            {message && (
                <div className={`toast-banner toast-banner--${message.type}`}>{message.text}</div>
            )}

            {/* Program Mode Settings */}
            <div className="card-static" style={{ marginBottom: '24px' }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                    <Calendar size={18} /> Tracking Mode
                </h3>
                <form onSubmit={saveProgram} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', alignItems: 'end' }}>
                    <div>
                        <label>Mode</label>
                        <select className="input" style={{ marginBottom: 0 }} value={programForm.mode} onChange={(e) => setProgramForm({ ...programForm, mode: e.target.value })}>
                            <option value="continuous">Continuous (No End Date)</option>
                            <option value="challenge">Timed Challenge</option>
                        </select>
                    </div>
                    <div>
                        <label>Title</label>
                        <input className="input" style={{ marginBottom: 0 }} value={programForm.title} onChange={(e) => setProgramForm({ ...programForm, title: e.target.value })} placeholder="e.g. 30-Day Fitness" />
                    </div>
                    <div>
                        <label>Start Date</label>
                        <input type="date" className="input" style={{ marginBottom: 0 }} value={programForm.startDate} onChange={(e) => setProgramForm({ ...programForm, startDate: e.target.value })} />
                    </div>
                    {programForm.mode === 'challenge' && (
                        <div>
                            <label>Duration (Days)</label>
                            <input type="number" min="1" max="365" className="input" style={{ marginBottom: 0 }} value={programForm.durationDays} onChange={(e) => setProgramForm({ ...programForm, durationDays: parseInt(e.target.value, 10) || 28 })} />
                        </div>
                    )}
                    <button type="submit" className="btn btn-primary" style={{ height: '42px' }}>Save Mode</button>
                </form>
            </div>

            {/* Starter Templates */}
            <div className="card-static" style={{ marginBottom: '24px' }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                    <Sparkles size={18} color="#FAB95B" /> Starter Templates
                </h3>
                <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '16px' }}>
                    Quickly load a proven set of habits and customize them however you like.
                </p>

                <div className="template-grid">
                    {templates.map((tpl) => (
                        <div key={tpl._id} style={{ border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                                <div>
                                    <h4 style={{ margin: 0 }}>{tpl.name}</h4>
                                    <span style={{ fontSize: '11px', color: '#64748b' }}>
                                        {tpl.category} &bull; {tpl.habits.length} habits &bull; {tpl.durationDays ? `${tpl.durationDays}-day challenge` : 'Continuous'}
                                    </span>
                                </div>
                            </div>
                            <p style={{ fontSize: '13px', color: '#475569', flex: 1 }}>{tpl.description}</p>
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                <button className="btn btn-primary btn-sm" onClick={() => applyTemplate(tpl, 'append')}>
                                    + Add Habits
                                </button>
                                <button className="btn btn-outline btn-sm" onClick={() => applyTemplate(tpl, 'replace')}>
                                    Replace All
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Create / Edit Habit Form */}
            <div className="card-static" style={{ marginBottom: '24px' }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                    <Plus size={18} /> {editingId ? 'Edit Habit / Goal' : 'Add Custom Habit / Goal'}
                </h3>

                <form onSubmit={handleSaveHabit}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                        <div>
                            <label>Habit Title *</label>
                            <input
                                className="input"
                                required
                                placeholder="e.g. Read 20 pages"
                                value={form.title}
                                onChange={(e) => setForm({ ...form, title: e.target.value })}
                            />
                        </div>
                        <div>
                            <label>Category</label>
                            <input
                                className="input"
                                placeholder="Health, Study, Focus..."
                                value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value })}
                            />
                        </div>
                        <div>
                            <label>Input Type</label>
                            <select className="input" value={form.type} onChange={(e) => handleTypeChange(e.target.value)}>
                                <option value="boolean">Checkbox (Done / Not Done)</option>
                                <option value="number">Number (Qty / Duration)</option>
                                <option value="time">Time (HH:MM)</option>
                                <option value="rating">Rating (1–5)</option>
                                <option value="text">Text / Reflection</option>
                            </select>
                        </div>

                        {form.type !== 'boolean' && form.type !== 'text' && (
                            <>
                                <div>
                                    <label>Goal Rule</label>
                                    <select className="input" value={form.comparison} onChange={(e) => setForm({ ...form, comparison: e.target.value })}>
                                        <option value="gte">At least (≥)</option>
                                        <option value="lte">At most (≤)</option>
                                        <option value="eq">Exact (=)</option>
                                        <option value="info">Track only (unscored)</option>
                                    </select>
                                </div>
                                <div>
                                    <label>Target</label>
                                    <input
                                        type={form.type === 'time' ? 'time' : 'number'}
                                        step={form.type === 'number' ? 'any' : '1'}
                                        min={form.type === 'rating' ? 1 : undefined}
                                        max={form.type === 'rating' ? 5 : undefined}
                                        className="input"
                                        value={form.target}
                                        onChange={(e) => setForm({ ...form, target: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label>Unit</label>
                                    <input
                                        className="input"
                                        placeholder="mins, L, pages..."
                                        value={form.unit}
                                        onChange={(e) => setForm({ ...form, unit: e.target.value })}
                                    />
                                </div>
                            </>
                        )}

                        {form.comparison !== 'info' && (
                            <div>
                                <label>Weight / Points</label>
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    className="input"
                                    value={form.points}
                                    onChange={(e) => setForm({ ...form, points: parseInt(e.target.value, 10) || 0 })}
                                />
                            </div>
                        )}
                    </div>

                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        <button type="submit" className="btn btn-primary">
                            {editingId ? 'Save Changes' : 'Add Habit'}
                        </button>
                        {editingId && (
                            <button type="button" className="btn btn-outline" onClick={() => { setEditingId(null); setForm(emptyHabit); }}>
                                Cancel
                            </button>
                        )}
                    </div>
                </form>
            </div>

            {/* Active / Archived Habits List */}
            <div className="card-static">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                        <Target size={18} /> {showArchived ? `Archived Habits (${archivedHabits.length})` : `Active Habits (${activeHabits.length})`}
                    </h3>
                    <button className="btn btn-outline btn-sm" onClick={() => setShowArchived((s) => !s)}>
                        {showArchived ? 'Show Active' : `Show Archived (${archivedHabits.length})`}
                    </button>
                </div>

                {displayedHabits.length === 0 ? (
                    <div className="empty-state">
                        {showArchived
                            ? 'No archived habits.'
                            : 'No habits yet! Pick a starter template above or create your first custom habit.'}
                    </div>
                ) : (
                    displayedHabits.map((h) => (
                        <div key={h._id} className="habit-row">
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <strong style={{ color: 'var(--primary)' }}>{h.title}</strong>
                                    <span className={`badge badge--${h.source}`}>{h.source}</span>
                                    <span style={{ fontSize: '12px', color: '#64748b' }}>{h.category}</span>
                                </div>
                                <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>
                                    Type: <strong>{h.type}</strong> &bull; Target: <strong>{formatTarget(h)}</strong> &bull; Points: <strong>{h.points}</strong>
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: '8px' }}>
                                {!showArchived ? (
                                    <>
                                        <button className="btn btn-outline btn-sm" onClick={() => startEdit(h)}>
                                            <Edit3 size={13} /> Edit
                                        </button>
                                        <button className="btn btn-danger btn-sm" onClick={() => archiveHabit(h._id)}>
                                            <Trash2 size={13} /> Archive
                                        </button>
                                    </>
                                ) : (
                                    <button className="btn btn-accent btn-sm" onClick={() => restoreHabit(h._id)}>
                                        <RotateCcw size={13} /> Restore
                                    </button>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default HabitManager;
