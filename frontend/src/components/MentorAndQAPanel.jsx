import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { BookOpen, Send, MessageSquare, Trash2, Clock, CheckCircle, XCircle, UserCheck } from 'lucide-react';
import { API_URL, useAuth } from '../context/AuthContext';

const statusBadgeStyle = {
    pending:   { bg: '#fef3c7', color: '#92400e', label: 'Pending Admin Approval' },
    approved:  { bg: '#dcfce7', color: '#166534', label: 'Approved' },
    rejected:  { bg: '#fee2e2', color: '#991b1b', label: 'Rejected' },
    cancelled: { bg: '#e2e8f0', color: '#475569', label: 'Cancelled' }
};

const MentorAndQAPanel = () => {
    const { user, refreshUser } = useAuth();
    const [mentors, setMentors] = useState([]);
    const [requests, setRequests] = useState([]);
    const [questions, setQuestions] = useState([]);
    const [selectedMentorId, setSelectedMentorId] = useState('');
    const [requestMessage, setRequestMessage] = useState('');
    const [showSwitchForm, setShowSwitchForm] = useState(false);

    const [subject, setSubject] = useState('');
    const [questionText, setQuestionText] = useState('');
    const [banner, setBanner] = useState(null);

    const flash = (text, type = 'success') => {
        setBanner({ text, type });
        setTimeout(() => setBanner(null), 4000);
    };

    const loadAll = useCallback(async () => {
        try {
            const [mRes, rRes, qRes] = await Promise.all([
                axios.get(`${API_URL}/mentor-requests/mentors`),
                axios.get(`${API_URL}/mentor-requests/mine`),
                axios.get(`${API_URL}/questions/mine`)
            ]);
            setMentors(mRes.data);
            setRequests(rRes.data);
            setQuestions(qRes.data);
        } catch (err) {
            console.error(err);
        }
    }, []);

    useEffect(() => {
        refreshUser();
        loadAll();
    }, [refreshUser, loadAll]);

    const handleSendRequest = async (e) => {
        e.preventDefault();
        if (!selectedMentorId) {
            flash('Please choose a mentor from the list.', 'error');
            return;
        }
        try {
            await axios.post(`${API_URL}/mentor-requests`, {
                mentor_id: selectedMentorId,
                message: requestMessage
            });
            setSelectedMentorId('');
            setRequestMessage('');
            setShowSwitchForm(false);
            await loadAll();
            flash('Request sent to Admin! You will be assigned once approved.');
        } catch (err) {
            flash(err.response?.data?.message || 'Could not send request', 'error');
        }
    };

    const handleCancelRequest = async (id) => {
        try {
            await axios.delete(`${API_URL}/mentor-requests/${id}`);
            await loadAll();
            flash('Request cancelled.');
        } catch {
            flash('Could not cancel request', 'error');
        }
    };

    const handleAskQuestion = async (e) => {
        e.preventDefault();
        if (!questionText.trim()) return;
        try {
            await axios.post(`${API_URL}/questions`, {
                subject,
                question: questionText
            });
            setSubject('');
            setQuestionText('');
            await loadAll();
            flash('Question sent to your mentor!');
        } catch (err) {
            flash(err.response?.data?.message || 'Could not post question', 'error');
        }
    };

    const handleDeleteQuestion = async (id) => {
        if (!window.confirm('Delete this question?')) return;
        try {
            await axios.delete(`${API_URL}/questions/${id}`);
            await loadAll();
            flash('Question deleted.');
        } catch {
            flash('Could not delete question', 'error');
        }
    };

    const hasMentor = Boolean(user?.mentor_id?._id || user?.mentor_id);
    const assignedMentor = typeof user?.mentor_id === 'object' ? user.mentor_id : null;
    const pendingReq = requests.find((r) => r.status === 'pending');

    return (
        <div className="fade-in" style={{ maxWidth: '960px', margin: '0 auto' }}>
            {banner && (
                <div className={`toast-banner toast-banner--${banner.type}`}>{banner.text}</div>
            )}

            {/* Assigned Mentor Summary */}
            {hasMentor && (
                <div className="card-static" style={{ marginBottom: '22px', borderLeft: '5px solid #6b4a2e', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                        <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: '#f3e8ff', color: '#6b21a8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <BookOpen size={24} />
                        </div>
                        <div>
                            <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Your Assigned Mentor</div>
                            <h3 style={{ margin: 0 }}>{assignedMentor?.name || 'Mentor Assigned'}</h3>
                            {assignedMentor?.email && (
                                <div style={{ fontSize: '13px', color: '#64748b' }}>{assignedMentor.email}</div>
                            )}
                        </div>
                    </div>
                    <button
                        className="btn btn-outline btn-sm"
                        onClick={() => setShowSwitchForm((s) => !s)}
                    >
                        {showSwitchForm ? 'Close' : 'Request Different Mentor'}
                    </button>
                </div>
            )}

            {/* Request a Mentor Card */}
            {(!hasMentor || showSwitchForm) && (
                <div className="card-static" style={{ marginBottom: '22px' }}>
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                        <UserCheck size={18} /> {hasMentor ? 'Request a Mentor Change' : 'Request a Mentor'}
                    </h3>
                    <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '16px' }}>
                        Select a registered mentor below and send a request to the Admin for assignment.
                    </p>

                    {mentors.length === 0 ? (
                        <div className="empty-state">No mentors are registered yet. Please check back later.</div>
                    ) : (
                        <form onSubmit={handleSendRequest}>
                            <div className="template-grid" style={{ marginBottom: '16px' }}>
                                {mentors.map((m) => {
                                    const isCurrent = assignedMentor && String(assignedMentor._id) === String(m._id);
                                    const isSelected = selectedMentorId === m._id;
                                    return (
                                        <div
                                            key={m._id}
                                            onClick={() => !isCurrent && setSelectedMentorId(m._id)}
                                            style={{
                                                border: isSelected ? '2px solid var(--primary)' : '1px solid #e2e8f0',
                                                background: isSelected ? '#eff6ff' : isCurrent ? '#f1f5f9' : '#fff',
                                                borderRadius: '14px',
                                                padding: '16px',
                                                cursor: isCurrent ? 'default' : 'pointer',
                                                opacity: isCurrent ? 0.7 : 1,
                                                transition: 'all 0.2s ease'
                                            }}
                                        >
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                                <strong style={{ color: 'var(--primary)' }}>{m.name}</strong>
                                                {isCurrent ? (
                                                    <span className="badge badge--reviewed">Current</span>
                                                ) : isSelected ? (
                                                    <span className="badge badge--user">Selected</span>
                                                ) : null}
                                            </div>
                                            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>{m.email}</div>
                                            <div style={{ fontSize: '12px', color: '#475569', marginTop: '6px' }}>
                                                Currently mentoring: <strong>{m.menteeCount}</strong> user(s)
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <label>Message to Admin (Optional)</label>
                            <textarea
                                className="input"
                                rows="2"
                                placeholder="Share your goals or why you'd like this mentor..."
                                value={requestMessage}
                                onChange={(e) => setRequestMessage(e.target.value)}
                            />

                            <button type="submit" className="btn btn-primary" disabled={!selectedMentorId}>
                                <Send size={15} /> {pendingReq ? 'Replace Pending Request' : 'Send Request to Admin'}
                            </button>
                        </form>
                    )}
                </div>
            )}

            {/* Mentor Request History */}
            {requests.length > 0 && (
                <div className="card-static" style={{ marginBottom: '22px' }}>
                    <h3 style={{ fontSize: '16px', marginBottom: '12px' }}>My Mentor Requests</h3>
                    {requests.map((r) => {
                        const badge = statusBadgeStyle[r.status] || statusBadgeStyle.pending;
                        return (
                            <div key={r._id} className="habit-row">
                                <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                        <strong>{r.requested_mentor_id?.name || 'Removed Mentor'}</strong>
                                        <span className="badge" style={{ background: badge.bg, color: badge.color }}>{badge.label}</span>
                                    </div>
                                    {r.message && <p style={{ fontSize: '13px', color: '#475569', marginTop: '4px' }}>{r.message}</p>}
                                    {r.admin_note && (
                                        <p style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>
                                            <strong>Admin note:</strong> {r.admin_note}
                                        </p>
                                    )}
                                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>
                                        Requested on {new Date(r.created_at).toLocaleString()}
                                    </div>
                                </div>
                                {r.status === 'pending' && (
                                    <button className="btn btn-outline btn-sm" onClick={() => handleCancelRequest(r._id)}>
                                        <XCircle size={13} /> Cancel
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Mentee -> Mentor Q&A Section */}
            <div className="card-static">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                    <MessageSquare size={18} /> Ask Your Mentor (Q&amp;A)
                </h3>
                {!hasMentor ? (
                    <div className="empty-state">
                        Once an Admin assigns you to a mentor, you can post questions here and get direct answers!
                    </div>
                ) : (
                    <>
                        <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '14px' }}>
                            Post doubts or ask for guidance from <strong>{assignedMentor?.name || 'your mentor'}</strong>.
                        </p>

                        <form onSubmit={handleAskQuestion} style={{ marginBottom: '22px' }}>
                            <label>Topic / Subject (Optional)</label>
                            <input
                                className="input"
                                placeholder="e.g. Workout timing, Study schedule..."
                                value={subject}
                                onChange={(e) => setSubject(e.target.value)}
                            />
                            <label>Your Question *</label>
                            <textarea
                                className="input"
                                rows="3"
                                required
                                placeholder="Type your question for your mentor..."
                                value={questionText}
                                onChange={(e) => setQuestionText(e.target.value)}
                            />
                            <button type="submit" className="btn btn-primary">
                                <Send size={15} /> Post Question
                            </button>
                        </form>

                        <h4 style={{ fontSize: '14px', marginBottom: '12px' }}>My Questions ({questions.length})</h4>
                        {questions.length === 0 ? (
                            <p style={{ fontSize: '13px', color: '#64748b' }}>You haven&apos;t asked any questions yet.</p>
                        ) : (
                            questions.map((q) => (
                                <div key={q._id} style={{ border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px', marginBottom: '12px', background: '#f8fafc' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                {q.subject && <strong style={{ color: 'var(--primary)' }}>{q.subject}</strong>}
                                                <span className={`badge ${q.status === 'answered' ? 'badge--reviewed' : 'badge--template'}`}>
                                                    {q.status === 'answered' ? <><CheckCircle size={11} /> Answered</> : <><Clock size={11} /> Awaiting Reply</>}
                                                </span>
                                            </div>
                                            <p style={{ fontSize: '14px', color: '#1e293b', marginTop: '6px' }}>{q.question}</p>
                                            <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>
                                                Asked {new Date(q.created_at).toLocaleString()}
                                            </div>
                                        </div>
                                        <button className="btn btn-outline btn-sm" onClick={() => handleDeleteQuestion(q._id)}>
                                            <Trash2 size={13} />
                                        </button>
                                    </div>

                                    {q.answer && (
                                        <div style={{ marginTop: '12px', padding: '12px 14px', background: '#fff', borderRadius: '10px', borderLeft: '4px solid #6b4a2e' }}>
                                            <div style={{ fontSize: '12px', fontWeight: 700, color: '#6b4a2e' }}>
                                                {q.mentor_id?.name || 'Mentor'}&apos;s Answer
                                                {q.answered_at && (
                                                    <span style={{ fontWeight: 400, color: '#94a3b8', marginLeft: '6px' }}>
                                                        {new Date(q.answered_at).toLocaleString()}
                                                    </span>
                                                )}
                                            </div>
                                            <p style={{ fontSize: '14px', color: '#334155', marginTop: '4px' }}>{q.answer}</p>
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default MentorAndQAPanel;
