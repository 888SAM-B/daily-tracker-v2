import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { UserPlus, ArrowLeft } from 'lucide-react';

const Signup = () => {
    const [form, setForm] = useState({
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
        age: '',
        gender: 'male',
        mobile: ''
    });
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const { register } = useAuth();
    const navigate = useNavigate();

    const handleChange = (e) => {
        setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (form.password.length < 6) {
            setError('Password must be at least 6 characters.');
            return;
        }
        if (form.password !== form.confirmPassword) {
            setError('Passwords do not match.');
            return;
        }
        setSubmitting(true);
        try {
            await register({
                name: form.name,
                email: form.email,
                password: form.password,
                age: form.age || undefined,
                gender: form.gender,
                mobile: form.mobile || undefined
            });
            navigate('/dashboard/user');
        } catch (err) {
            setError(err.response?.data?.message || 'Unable to create account');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-card" style={{ maxWidth: '480px', padding: '40px 34px' }}>
                <Link to="/" className="login-back">
                    <ArrowLeft size={16} /> Back to Home
                </Link>

                <div className="login-role-badge" style={{ marginBottom: '24px' }}>
                    <div className="login-role-badge__icon" style={{ background: '#1A3263' }}>
                        <UserPlus size={28} />
                    </div>
                    <h2 style={{ fontSize: '24px', fontWeight: '800' }}>Create Your Account</h2>
                    <p style={{ color: '#64748b', fontSize: '14px', marginTop: '4px' }}>
                        Start tracking custom habits or pick a ready-made template
                    </p>
                </div>

                <form onSubmit={handleSubmit}>
                    <label>Full Name *</label>
                    <input
                        name="name"
                        placeholder="Your name"
                        className="input"
                        value={form.name}
                        onChange={handleChange}
                        required
                    />

                    <label>Email *</label>
                    <input
                        name="email"
                        type="email"
                        placeholder="you@example.com"
                        className="input"
                        value={form.email}
                        onChange={handleChange}
                        required
                    />

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        <div>
                            <label>Password *</label>
                            <input
                                name="password"
                                type="password"
                                placeholder="Min 6 chars"
                                className="input"
                                value={form.password}
                                onChange={handleChange}
                                required
                            />
                        </div>
                        <div>
                            <label>Confirm Password *</label>
                            <input
                                name="confirmPassword"
                                type="password"
                                placeholder="Repeat password"
                                className="input"
                                value={form.confirmPassword}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        <div>
                            <label>Age</label>
                            <input
                                name="age"
                                type="number"
                                min="1"
                                max="120"
                                placeholder="Optional"
                                className="input"
                                value={form.age}
                                onChange={handleChange}
                            />
                        </div>
                        <div>
                            <label>Gender</label>
                            <select name="gender" className="input" value={form.gender} onChange={handleChange}>
                                <option value="male">Male</option>
                                <option value="female">Female</option>
                                <option value="other">Other</option>
                            </select>
                        </div>
                    </div>

                    <label>Mobile Number</label>
                    <input
                        name="mobile"
                        placeholder="Optional"
                        className="input"
                        value={form.mobile}
                        onChange={handleChange}
                    />

                    {error && <div className="login-error">{error}</div>}

                    <button
                        type="submit"
                        disabled={submitting}
                        className="btn btn-primary"
                        style={{ width: '100%', padding: '14px', fontSize: '15px' }}
                    >
                        {submitting ? 'Creating account...' : 'Sign Up & Start Tracking'}
                    </button>
                </form>

                <p style={{ textAlign: 'center', marginTop: '18px', fontSize: '14px', color: '#64748b' }}>
                    Already have an account?{' '}
                    <Link to="/login?role=user" style={{ color: '#1A3263', fontWeight: '700', textDecoration: 'none' }}>
                        Sign In
                    </Link>
                </p>
            </div>
        </div>
    );
};

export default Signup;
