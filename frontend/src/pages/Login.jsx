import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { User, BookOpen, Shield, ArrowLeft } from 'lucide-react';

const roleLabels = {
    user:   { label: 'User',   Icon: User,     color: '#1A3263' },
    mentor: { label: 'Mentor', Icon: BookOpen, color: '#6b4a2e' },
    admin:  { label: 'Admin',  Icon: Shield,   color: '#3d2e6b' },
};

const Login = () => {
    const [email, setEmail]       = useState('');
    const [password, setPassword] = useState('');
    const [error, setError]       = useState('');
    const [submitting, setSubmitting] = useState(false);
    const { login, logout }       = useAuth();
    const navigate                = useNavigate();
    const [searchParams]          = useSearchParams();
    const roleParam               = searchParams.get('role');
    const roleInfo                = roleParam && roleLabels[roleParam] ? roleLabels[roleParam] : null;
    const Icon                    = roleInfo ? roleInfo.Icon : User;
    const accentColor             = roleInfo ? roleInfo.color : '#1A3263';

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);
        try {
            const userData = await login(email, password);
            if (roleInfo && userData.role !== roleParam) {
                logout();
                setError(`Access denied. This portal is for ${roleInfo.label}s only.`);
                setSubmitting(false);
                return;
            }
            navigate('/dashboard');
        } catch (err) {
            setError(err.response?.data?.message || 'Invalid email or password');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-card">
                <Link to="/" className="login-back">
                    <ArrowLeft size={16} /> Back to Home
                </Link>

                <div className="login-role-badge">
                    <div className="login-role-badge__icon" style={{ background: accentColor }}>
                        <Icon size={30} />
                    </div>
                    <h2 style={{ color: accentColor, fontSize: '24px', fontWeight: '800' }}>
                        {roleInfo ? `${roleInfo.label} Login` : 'Sign In'}
                    </h2>
                    <p style={{ color: '#64748b', fontSize: '14px', marginTop: '4px' }}>
                        Continue tracking your daily progress
                    </p>
                </div>

                <form onSubmit={handleSubmit}>
                    <label>Email</label>
                    <input
                        id="login-email"
                        type="email"
                        placeholder="you@example.com"
                        className="input"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                    />

                    <label>Password</label>
                    <input
                        id="login-password"
                        type="password"
                        placeholder="Enter your password"
                        className="input"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />

                    {error && <div className="login-error">{error}</div>}

                    <button
                        id="login-submit"
                        type="submit"
                        disabled={submitting}
                        className="btn btn-primary"
                        style={{ width: '100%', padding: '14px', fontSize: '15px', marginTop: '6px', background: accentColor }}
                    >
                        {submitting ? 'Signing in...' : 'Sign In'}
                    </button>
                </form>

                {(!roleParam || roleParam === 'user') && (
                    <p style={{ textAlign: 'center', marginTop: '20px', fontSize: '14px', color: '#64748b' }}>
                        New here?{' '}
                        <Link to="/signup" style={{ color: '#1A3263', fontWeight: '700', textDecoration: 'none' }}>
                            Create an account
                        </Link>
                    </p>
                )}
            </div>
        </div>
    );
};

export default Login;
