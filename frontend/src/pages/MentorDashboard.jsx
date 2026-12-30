import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import {
    LogOut, Users, BarChart2, CalendarDays, Target, Menu, X,
    MessageSquare, Flame, Award, CheckCircle, AlertTriangle, Plus,
    Trash2, Layers, Edit3, Copy, Sliders, Send
} from 'lucide-react';
import { useAuth, API_URL } from '../context/AuthContext';
import ReportsPanel from '../components/ReportsPanel';
import ScoreTrendChart from '../components/ScoreTrendChart';

const emptyMentorHabit = {
    title: '',
    category: 'Mentor Goal',
    type: 'boolean',
    target: true,
    unit: '',
    comparison: 'eq',
    points: 15
};

const emptyTemplateHabit = () => ({
    title: '',
    category: 'General',
    type: 'boolean',
    target: true,
    unit: '',
    comparison: 'eq',
    points: 15
});

const emptyTemplate = {
    name: '',
    description: '',
    category: 'General',
    durationDays: '',
    habits: [emptyTemplateHabit()]
};

const applyTypeDefaults = (habit, newType) => ({
    ...habit,
    type: newType,
    target: newType === 'boolean' ? true : newType === 'time' ? '06:30' : newType === 'number' ? 30 : newType === 'rating' ? 4 : '',
    comparison: newType === 'text' ? 'info' : newType === 'boolean' ? 'eq' : newType === 'time' ? 'lte' : 'gte',
    points: newType === 'text' ? 0 : (habit.points || 15)
});

const formatTargetSummary = (h) => {
    if (h.comparison === 'info' || h.type === 'text') return 'Note';
    if (h.type === 'boolean') return 'Done';
    const op = h.comparison === 'lte' ? '≤' : h.comparison === 'eq' ? '=' : '≥';
    return `${op} ${h.target ?? '—'}${h.unit ? ` ${h.unit}` : ''}`;
};

