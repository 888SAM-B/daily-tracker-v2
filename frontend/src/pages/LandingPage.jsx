import React from 'react';
import { useNavigate } from 'react-router-dom';
import { User, BookOpen, Shield, UserPlus, Sparkles } from 'lucide-react';

const roles = [
    { label: 'User',   role: 'user',   Icon: User,     color: '#1A3263', desc: 'Set custom goals, pick templates & track daily streaks' },
    { label: 'Mentor', role: 'mentor', Icon: BookOpen, color: '#6b4a2e', desc: 'Monitor assigned mentees, review logs & export reports' },
    { label: 'Admin',  role: 'admin',  Icon: Shield,   color: '#3d2e6b', desc: 'Assign mentors, manage templates & view all reports' },
];

const LandingPage = () => {
    const navigate = useNavigate();

    return (
        <div className="landing">
            <div className="landing__hero">
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.28)', color: '#fff', padding: '6px 16px', borderRadius: '999px', fontSize: '13px', fontWeight: 600, marginBottom: '20px' }}>
                    <Sparkles size={14} color="#FAB95B" /> Flexible Habits &bull; Optional Mentorship
                </div>
                <h1 className="landing__title">Daily Tracker</h1>
                <p className="landing__subtitle">
                    Create your own goals, start from ready-made templates, and build unstoppable daily streaks.
                </p>

                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '28px', flexWrap: 'wrap' }}>
                    <button
                        className="btn btn-accent"
                        style={{ padding: '14px 28px', fontSize: '15px' }}
                        onClick={() => navigate('/signup')}
                    >
                        <UserPlus size={18} /> Create Free Account
                    </button>
                    <button
                        className="btn"
                        style={{ padding: '14px 28px', fontSize: '15px', background: 'rgba(255,255,255,0.14)', color: 'white', border: '1px solid rgba(255,255,255,0.35)' }}
                        onClick={() => navigate('/login')}
                    >
                        Sign In &rarr;
                    </button>
                </div>
            </div>

            <div className="roles-grid" style={{ maxWidth: '780px' }}>
                {roles.map(({ label, role, Icon, color, desc }) => (
                    <button
                        key={role}
                        className="role-card"
                        onClick={() => navigate(`/login?role=${role}`)}
                        id={`role-${role}`}
                    >
                        <div className="role-card__icon" style={{ background: color }}>
                            <Icon size={24} />
                        </div>
                        <span className="role-card__name">{label}</span>
                        <span className="role-card__desc">{desc}</span>
                        <span className="role-card__btn">Login &rarr;</span>
                    </button>
                ))}
            </div>

            <p className="landing__footer">
                Daily Tracker &bull; Self-Tracking &amp; Mentorship Platform
            </p>
        </div>
    );
};

export default LandingPage;
