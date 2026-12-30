import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { LogOut, UserPlus, Users, Trash2, Shield, BarChart2, Edit3, UserCheck, CheckCircle, XCircle } from 'lucide-react';
import { useAuth, API_URL } from '../context/AuthContext';
import ReportsPanel from '../components/ReportsPanel';

const AdminPanel = () => {
    const { user: currentAdmin, logout } = useAuth();
    const [tab, setTab] = useState('users'); // 'users' | 'requests' | 'reports'
    const [users, setUsers] = useState([]);
    const [mentors, setMentors] = useState([]);
    const [requests, setRequests] = useState([]);
    const [requestFilter, setRequestFilter] = useState('pending');
    const [adminNotes, setAdminNotes] = useState({});
    const [searchTerm, setSearchTerm] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [mentorFilter, setMentorFilter] = useState('all');
    const [selectedUser, setSelectedUser] = useState(null);
    const [editData, setEditData] = useState(null);
    const [banner, setBanner] = useState(null);

    const flash = (text, type = 'success') => {
        setBanner({ text, type });
        setTimeout(() => setBanner(null), 3500);
    };

    const fetchUsers = useCallback(async () => {
        const [uRes, mRes] = await Promise.all([
            axios.get(`${API_URL}/users`),
            axios.get(`${API_URL}/users/mentors`)
        ]);
        setUsers(uRes.data);
        setMentors(mRes.data);
    }, []);

    const fetchRequests = useCallback(async () => {
        const res = await axios.get(`${API_URL}/mentor-requests`);
        setRequests(res.data);
    }, []);

    useEffect(() => {
        fetchUsers().catch(() => {});
        fetchRequests().catch(() => {});
    }, [fetchUsers, fetchRequests]);

    const pendingRequestsCount = requests.filter((r) => r.status === 'pending').length;

    const handleMentorRequest = async (requestId, action) => {
        try {
            await axios.put(`${API_URL}/mentor-requests/${requestId}/handle`, {
                action,
                admin_note: adminNotes[requestId] || ''
            });
            setAdminNotes((prev) => ({ ...prev, [requestId]: '' }));
            await Promise.all([fetchRequests(), fetchUsers()]);
            flash(action === 'approve' ? 'Request approved and mentor assigned!' : 'Request rejected.');
        } catch (err) {
            flash(err.response?.data?.message || 'Error processing request', 'error');
        }
    };

    const handleCreateUser = async (e) => {
        e.preventDefault();
        const f = e.target.elements;
        try {
            await axios.post(`${API_URL}/users`, {
                name: f.name.value,
                email: f.email.value,
                password: f.password.value,
                role: f.role.value,
                age: f.age.value || undefined,
                gender: f.gender.value,
                mobile: f.mobile.value || undefined,
                mentor_id: f.role.value === 'user' ? (f.mentor_id.value || undefined) : undefined
            });
            e.target.reset();
            await fetchUsers();
            flash('Account created!');
        } catch (err) {
            flash(err.response?.data?.message || 'Error creating user', 'error');
        }
    };

    const handleAssignMentor = async (userId, mentorId) => {
        try {
            await axios.put(`${API_URL}/users/assign`, { userId, mentorId: mentorId || null });
            await fetchUsers();
            flash('Mentor assignment updated!');
        } catch (err) {
            flash(err.response?.data?.message || 'Error updating mentor', 'error');
        }
    };

    const handleSaveUserEdit = async () => {
        try {
            await axios.put(`${API_URL}/users/${selectedUser._id}`, {
                name: editData.name,
                email: editData.email,
                age: editData.age,
                gender: editData.gender,
                mobile: editData.mobile,
                role: editData.role,
                mentor_id: editData.role === 'user' ? (editData.mentor_id || null) : null
            });
            setSelectedUser(null);
            setEditData(null);
            await fetchUsers();
            flash('User updated!');
        } catch (err) {
            flash(err.response?.data?.message || 'Error updating user', 'error');
        }
    };

    const handleDeleteUser = async (u) => {
        const msg = u.role === 'mentor'
            ? `Delete mentor "${u.name}"? Their assigned users will become unassigned.`
            : `Delete "${u.name}" and all their habits/entries?`;
        if (!window.confirm(msg)) return;
        try {
            await axios.delete(`${API_URL}/users/${u._id}`);
            await fetchUsers();
            flash('User deleted.');
        } catch (err) {
            flash(err.response?.data?.message || 'Error deleting user', 'error');
        }
    };

    const filteredUsers = users.filter((u) => {
        const q = searchTerm.toLowerCase();
        const matchesSearch = u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
        const matchesRole = roleFilter === 'all' || u.role === roleFilter;
        let matchesMentor = true;
        if (mentorFilter === 'unassigned') {
            matchesMentor = u.role === 'user' && !u.mentor_id;
        } else if (mentorFilter !== 'all') {
            matchesMentor = u.role === 'user' && String(u.mentor_id?._id || u.mentor_id) === mentorFilter;
        }
        return matchesSearch && matchesRole && matchesMentor;
    });

    return (
        <div className="admin-layout">
            <header className="admin-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ background: 'var(--accent)', color: 'var(--primary)', padding: '5px 12px', borderRadius: '6px', fontWeight: 800, fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Shield size={14} /> ADMIN
                    </div>
                    <h2 style={{ margin: 0, color: 'white', fontSize: 'clamp(16px, 3vw, 20px)' }}>Daily Tracker Management</h2>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '13px', opacity: 0.85 }}>{currentAdmin?.name}</span>
                    <button
                        onClick={logout}
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.25)', color: 'white', padding: '8px 14px', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit', fontSize: '13px' }}
                    >
                        <LogOut size={15} /> Logout
                    </button>
                </div>
            </header>

            <div className="admin-body">
                {banner && (
                    <div className={`toast-banner toast-banner--${banner.type} no-print`}>{banner.text}</div>
                )}

                <div className="tabs-bar">
                    <button className={`tab-btn ${tab === 'users' ? 'tab-btn--active' : ''}`} onClick={() => setTab('users')}>
                        <Users size={16} /> Users &amp; Mentors ({users.length})
                    </button>
                    <button className={`tab-btn ${tab === 'requests' ? 'tab-btn--active' : ''}`} onClick={() => { setTab('requests'); fetchRequests(); }}>
                        <UserCheck size={16} /> Mentor Requests {pendingRequestsCount > 0 ? `(${pendingRequestsCount})` : ''}
                    </button>
                    <button className={`tab-btn ${tab === 'reports' ? 'tab-btn--active' : ''}`} onClick={() => setTab('reports')}>
                        <BarChart2 size={16} /> Reports &amp; Analytics
                    </button>
                </div>

                {tab === 'users' && (
                    <div className="admin-grid fade-in">
                        <div className="card-static" style={{ alignSelf: 'start' }}>
                            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '18px' }}>
                                <UserPlus size={18} /> Create Account
                            </h3>
                            <form onSubmit={handleCreateUser}>
                                <label>Name *</label>
                                <input name="name" placeholder="Full name" className="input" required />
                                <label>Email *</label>
                                <input name="email" placeholder="user@example.com" className="input" type="email" required />
                                <label>Password *</label>
                                <input name="password" placeholder="Min 6 characters" className="input" type="password" minLength={6} required />

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                    <div>
                                        <label>Age</label>
                                        <input name="age" placeholder="Optional" className="input" type="number" />
                                    </div>
                                    <div>
                                        <label>Gender</label>
                                        <select name="gender" className="input">
                                            <option value="male">Male</option>
                                            <option value="female">Female</option>
                                            <option value="other">Other</option>
                                        </select>
                                    </div>
                                </div>

                                <label>Mobile</label>
                                <input name="mobile" placeholder="Optional" className="input" />

                                <label>Role</label>
                                <select name="role" className="input" defaultValue="user">
                                    <option value="user">User</option>
                                    <option value="mentor">Mentor</option>
                                    <option value="admin">Admin</option>
                                </select>

                                <label>Assign Mentor (for Users)</label>
                                <select name="mentor_id" className="input" defaultValue="">
                                    <option value="">Unassigned</option>
                                    {mentors.map((m) => (
                                        <option key={m._id} value={m._id}>{m.name} ({m.menteeCount} assigned)</option>
                                    ))}
                                </select>

                                <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                                    Create Account
                                </button>
                            </form>
                        </div>

                        <div className="card-static">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                                <h3 style={{ margin: 0 }}>User Directory</h3>
                                <span style={{ fontSize: '13px', color: '#64748b' }}>
                                    Showing <strong>{filteredUsers.length}</strong> of {users.length}
                                </span>
                            </div>

                            <div className="filter-bar">
                                <div className="field" style={{ flex: 1, minWidth: '180px' }}>
                                    <label>Search</label>
                                    <input
                                        className="input"
                                        placeholder="Name or email..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                    />
                                </div>
                                <div className="field">
                                    <label>Role</label>
                                    <select className="input" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                                        <option value="all">All Roles</option>
                                        <option value="user">User</option>
                                        <option value="mentor">Mentor</option>
                                        <option value="admin">Admin</option>
                                    </select>
                                </div>
                                <div className="field" style={{ minWidth: '180px' }}>
                                    <label>Mentor Filter</label>
                                    <select className="input" value={mentorFilter} onChange={(e) => setMentorFilter(e.target.value)}>
                                        <option value="all">All Mentors</option>
                                        <option value="unassigned">Unassigned Users</option>
                                        {mentors.map((m) => (
                                            <option key={m._id} value={m._id}>{m.name} ({m.menteeCount})</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="responsive-table-wrap">
                                <table>
                                    <thead>
                                        <tr style={{ borderBottom: '2px solid #e2e8f0' }}>
                                            <th>User</th>
                                            <th>Role</th>
                                            <th>Assigned Mentor</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredUsers.map((u) => (
                                            <tr key={u._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                                <td>
                                                    <div style={{ fontWeight: 700, color: 'var(--primary)' }}>{u.name}</div>
                                                    <div style={{ fontSize: '12px', color: '#64748b' }}>{u.email}</div>
                                                </td>
                                                <td>
                                                    <span className={`badge badge--${u.role}`}>{u.role}</span>
                                                </td>
                                                <td>
                                                    {u.role === 'user' ? (
                                                        <select
                                                            value={u.mentor_id?._id || ''}
                                                            onChange={(e) => handleAssignMentor(u._id, e.target.value)}
                                                            style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', cursor: 'pointer', minWidth: '140px' }}
                                                        >
                                                            <option value="">Unassigned</option>
                                                            {mentors.map((m) => (
                                                                <option key={m._id} value={m._id}>{m.name}</option>
                                                            ))}
                                                        </select>
                                                    ) : u.role === 'mentor' ? (
                                                        <span style={{ fontSize: '12px', color: '#64748b' }}>
                                                            {mentors.find((m) => m._id === u._id)?.menteeCount || 0} mentees
                                                        </span>
                                                    ) : (
                                                        <span style={{ fontSize: '12px', color: '#94a3b8' }}>—</span>
                                                    )}
                                                </td>
                                                <td>
                                                    <div style={{ display: 'flex', gap: '6px' }}>
                                                        <button
                                                            className="btn btn-outline btn-sm"
                                                            onClick={() => {
                                                                setSelectedUser(u);
                                                                setEditData({
                                                                    ...u,
                                                                    mentor_id: u.mentor_id?._id || ''
                                                                });
                                                            }}
                                                        >
                                                            <Edit3 size={13} /> Edit
                                                        </button>
                                                        {u.role !== 'admin' && (
                                                            <button className="btn btn-danger btn-sm" onClick={() => handleDeleteUser(u)}>
                                                                <Trash2 size={13} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {tab === 'requests' && (
                    <div className="fade-in">
                        <div className="tabs-bar" style={{ marginBottom: '16px' }}>
                            {['pending', 'approved', 'rejected', 'all'].map((st) => (
                                <button
                                    key={st}
                                    className={`tab-btn ${requestFilter === st ? 'tab-btn--active' : ''}`}
                                    onClick={() => setRequestFilter(st)}
                                >
                                    {st.charAt(0).toUpperCase() + st.slice(1)}
                                </button>
                            ))}
                        </div>

                        <div className="card-static">
                            <h3 style={{ marginBottom: '14px' }}>Mentor Assignment Requests</h3>
                            {requests.filter((r) => requestFilter === 'all' || r.status === requestFilter).length === 0 ? (
                                <div className="empty-state">No {requestFilter === 'all' ? '' : requestFilter} mentor requests.</div>
                            ) : (
                                requests
                                    .filter((r) => requestFilter === 'all' || r.status === requestFilter)
                                    .map((r) => (
                                        <div key={r._id} style={{ border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px', marginBottom: '12px', background: '#f8fafc' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
                                                <div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                        <strong style={{ color: 'var(--primary)' }}>{r.user_id?.name || 'Deleted User'}</strong>
                                                        <span style={{ fontSize: '13px', color: '#64748b' }}>requested</span>
                                                        <span className="badge badge--mentor">{r.requested_mentor_id?.name || 'Deleted Mentor'}</span>
                                                        <span className={`badge ${r.status === 'approved' ? 'badge--reviewed' : r.status === 'rejected' ? 'badge--needs_attention' : r.status === 'cancelled' ? 'badge--logged' : 'badge--template'}`}>
                                                            {r.status}
                                                        </span>
                                                    </div>
                                                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                                                        {r.user_id?.email} &bull; Requested {new Date(r.created_at).toLocaleString()}
                                                    </div>
                                                    {r.message && (
                                                        <p style={{ fontSize: '13px', color: '#334155', marginTop: '6px' }}>
                                                            <strong>Note:</strong> {r.message}
                                                        </p>
                                                    )}
                                                    {r.admin_note && (
                                                        <p style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>
                                                            <strong>Admin note:</strong> {r.admin_note}
                                                        </p>
                                                    )}
                                                </div>

                                                {r.status === 'pending' && (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '240px' }}>
                                                        <input
                                                            className="input"
                                                            style={{ marginBottom: 0, padding: '8px 10px' }}
                                                            placeholder="Optional note to user..."
                                                            value={adminNotes[r._id] || ''}
                                                            onChange={(e) => setAdminNotes((prev) => ({ ...prev, [r._id]: e.target.value }))}
                                                        />
                                                        <div style={{ display: 'flex', gap: '8px' }}>
                                                            <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => handleMentorRequest(r._id, 'approve')}>
                                                                <CheckCircle size={13} /> Approve &amp; Assign
                                                            </button>
                                                            <button className="btn btn-danger btn-sm" onClick={() => handleMentorRequest(r._id, 'reject')}>
                                                                <XCircle size={13} /> Reject
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ))
                            )}
                        </div>
                    </div>
                )}

                {tab === 'reports' && (
                    <ReportsPanel role="admin" title="Overall System Reports" />
                )}
            </div>

            {selectedUser && editData && (
                <div className="modal-backdrop">
                    <div className="modal-card">
                        <button className="modal-close" onClick={() => { setSelectedUser(null); setEditData(null); }}>&times;</button>
                        <h3 style={{ marginBottom: '18px' }}>Edit Account</h3>
                        <label>Name</label>
                        <input className="input" value={editData.name || ''} onChange={(e) => setEditData({ ...editData, name: e.target.value })} />
                        <label>Email</label>
                        <input className="input" value={editData.email || ''} onChange={(e) => setEditData({ ...editData, email: e.target.value })} />
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                            <div>
                                <label>Age</label>
                                <input type="number" className="input" value={editData.age ?? ''} onChange={(e) => setEditData({ ...editData, age: e.target.value })} />
                            </div>
                            <div>
                                <label>Gender</label>
                                <select className="input" value={editData.gender || 'male'} onChange={(e) => setEditData({ ...editData, gender: e.target.value })}>
                                    <option value="male">Male</option>
                                    <option value="female">Female</option>
                                    <option value="other">Other</option>
                                </select>
                            </div>
                        </div>
                        <label>Mobile</label>
                        <input className="input" value={editData.mobile || ''} onChange={(e) => setEditData({ ...editData, mobile: e.target.value })} />
                        <label>Role</label>
                        <select className="input" value={editData.role} onChange={(e) => setEditData({ ...editData, role: e.target.value })}>
                            <option value="user">User</option>
                            <option value="mentor">Mentor</option>
                            <option value="admin">Admin</option>
                        </select>
                        {editData.role === 'user' && (
                            <>
                                <label>Assigned Mentor</label>
                                <select className="input" value={editData.mentor_id || ''} onChange={(e) => setEditData({ ...editData, mentor_id: e.target.value })}>
                                    <option value="">Unassigned</option>
                                    {mentors.map((m) => (
                                        <option key={m._id} value={m._id}>{m.name}</option>
                                    ))}
                                </select>
                            </>
                        )}
                        <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                            <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleSaveUserEdit}>Save Changes</button>
                            <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => { setSelectedUser(null); setEditData(null); }}>Cancel</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminPanel;