const MentorDashboard = () => {
    const { user, logout } = useAuth();
    const [tab, setTab] = useState('mentees'); // 'mentees' | 'templates' | 'qa' | 'reports'
    const [mentees, setMentees] = useState([]);
    const [templates, setTemplates] = useState([]); // mentor's own + global starter templates
    const [questions, setQuestions] = useState([]);
    const [qFilter, setQFilter] = useState('all');
    const [answeringId, setAnsweringId] = useState(null);
    const [answerDraft, setAnswerDraft] = useState('');
    const [selectedUser, setSelectedUser] = useState(null);
    const [detailTab, setDetailTab] = useState('entries'); // 'entries' | 'habits'
    const [menteeData, setMenteeData] = useState({ entries: [], stats: {} });
    const [menteeHabits, setMenteeHabits] = useState([]);
    const [reviewingId, setReviewingId] = useState(null);
    const [reviewForm, setReviewForm] = useState({ overrideScore: '', status: 'reviewed', feedback: '', resetOverride: false });
    const [habitForm, setHabitForm] = useState(emptyMentorHabit);

    // Mentor template CRUD state
    const [templateForm, setTemplateForm] = useState(emptyTemplate);
    const [editingTemplateId, setEditingTemplateId] = useState(null);

    // Customize-for-mentee modal state
    const [assignModal, setAssignModal] = useState(null);

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [banner, setBanner] = useState(null);

    const flash = (text, type = 'success') => {
        setBanner({ text, type });
        setTimeout(() => setBanner(null), 4000);
    };

    const loadMentees = useCallback(async () => {
        try {
            const res = await axios.get(`${API_URL}/users`);
            setMentees(res.data);
        } catch (err) {
            console.error(err);
        }
    }, []);

    const loadTemplates = useCallback(async () => {
        try {
            const res = await axios.get(`${API_URL}/templates`);
            setTemplates(res.data);
        } catch (err) {
            console.error(err);
        }
    }, []);

    const loadQuestions = useCallback(async () => {
        try {
            const res = await axios.get(`${API_URL}/questions/mentor`);
            setQuestions(res.data);
        } catch (err) {
            console.error(err);
        }
    }, []);

    useEffect(() => {
        loadMentees();
        loadTemplates();
        loadQuestions();
    }, [loadMentees, loadTemplates, loadQuestions]);

    const openQuestionsCount = questions.filter((q) => q.status === 'open').length;

    const handleSubmitAnswer = async (questionId) => {
        if (!answerDraft.trim()) return;
        try {
            await axios.put(`${API_URL}/questions/${questionId}/answer`, { answer: answerDraft.trim() });
            setAnsweringId(null);
            setAnswerDraft('');
            await loadQuestions();
            flash('Answer sent to mentee!');
        } catch (err) {
            flash(err.response?.data?.message || 'Error saving answer', 'error');
        }
    };

    const myTemplates = templates.filter((t) => t.scope === 'mentor');
    const starterTemplates = templates.filter((t) => t.scope !== 'mentor');

    const loadMenteeDetails = useCallback(async (u) => {
        const [eRes, hRes] = await Promise.all([
            axios.get(`${API_URL}/entries/user/${u._id}`),
            axios.get(`${API_URL}/habits/user/${u._id}`)
        ]);
        setMenteeData(eRes.data);
        setMenteeHabits(hRes.data);
    }, []);

    const selectMentee = async (u) => {
        setTab('mentees');
        setSelectedUser(u);
        setDetailTab('entries');
        setReviewingId(null);
        setSidebarOpen(false);
        await loadMenteeDetails(u);
    };

    const openReview = (entry) => {
        setReviewingId(entry._id);
        setReviewForm({
            overrideScore: entry.isOverridden ? String(entry.finalScore) : '',
            status: entry.status === 'needs_attention' ? 'needs_attention' : 'reviewed',
            feedback: '',
            resetOverride: false
        });
    };

    const submitReview = async (entryId) => {
        try {
            await axios.put(`${API_URL}/entries/review/${entryId}`, {
                overrideScore: reviewForm.overrideScore === '' ? undefined : Number(reviewForm.overrideScore),
                resetOverride: reviewForm.resetOverride,
                status: reviewForm.status,
                feedback: reviewForm.feedback
            });
            setReviewingId(null);
            await loadMenteeDetails(selectedUser);
            flash('Review saved!');
        } catch (err) {
            flash(err.response?.data?.message || 'Error saving review', 'error');
        }
    };

    const handleAssignHabit = async (e) => {
        e.preventDefault();
        try {
            await axios.post(`${API_URL}/habits`, {
                ...habitForm,
                user_id: selectedUser._id,
                target: habitForm.type === 'number' || habitForm.type === 'rating'
                    ? (habitForm.target === '' ? null : Number(habitForm.target))
                    : habitForm.target,
                points: habitForm.comparison === 'info' ? 0 : Number(habitForm.points || 0)
            });
            setHabitForm(emptyMentorHabit);
            await loadMenteeDetails(selectedUser);
            flash('Habit assigned to mentee!');
        } catch (err) {
            flash(err.response?.data?.message || 'Failed to add habit', 'error');
        }
    };

    const archiveHabit = async (habitId) => {
        try {
            await axios.delete(`${API_URL}/habits/${habitId}`);
            await loadMenteeDetails(selectedUser);
            flash('Habit archived.');
        } catch {
            flash('Could not archive habit', 'error');
        }
    };

    // ── Mentor Template CRUD ─────────────────────────────
    const updateTemplateHabit = (idx, field, val) => {
        setTemplateForm((prev) => {
            const habits = [...prev.habits];
            habits[idx] = field === 'type'
                ? applyTypeDefaults(habits[idx], val)
                : { ...habits[idx], [field]: val };
            return { ...prev, habits };
        });
    };

    const handleSaveTemplate = async (e) => {
        e.preventDefault();
        try {
            const payload = {
                ...templateForm,
                durationDays: templateForm.durationDays ? Number(templateForm.durationDays) : null,
                habits: templateForm.habits.map((h) => ({
                    ...h,
                    target: h.type === 'number' || h.type === 'rating'
                        ? (h.target === '' ? null : Number(h.target))
                        : h.target,
                    points: h.comparison === 'info' ? 0 : Number(h.points || 0)
                }))
            };
            if (editingTemplateId) {
                await axios.put(`${API_URL}/templates/${editingTemplateId}`, payload);
                flash('Template updated!');
            } else {
                await axios.post(`${API_URL}/templates`, payload);
                flash('Named template created!');
            }
            setTemplateForm(emptyTemplate);
            setEditingTemplateId(null);
            await loadTemplates();
        } catch (err) {
            flash(err.response?.data?.message || 'Error saving template', 'error');
        }
    };

    const startEditTemplate = (t) => {
        setEditingTemplateId(t._id);
        setTemplateForm({
            name: t.name,
            description: t.description || '',
            category: t.category || 'General',
            durationDays: t.durationDays ?? '',
            habits: t.habits.length > 0 ? t.habits.map((h) => ({ ...h })) : [emptyTemplateHabit()]
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const duplicateToMyTemplates = (t) => {
        setEditingTemplateId(null);
        setTemplateForm({
            name: `${t.name} (My Copy)`,
            description: t.description || '',
            category: t.category || 'General',
            durationDays: t.durationDays ?? '',
            habits: t.habits.length > 0 ? t.habits.map((h) => ({ ...h })) : [emptyTemplateHabit()]
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        flash(`Loaded "${t.name}" into editor — rename and save to create your own template.`);
    };

    const handleDeleteTemplate = async (t) => {
        if (!window.confirm(`Delete your template "${t.name}"? (Already assigned mentee habits will stay intact.)`)) return;
        try {
            await axios.delete(`${API_URL}/templates/${t._id}`);
            if (editingTemplateId === t._id) {
                setEditingTemplateId(null);
                setTemplateForm(emptyTemplate);
            }
            await loadTemplates();
            flash('Template deleted.');
        } catch (err) {
            flash(err.response?.data?.message || 'Error deleting template', 'error');
        }
    };

    // ── Customize Template for a Specific Mentee ─────────
    const openAssignModal = (tpl) => {
        setAssignModal({
            templateId: tpl._id,
            templateName: tpl.name,
            mode: 'append',
            updateProgram: Boolean(tpl.durationDays),
            programTitle: tpl.durationDays ? `${tpl.name} (${tpl.durationDays}-Day)` : tpl.name,
            durationDays: tpl.durationDays ?? '',
            habits: tpl.habits.map((h) => ({ ...h }))
        });
    };

    const updateModalHabit = (idx, field, val) => {
        setAssignModal((prev) => {
            const habits = [...prev.habits];
            habits[idx] = field === 'type'
                ? applyTypeDefaults(habits[idx], val)
                : { ...habits[idx], [field]: val };
            return { ...prev, habits };
        });
    };

    const handleConfirmAssignTemplate = async () => {
        if (!assignModal || !selectedUser) return;
        try {
            const res = await axios.post(`${API_URL}/templates/${assignModal.templateId}/assign/${selectedUser._id}`, {
                mode: assignModal.mode,
                updateProgram: assignModal.updateProgram,
                programTitle: assignModal.programTitle,
                durationDays: assignModal.durationDays ? Number(assignModal.durationDays) : null,
                habits: assignModal.habits.map((h) => ({
                    ...h,
                    target: h.type === 'number' || h.type === 'rating'
                        ? (h.target === '' ? null : Number(h.target))
                        : h.target,
                    points: h.comparison === 'info' ? 0 : Number(h.points || 0)
                }))
            });
            setAssignModal(null);
            await loadMenteeDetails(selectedUser);
            flash(res.data.message || 'Customized template assigned!');
        } catch (err) {
            flash(err.response?.data?.message || 'Error assigning template', 'error');
        }
    };

    const trendData = [...(menteeData.entries || [])]
        .slice(0, 14)
        .reverse()
        .map((e) => ({ date: e.date, score: e.finalScore ?? e.autoScore ?? 0 }));

    return (
        <div className="layout">
            <div className="mobile-header">
                <button className="hamburger" onClick={() => setSidebarOpen((o) => !o)} aria-label="Toggle menu">
                    {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
                </button>
                <span className="mobile-header__brand">Mentor Portal</span>
                <button className="hamburger" onClick={logout} aria-label="Logout">
                    <LogOut size={20} color="#ff6b6b" />
                </button>
            </div>

            <div className={`sidebar-overlay${sidebarOpen ? ' sidebar-overlay--open' : ''}`} onClick={() => setSidebarOpen(false)} />

            <aside className={`sidebar sidebar--wide${sidebarOpen ? ' sidebar--open' : ''}`} style={{ background: '#4a3525' }}>
                <div className="sidebar__brand" style={{ marginBottom: '24px' }}>
                    <h3 style={{ color: '#FAB95B' }}>Mentor Portal</h3>
                    <p>{user?.name}</p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
                    <button
                        className={`sidebar__nav-btn ${tab === 'mentees' && !selectedUser ? 'sidebar__nav-btn--active' : 'sidebar__nav-btn--inactive'}`}
                        onClick={() => { setTab('mentees'); setSelectedUser(null); setSidebarOpen(false); }}
                    >
                        <Users size={16} /> My Mentees ({mentees.length})
                    </button>
                    <button
                        className={`sidebar__nav-btn ${tab === 'templates' ? 'sidebar__nav-btn--active' : 'sidebar__nav-btn--inactive'}`}
                        onClick={() => { setTab('templates'); setSidebarOpen(false); }}
                    >
                        <Layers size={16} /> My Templates ({myTemplates.length})
                    </button>
                    <button
                        className={`sidebar__nav-btn ${tab === 'qa' ? 'sidebar__nav-btn--active' : 'sidebar__nav-btn--inactive'}`}
                        onClick={() => { setTab('qa'); loadQuestions(); setSidebarOpen(false); }}
                    >
                        <MessageSquare size={16} /> Q&amp;A {openQuestionsCount > 0 ? `(${openQuestionsCount})` : ''}
                    </button>
                    <button
                        className={`sidebar__nav-btn ${tab === 'reports' ? 'sidebar__nav-btn--active' : 'sidebar__nav-btn--inactive'}`}
                        onClick={() => { setTab('reports'); setSidebarOpen(false); }}
                    >
                        <BarChart2 size={16} /> Reports &amp; Export
                    </button>
                </div>

                <p style={{ fontSize: '11px', opacity: 0.6, marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '1px' }}>
                    Assigned Users
                </p>

                <div style={{ flex: 1, overflowY: 'auto' }}>
                    {mentees.length === 0 ? (
                        <p style={{ fontSize: '12px', opacity: 0.65 }}>No users assigned yet. Ask an Admin to assign mentees.</p>
                    ) : (
                        mentees.map((u) => (
                            <div
                                key={u._id}
                                className="user-list-item"
                                onClick={() => selectMentee(u)}
                                style={{
                                    background: selectedUser?._id === u._id && tab === 'mentees' ? 'rgba(250,185,91,0.22)' : 'rgba(255,255,255,0.06)',
                                    border: selectedUser?._id === u._id && tab === 'mentees' ? '1px solid #FAB95B' : '1px solid transparent'
                                }}
                            >
                                <p style={{ fontWeight: 700, fontSize: '14px' }}>{u.name}</p>
                                <p style={{ fontSize: '11px', opacity: 0.7 }}>{u.email}</p>
                            </div>
                        ))
                    )}
                </div>

                <button className="sidebar__logout" onClick={logout}>
                    <LogOut size={16} /> Logout
                </button>
            </aside>

            <main className="main-content">
                {banner && (
                    <div className={`toast-banner toast-banner--${banner.type} no-print`}>{banner.text}</div>
                )}

                {tab === 'reports' ? (
                    <ReportsPanel role="mentor" title="Mentee Reports & Analytics" />
                ) : tab === 'qa' ? (
                    <div className="fade-in">
                        <div className="page-header" style={{ marginBottom: '20px' }}>
                            <div>
                                <h1>Mentee Q&amp;A</h1>
                                <p style={{ color: '#64748b', fontSize: '14px' }}>
                                    Answer questions posted by your assigned mentees.
                                </p>
                            </div>
                        </div>

                        <div className="tabs-bar">
                            {[
                                { key: 'all', label: `All (${questions.length})` },
                                { key: 'open', label: `Unanswered (${openQuestionsCount})` },
                                { key: 'answered', label: `Answered (${questions.length - openQuestionsCount})` }
                            ].map((f) => (
                                <button
                                    key={f.key}
                                    className={`tab-btn ${qFilter === f.key ? 'tab-btn--active' : ''}`}
                                    onClick={() => setQFilter(f.key)}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>

                        {questions.filter((q) => qFilter === 'all' || q.status === qFilter).length === 0 ? (
                            <div className="card-static empty-state">No questions in this view yet.</div>
                        ) : (
                            questions
                                .filter((q) => qFilter === 'all' || q.status === qFilter)
                                .map((q) => (
                                    <div key={q._id} className="card-static" style={{ marginBottom: '16px', borderLeft: `5px solid ${q.status === 'answered' ? '#22c55e' : '#f59e0b'}` }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                                            <div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                    <strong style={{ color: 'var(--primary)' }}>{q.user_id?.name || 'Mentee'}</strong>
                                                    {q.subject && <span style={{ fontSize: '13px', fontWeight: 600, color: '#475569' }}>&bull; {q.subject}</span>}
                                                    <span className={`badge ${q.status === 'answered' ? 'badge--reviewed' : 'badge--template'}`}>
                                                        {q.status === 'answered' ? 'Answered' : 'Open'}
                                                    </span>
                                                </div>
                                                <p style={{ fontSize: '15px', color: '#1e293b', marginTop: '8px' }}>{q.question}</p>
                                                <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>
                                                    {q.user_id?.email} &bull; Asked {new Date(q.created_at).toLocaleString()}
                                                </div>
                                            </div>
                                            <button
                                                className="btn btn-accent btn-sm"
                                                onClick={() => {
                                                    setAnsweringId(q._id);
                                                    setAnswerDraft(q.answer || '');
                                                }}
                                            >
                                                {q.status === 'answered' ? 'Edit Answer' : 'Answer'}
                                            </button>
                                        </div>

                                        {q.answer && answeringId !== q._id && (
                                            <div style={{ marginTop: '12px', padding: '12px', background: '#f8fafc', borderRadius: '10px', borderLeft: '4px solid #6b4a2e' }}>
                                                <div style={{ fontSize: '12px', fontWeight: 700, color: '#6b4a2e' }}>
                                                    Your Answer {q.answered_at ? `• ${new Date(q.answered_at).toLocaleString()}` : ''}
                                                </div>
                                                <p style={{ fontSize: '14px', color: '#334155', marginTop: '4px' }}>{q.answer}</p>
                                            </div>
                                        )}

                                        {answeringId === q._id && (
                                            <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid #e2e8f0' }}>
                                                <label>Your Answer</label>
                                                <textarea
                                                    className="input"
                                                    rows="3"
                                                    placeholder="Write a helpful response..."
                                                    value={answerDraft}
                                                    onChange={(e) => setAnswerDraft(e.target.value)}
                                                />
                                                <div style={{ display: 'flex', gap: '8px' }}>
                                                    <button className="btn btn-primary btn-sm" onClick={() => handleSubmitAnswer(q._id)}>
                                                        <Send size={13} /> Save Answer
                                                    </button>
                                                    <button className="btn btn-outline btn-sm" onClick={() => { setAnsweringId(null); setAnswerDraft(''); }}>
                                                        Cancel
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))
                        )}
                    </div>
                ) : tab === 'templates' ? (
                    <div className="fade-in">
                        <div className="page-header" style={{ marginBottom: '20px' }}>
                            <div>
                                <h1>My Named Templates</h1>
                                <p style={{ color: '#64748b', fontSize: '14px' }}>
                                    Create reusable templates once. When assigning to any mentee, you can customize targets and habits specifically for them without changing your original template.
                                </p>
                            </div>
                        </div>

                        {/* Create / Edit Template Form */}
                        <div className="card-static" style={{ marginBottom: '24px' }}>
                            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                                <Plus size={18} /> {editingTemplateId ? 'Edit My Template' : 'Create Named Template'}
                            </h3>
                            <form onSubmit={handleSaveTemplate}>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
                                    <div>
                                        <label>Template Name *</label>
                                        <input
                                            className="input"
                                            required
                                            placeholder="e.g. Beginner Fitness Plan"
                                            value={templateForm.name}
                                            onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label>Category</label>
                                        <input
                                            className="input"
                                            placeholder="Fitness, Study, Placement..."
                                            value={templateForm.category}
                                            onChange={(e) => setTemplateForm({ ...templateForm, category: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label>Duration Days (blank = continuous)</label>
                                        <input
                                            type="number"
                                            min="1"
                                            max="365"
                                            className="input"
                                            placeholder="e.g. 28 or 30"
                                            value={templateForm.durationDays}
                                            onChange={(e) => setTemplateForm({ ...templateForm, durationDays: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <label>Description</label>
                                <input
                                    className="input"
                                    placeholder="Who this template is designed for..."
                                    value={templateForm.description}
                                    onChange={(e) => setTemplateForm({ ...templateForm, description: e.target.value })}
                                />

                                <h4 style={{ margin: '12px 0 8px', fontSize: '14px' }}>Habits in This Template</h4>
                                <div className="responsive-table-wrap">
                                    {templateForm.habits.map((h, idx) => (
                                        <div key={idx} style={{ display: 'grid', gridTemplateColumns: 'minmax(160px, 2fr) minmax(100px, 1fr) minmax(105px, 1fr) minmax(95px, 0.9fr) minmax(95px, 0.9fr) minmax(70px, 0.7fr) minmax(60px, 0.6fr) auto', gap: '8px', marginBottom: '8px', alignItems: 'center' }}>
                                            <input className="input" style={{ marginBottom: 0 }} required placeholder="Habit title" value={h.title} onChange={(e) => updateTemplateHabit(idx, 'title', e.target.value)} />
                                            <input className="input" style={{ marginBottom: 0 }} placeholder="Category" value={h.category} onChange={(e) => updateTemplateHabit(idx, 'category', e.target.value)} />
                                            <select className="input" style={{ marginBottom: 0 }} value={h.type} onChange={(e) => updateTemplateHabit(idx, 'type', e.target.value)}>
                                                <option value="boolean">Checkbox</option>
                                                <option value="number">Number</option>
                                                <option value="time">Time</option>
                                                <option value="rating">Rating</option>
                                                <option value="text">Text</option>
                                            </select>
                                            {h.type !== 'boolean' && h.type !== 'text' ? (
                                                <select className="input" style={{ marginBottom: 0 }} value={h.comparison} onChange={(e) => updateTemplateHabit(idx, 'comparison', e.target.value)}>
                                                    <option value="gte">≥ At least</option>
                                                    <option value="lte">≤ At most</option>
                                                    <option value="eq">= Exact</option>
                                                    <option value="info">Info only</option>
                                                </select>
                                            ) : (
                                                <span style={{ fontSize: '12px', color: '#94a3b8', textAlign: 'center' }}>—</span>
                                            )}
                                            {h.type !== 'boolean' && h.type !== 'text' ? (
                                                <input className="input" style={{ marginBottom: 0 }} type={h.type === 'time' ? 'time' : 'number'} step="any" placeholder="Target" value={h.target ?? ''} onChange={(e) => updateTemplateHabit(idx, 'target', e.target.value)} />
                                            ) : (
                                                <span style={{ fontSize: '12px', color: '#94a3b8', textAlign: 'center' }}>—</span>
                                            )}
                                            <input className="input" style={{ marginBottom: 0 }} placeholder="Unit" value={h.unit} onChange={(e) => updateTemplateHabit(idx, 'unit', e.target.value)} />
                                            <input className="input" style={{ marginBottom: 0 }} type="number" min="0" placeholder="Pts" value={h.points} onChange={(e) => updateTemplateHabit(idx, 'points', e.target.value)} />
                                            <button
                                                type="button"
                                                className="btn btn-danger btn-sm"
                                                disabled={templateForm.habits.length <= 1}
                                                onClick={() => setTemplateForm((prev) => ({ ...prev, habits: prev.habits.filter((_, i) => i !== idx) }))}
                                            >
                                                <Trash2 size={13} />
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                <div style={{ display: 'flex', gap: '10px', marginTop: '12px', flexWrap: 'wrap' }}>
                                    <button
                                        type="button"
                                        className="btn btn-outline btn-sm"
                                        onClick={() => setTemplateForm((prev) => ({ ...prev, habits: [...prev.habits, emptyTemplateHabit()] }))}
                                    >
                                        + Add Habit Row
                                    </button>
                                    <button type="submit" className="btn btn-primary">
                                        {editingTemplateId ? 'Save Template Changes' : 'Save Named Template'}
                                    </button>
                                    {editingTemplateId && (
                                        <button type="button" className="btn btn-outline" onClick={() => { setEditingTemplateId(null); setTemplateForm(emptyTemplate); }}>
                                            Cancel
                                        </button>
                                    )}
                                </div>
                            </form>
                        </div>

                        {/* Mentor's Own Templates */}
                        <div className="card-static" style={{ marginBottom: '24px' }}>
                            <h3 style={{ marginBottom: '14px', fontSize: '16px' }}>My Saved Templates ({myTemplates.length})</h3>
                            {myTemplates.length === 0 ? (
                                <div className="empty-state">
                                    You haven&apos;t created any templates yet. Create one above or clone a starter template below!
                                </div>
                            ) : (
                                <div className="template-grid">
                                    {myTemplates.map((t) => (
                                        <div key={t._id} style={{ border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                            <div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                                    <h4 style={{ margin: 0 }}>{t.name}</h4>
                                                    <span className="badge badge--mentor">My Template</span>
                                                </div>
                                                <span style={{ fontSize: '12px', color: '#64748b' }}>
                                                    {t.category} &bull; {t.habits.length} habits &bull; {t.durationDays ? `${t.durationDays}d` : 'Continuous'}
                                                </span>
                                            </div>
                                            {t.description && <p style={{ fontSize: '13px', color: '#475569' }}>{t.description}</p>}
                                            <ul style={{ fontSize: '12px', color: '#334155', paddingLeft: '18px', margin: 0 }}>
                                                {t.habits.slice(0, 4).map((h, i) => (
                                                    <li key={i}>{h.title} ({formatTargetSummary(h)})</li>
                                                ))}
                                                {t.habits.length > 4 && <li>+{t.habits.length - 4} more...</li>}
                                            </ul>
                                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: 'auto' }}>
                                                <button className="btn btn-outline btn-sm" onClick={() => startEditTemplate(t)}>
                                                    <Edit3 size={13} /> Edit
                                                </button>
                                                <button className="btn btn-outline btn-sm" onClick={() => duplicateToMyTemplates(t)}>
                                                    <Copy size={13} /> Duplicate
                                                </button>
                                                <button className="btn btn-danger btn-sm" onClick={() => handleDeleteTemplate(t)}>
                                                    <Trash2 size={13} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Global Starter Templates (Read-only, cloneable) */}
                        {starterTemplates.length > 0 && (
                            <div className="card-static">
                                <h3 style={{ marginBottom: '6px', fontSize: '16px' }}>Starter Templates (Reference)</h3>
                                <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '14px' }}>
                                    Clone any starter template into your own templates to rename and adjust it.
                                </p>
                                <div className="template-grid">
                                    {starterTemplates.map((t) => (
                                        <div key={t._id} style={{ border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px', background: '#fff', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                                <h4 style={{ margin: 0 }}>{t.name}</h4>
                                                <span className="badge badge--template">Starter</span>
                                            </div>
                                            <p style={{ fontSize: '12px', color: '#64748b', margin: 0 }}>
                                                {t.category} &bull; {t.habits.length} habits &bull; {t.durationDays ? `${t.durationDays}d` : 'Continuous'}
                                            </p>
                                            <p style={{ fontSize: '13px', color: '#475569', flex: 1 }}>{t.description}</p>
                                            <button className="btn btn-outline btn-sm" onClick={() => duplicateToMyTemplates(t)}>
                                                <Copy size={13} /> Copy to My Templates
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                ) : !selectedUser ? (
                    <div className="fade-in">
                        <div className="page-header">
                            <div>
                                <h1>My Assigned Users</h1>
                                <p style={{ color: '#64748b', fontSize: '14px' }}>
                                    Select a user to review daily progress, customize a template for them, or export reports.
                                </p>
                            </div>
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                <button className="btn btn-outline" onClick={() => setTab('templates')}>
                                    <Layers size={16} /> My Templates
                                </button>
                                <button className="btn btn-primary" onClick={() => setTab('reports')}>
                                    <BarChart2 size={16} /> View Reports
                                </button>
                            </div>
                        </div>

                        <div className="card-static">
                            {mentees.length === 0 ? (
                                <div className="empty-state">
                                    No users are currently assigned to you. Contact your Admin to get mentees assigned.
                                </div>
                            ) : (
                                <div className="responsive-table-wrap">
                                    <table>
                                        <thead>
                                            <tr style={{ borderBottom: '2px solid #e2e8f0' }}>
                                                <th>Name</th>
                                                <th>Email</th>
                                                <th>Mobile</th>
                                                <th>Program</th>
                                                <th>Action</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {mentees.map((u) => (
                                                <tr key={u._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                                    <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{u.name}</td>
                                                    <td style={{ color: '#64748b' }}>{u.email}</td>
                                                    <td style={{ color: '#64748b' }}>{u.mobile || '—'}</td>
                                                    <td style={{ fontSize: '12px' }}>
                                                        {u.program?.mode === 'challenge'
                                                            ? `${u.program.durationDays}-Day Challenge`
                                                            : 'Continuous'}
                                                    </td>
                                                    <td>
                                                        <button className="btn btn-accent btn-sm" onClick={() => selectMentee(u)}>
                                                            Monitor &rarr;
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="fade-in">
                        <div className="page-header" style={{ marginBottom: '20px' }}>
                            <div>
                                <button
                                    className="btn btn-outline btn-sm"
                                    style={{ marginBottom: '10px' }}
                                    onClick={() => setSelectedUser(null)}
                                >
                                    &larr; All Mentees
                                </button>
                                <h1 style={{ margin: 0 }}>{selectedUser.name}</h1>
                                <p style={{ color: '#64748b', fontSize: '13px' }}>{selectedUser.email} {selectedUser.mobile ? `• ${selectedUser.mobile}` : ''}</p>
                            </div>
                        </div>

                        <div className="stats-grid" style={{ marginBottom: '22px' }}>
                            {[
                                { label: 'Avg Score', value: `${menteeData.stats?.avgScore || 0}%`, Icon: Award, bg: '#e0e7ff' },
                                { label: 'Current Streak', value: `${menteeData.stats?.currentStreak || 0}d`, Icon: Flame, bg: '#ffedd5' },
                                { label: 'Total Logs', value: menteeData.stats?.totalEntries || 0, Icon: CalendarDays, bg: '#e0f2fe' },
                                { label: 'Reviewed', value: menteeData.stats?.reviewedCount || 0, Icon: CheckCircle, bg: '#dcfce7' },
                                { label: 'Needs Attention', value: menteeData.stats?.needsAttentionCount || 0, Icon: AlertTriangle, bg: '#fee2e2' }
                            ].map(({ label, value, Icon, bg }) => (
                                <div key={label} className="card-static stat-card">
                                    <div className="stat-card__icon" style={{ background: bg }}><Icon size={18} /></div>
                                    <p className="stat-card__value">{value}</p>
                                    <p className="stat-card__label">{label}</p>
                                </div>
                            ))}
                        </div>

                        <div className="card-static" style={{ marginBottom: '22px' }}>
                            <h3 style={{ marginBottom: '12px', fontSize: '15px' }}>Recent Score Trend</h3>
                            <ScoreTrendChart data={trendData} label={selectedUser.name} color="#6b4a2e" />
                        </div>

                        <div className="tabs-bar">
                            <button className={`tab-btn ${detailTab === 'entries' ? 'tab-btn--active' : ''}`} onClick={() => setDetailTab('entries')}>
                                <CalendarDays size={15} /> Entries &amp; Reviews ({menteeData.entries.length})
                            </button>
                            <button className={`tab-btn ${detailTab === 'habits' ? 'tab-btn--active' : ''}`} onClick={() => setDetailTab('habits')}>
                                <Target size={15} /> Habits / Goals ({menteeHabits.length})
                            </button>
                        </div>

                        {detailTab === 'entries' && (
                            <div>
                                {menteeData.entries.length === 0 ? (
                                    <div className="card-static empty-state">This user hasn&apos;t logged any entries yet.</div>
                                ) : (
                                    menteeData.entries.map((entry) => (
                                        <div key={entry._id} className="card-static" style={{ marginBottom: '16px', borderLeft: `5px solid ${entry.status === 'reviewed' ? '#22c55e' : entry.status === 'needs_attention' ? '#ef4444' : '#3b82f6'}` }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                                                <div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                        <strong style={{ fontSize: '16px' }}>{entry.date}</strong>
                                                        <span className={`badge badge--${entry.status}`}>{entry.status.replace('_', ' ')}</span>
                                                        {entry.mood && <span style={{ fontSize: '12px', color: '#64748b' }}>Mood: {entry.mood}/5</span>}
                                                    </div>
                                                    <p style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                                                        Goals met: <strong>{entry.completedCount}/{entry.scorableCount}</strong>
                                                        {entry.reviewed_by && <> &bull; Reviewed by {entry.reviewed_by.name}</>}
                                                    </p>
                                                </div>

                                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                    <div style={{ textAlign: 'right' }}>
                                                        <div style={{ fontSize: '24px', fontWeight: 900, color: 'var(--primary)', lineHeight: 1 }}>
                                                            {entry.finalScore ?? entry.autoScore ?? 0}%
                                                        </div>
                                                        {entry.isOverridden && (
                                                            <div style={{ fontSize: '10px', color: '#92400e' }}>Override (Auto {entry.autoScore}%)</div>
                                                        )}
                                                    </div>
                                                    <button className="btn btn-accent btn-sm" onClick={() => openReview(entry)}>
                                                        Review
                                                    </button>
                                                </div>
                                            </div>

                                            <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid #e2e8f0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px', fontSize: '13px' }}>
                                                {(entry.responses || []).map((r) => (
                                                    <div key={r.habit_id} style={{ padding: '8px 10px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                        <div style={{ fontWeight: 600, color: 'var(--primary)' }}>{r.title}</div>
                                                        <div style={{ color: r.comparison === 'info' ? '#475569' : r.met ? '#16a34a' : '#dc2626', fontWeight: 600 }}>
                                                            {r.type === 'boolean' ? (r.value ? 'Done' : 'Not done') : `${r.value ?? '—'}${r.unit ? ` ${r.unit}` : ''}`}
                                                            {r.target !== null && r.comparison !== 'info' && r.type !== 'boolean' && (
                                                                <span style={{ color: '#94a3b8', fontWeight: 400, marginLeft: '4px' }}>
                                                                    ({r.comparison === 'lte' ? '≤' : r.comparison === 'eq' ? '=' : '≥'}{r.target})
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>

                                            {entry.note && (
                                                <p style={{ marginTop: '10px', fontSize: '13px', color: '#334155', background: '#fefce8', padding: '8px 12px', borderRadius: '8px' }}>
                                                    <strong>User Note:</strong> {entry.note}
                                                </p>
                                            )}

                                            {entry.comments?.length > 0 && (
                                                <div style={{ marginTop: '12px' }}>
                                                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '6px' }}>
                                                        <MessageSquare size={13} /> Comments
                                                    </div>
                                                    {entry.comments.map((c) => (
                                                        <div key={c._id} style={{ fontSize: '13px', padding: '6px 10px', background: '#f8fafc', borderRadius: '6px', marginBottom: '4px', borderLeft: '3px solid #FAB95B' }}>
                                                            <strong>{c.user_id?.name || 'User'}</strong> ({c.role}): {c.message}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            {reviewingId === entry._id && (
                                                <div style={{ marginTop: '14px', padding: '16px', background: '#f8fafc', borderRadius: '12px', border: '1.5px solid var(--accent)' }}>
                                                    <h4 style={{ marginBottom: '12px' }}>Mentor Review &amp; Optional Score Override</h4>
                                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                                                        <div>
                                                            <label>Status</label>
                                                            <select className="input" value={reviewForm.status} onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}>
                                                                <option value="reviewed">Reviewed</option>
                                                                <option value="needs_attention">Needs Attention</option>
                                                            </select>
                                                        </div>
                                                        <div>
                                                            <label>Override Score (0–100, optional)</label>
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                max="100"
                                                                className="input"
                                                                placeholder={`Keep auto (${entry.autoScore}%)`}
                                                                value={reviewForm.overrideScore}
                                                                onChange={(e) => setReviewForm({ ...reviewForm, overrideScore: e.target.value, resetOverride: false })}
                                                            />
                                                        </div>
                                                    </div>
                                                    {entry.isOverridden && (
                                                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: '10px', cursor: 'pointer' }}>
                                                            <input
                                                                type="checkbox"
                                                                checked={reviewForm.resetOverride}
                                                                onChange={(e) => setReviewForm({ ...reviewForm, resetOverride: e.target.checked, overrideScore: '' })}
                                                            />
                                                            Reset score back to auto-calculated ({entry.autoScore}%)
                                                        </label>
                                                    )}
                                                    <label>Feedback / Comment</label>
                                                    <textarea
                                                        className="input"
                                                        rows="2"
                                                        placeholder="Encouragement, suggestions, or review notes..."
                                                        value={reviewForm.feedback}
                                                        onChange={(e) => setReviewForm({ ...reviewForm, feedback: e.target.value })}
                                                    />
                                                    <div style={{ display: 'flex', gap: '8px' }}>
                                                        <button className="btn btn-primary btn-sm" onClick={() => submitReview(entry._id)}>Save Review</button>
                                                        <button className="btn btn-outline btn-sm" onClick={() => setReviewingId(null)}>Cancel</button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>
                        )}

                        {detailTab === 'habits' && (
                            <div>
                                {/* Customize & Assign from Template */}
                                <div className="card-static" style={{ marginBottom: '20px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                                        <div>
                                            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontSize: '16px' }}>
                                                <Sliders size={16} /> Customize &amp; Assign Template to {selectedUser.name}
                                            </h3>
                                            <p style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                                                Pick one of your named templates (or a starter template) and tailor the targets just for {selectedUser.name}. Your original template stays unchanged.
                                            </p>
                                        </div>
                                        <button className="btn btn-outline btn-sm" onClick={() => setTab('templates')}>
                                            <Layers size={14} /> Manage My Templates
                                        </button>
                                    </div>

                                    {templates.length === 0 ? (
                                        <p style={{ fontSize: '13px', color: '#64748b' }}>No templates available yet. Create one in &quot;My Templates&quot;.</p>
                                    ) : (
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                                            {templates.map((tpl) => (
                                                <div key={tpl._id} style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                                                        <strong style={{ fontSize: '14px', color: 'var(--primary)' }}>{tpl.name}</strong>
                                                        <span className={`badge ${tpl.scope === 'mentor' ? 'badge--mentor' : 'badge--template'}`}>
                                                            {tpl.scope === 'mentor' ? 'Mine' : 'Starter'}
                                                        </span>
                                                    </div>
                                                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                                                        {tpl.habits.length} habits &bull; {tpl.durationDays ? `${tpl.durationDays}d` : 'Continuous'}
                                                    </span>
                                                    <button className="btn btn-accent btn-sm" style={{ marginTop: '6px' }} onClick={() => openAssignModal(tpl)}>
                                                        <Sliders size={13} /> Customize &amp; Assign
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Add Single Habit */}
                                <div className="card-static" style={{ marginBottom: '20px' }}>
                                    <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', fontSize: '16px' }}>
                                        <Plus size={16} /> Add a Single Habit to {selectedUser.name}
                                    </h3>
                                    <form onSubmit={handleAssignHabit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', alignItems: 'end' }}>
                                        <div>
                                            <label>Habit Title *</label>
                                            <input className="input" style={{ marginBottom: 0 }} required value={habitForm.title} onChange={(e) => setHabitForm({ ...habitForm, title: e.target.value })} placeholder="e.g. Mock test" />
                                        </div>
                                        <div>
                                            <label>Type</label>
                                            <select
                                                className="input"
                                                style={{ marginBottom: 0 }}
                                                value={habitForm.type}
                                                onChange={(e) => setHabitForm((prev) => applyTypeDefaults(prev, e.target.value))}
                                            >
                                                <option value="boolean">Checkbox</option>
                                                <option value="number">Number</option>
                                                <option value="time">Time</option>
                                                <option value="rating">Rating (1–5)</option>
                                                <option value="text">Text</option>
                                            </select>
                                        </div>
                                        {habitForm.type !== 'boolean' && habitForm.type !== 'text' && (
                                            <div>
                                                <label>Target</label>
                                                <input type={habitForm.type === 'time' ? 'time' : 'number'} step="any" className="input" style={{ marginBottom: 0 }} value={habitForm.target} onChange={(e) => setHabitForm({ ...habitForm, target: e.target.value })} />
                                            </div>
                                        )}
                                        {habitForm.type === 'number' && (
                                            <div>
                                                <label>Unit</label>
                                                <input className="input" style={{ marginBottom: 0 }} value={habitForm.unit} onChange={(e) => setHabitForm({ ...habitForm, unit: e.target.value })} placeholder="mins, L..." />
                                            </div>
                                        )}
                                        <button type="submit" className="btn btn-primary" style={{ height: '40px' }}>Add Habit</button>
                                    </form>
                                </div>

                                <div className="card-static">
                                    <h3 style={{ marginBottom: '12px', fontSize: '16px' }}>Current Active Habits</h3>
                                    {menteeHabits.length === 0 ? (
                                        <div className="empty-state">No active habits yet.</div>
                                    ) : (
                                        menteeHabits.map((h) => (
                                            <div key={h._id} className="habit-row">
                                                <div>
                                                    <strong>{h.title}</strong>
                                                    <span className={`badge badge--${h.source}`} style={{ marginLeft: '8px' }}>{h.source}</span>
                                                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                                                        {h.category} &bull; {h.type} &bull; {formatTargetSummary(h)} &bull; {h.points} pts
                                                    </div>
                                                </div>
                                                <button className="btn btn-danger btn-sm" onClick={() => archiveHabit(h._id)}>
                                                    <Trash2 size={13} /> Archive
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </main>

            {/* Customize & Assign Template Modal */}
            {assignModal && selectedUser && (
                <div className="modal-backdrop">
                    <div className="modal-card modal-card--wide">
                        <button className="modal-close" onClick={() => setAssignModal(null)}>&times;</button>
                        <h3 style={{ marginBottom: '4px' }}>Customize &ldquo;{assignModal.templateName}&rdquo; for {selectedUser.name}</h3>
                        <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '18px' }}>
                            Tailor targets, add, or remove habits for this mentee only. Your original template will not be modified.
                        </p>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '14px' }}>
                            <div>
                                <label>Assignment Mode</label>
                                <select className="input" style={{ marginBottom: 0 }} value={assignModal.mode} onChange={(e) => setAssignModal({ ...assignModal, mode: e.target.value })}>
                                    <option value="append">Append to existing habits</option>
                                    <option value="replace">Replace active habits (keeps history)</option>
                                </select>
                            </div>
                            <div>
                                <label>Program Title (optional)</label>
                                <input className="input" style={{ marginBottom: 0 }} value={assignModal.programTitle} onChange={(e) => setAssignModal({ ...assignModal, programTitle: e.target.value })} />
                            </div>
                            <div>
                                <label>Duration Days (blank = continuous)</label>
                                <input type="number" min="1" max="365" className="input" style={{ marginBottom: 0 }} value={assignModal.durationDays} onChange={(e) => setAssignModal({ ...assignModal, durationDays: e.target.value })} />
                            </div>
                        </div>

                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: '16px', cursor: 'pointer' }}>
                            <input
                                type="checkbox"
                                checked={assignModal.updateProgram}
                                onChange={(e) => setAssignModal({ ...assignModal, updateProgram: e.target.checked })}
                            />
                            Also update {selectedUser.name}&apos;s active program mode / duration
                        </label>

                        <h4 style={{ fontSize: '14px', marginBottom: '8px' }}>Customized Habits ({assignModal.habits.length})</h4>
                        <div className="responsive-table-wrap" style={{ marginBottom: '14px' }}>
                            {assignModal.habits.map((h, idx) => (
                                <div key={idx} style={{ display: 'grid', gridTemplateColumns: 'minmax(150px, 2fr) minmax(95px, 1fr) minmax(90px, 0.9fr) minmax(90px, 0.9fr) minmax(65px, 0.7fr) minmax(55px, 0.6fr) auto', gap: '6px', marginBottom: '8px', alignItems: 'center' }}>
                                    <input className="input" style={{ marginBottom: 0, padding: '8px 10px' }} placeholder="Habit title" value={h.title} onChange={(e) => updateModalHabit(idx, 'title', e.target.value)} />
                                    <select className="input" style={{ marginBottom: 0, padding: '8px 10px' }} value={h.type} onChange={(e) => updateModalHabit(idx, 'type', e.target.value)}>
                                        <option value="boolean">Checkbox</option>
                                        <option value="number">Number</option>
                                        <option value="time">Time</option>
                                        <option value="rating">Rating</option>
                                        <option value="text">Text</option>
                                    </select>
                                    {h.type !== 'boolean' && h.type !== 'text' ? (
                                        <select className="input" style={{ marginBottom: 0, padding: '8px 10px' }} value={h.comparison} onChange={(e) => updateModalHabit(idx, 'comparison', e.target.value)}>
                                            <option value="gte">≥</option>
                                            <option value="lte">≤</option>
                                            <option value="eq">=</option>
                                            <option value="info">Info</option>
                                        </select>
                                    ) : (
                                        <span style={{ fontSize: '12px', color: '#94a3b8', textAlign: 'center' }}>—</span>
                                    )}
                                    {h.type !== 'boolean' && h.type !== 'text' ? (
                                        <input className="input" style={{ marginBottom: 0, padding: '8px 10px' }} type={h.type === 'time' ? 'time' : 'number'} step="any" value={h.target ?? ''} onChange={(e) => updateModalHabit(idx, 'target', e.target.value)} />
                                    ) : (
                                        <span style={{ fontSize: '12px', color: '#94a3b8', textAlign: 'center' }}>—</span>
                                    )}
                                    <input className="input" style={{ marginBottom: 0, padding: '8px 10px' }} placeholder="Unit" value={h.unit} onChange={(e) => updateModalHabit(idx, 'unit', e.target.value)} />
                                    <input className="input" style={{ marginBottom: 0, padding: '8px 10px' }} type="number" min="0" value={h.points} onChange={(e) => updateModalHabit(idx, 'points', e.target.value)} />
                                    <button
                                        type="button"
                                        className="btn btn-danger btn-sm"
                                        onClick={() => setAssignModal((prev) => ({ ...prev, habits: prev.habits.filter((_, i) => i !== idx) }))}
                                    >
                                        <Trash2 size={13} />
                                    </button>
                                </div>
                            ))}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                            <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => setAssignModal((prev) => ({ ...prev, habits: [...prev.habits, emptyTemplateHabit()] }))}
                            >
                                + Add Habit
                            </button>
                            <div style={{ display: 'flex', gap: '8px' }}>
                                <button type="button" className="btn btn-outline" onClick={() => setAssignModal(null)}>Cancel</button>
                                <button
                                    type="button"
                                    className="btn btn-primary"
                                    disabled={assignModal.habits.length === 0}
                                    onClick={handleConfirmAssignTemplate}
                                >
                                    Assign to {selectedUser.name}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MentorDashboard;
