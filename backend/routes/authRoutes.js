const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const signToken = (userId) =>
    jwt.sign({ id: userId }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '30d'
    });

const sanitizeUser = (user) => ({
    id: user._id,
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    age: user.age,
    gender: user.gender,
    mobile: user.mobile,
    mentor_id: user.mentor_id || null,
    program: user.program || { mode: 'continuous', title: 'Daily Tracker', startDate: null, durationDays: null },
    active_template_id: user.active_template_id || null
});

// @route   POST /api/auth/register
// @desc    Public self-signup — ALWAYS assigns role 'user'
router.post('/register', async (req, res) => {
    try {
        const { name, email, password, age, gender, mobile } = req.body;
        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Name, email, and password are required' });
        }
        if (String(password).length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters' });
        }

        const normalizedEmail = String(email).trim().toLowerCase();
        const existing = await User.findOne({ email: normalizedEmail });
        if (existing) {
            return res.status(400).json({ message: 'An account with this email already exists' });
        }

        const user = new User({
            name: String(name).trim(),
            email: normalizedEmail,
            password,
            role: 'user', // Strictly enforced for public registration
            age: age ? Number(age) : undefined,
            gender: gender || undefined,
            mobile: mobile ? String(mobile).trim() : undefined,
            program: {
                mode: 'continuous',
                title: 'Daily Tracker',
                startDate: new Date().toISOString().split('T')[0],
                durationDays: null
            }
        });

        await user.save();
        const token = signToken(user._id);

        return res.status(201).json({
            token,
            user: sanitizeUser(user)
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   POST /api/auth/login
// @desc    Authenticate user & get token
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        const normalizedEmail = String(email).trim().toLowerCase();
        const user = await User.findOne({ email: normalizedEmail }).populate('mentor_id', 'name email');

        if (!user || !(await user.comparePassword(password))) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        const token = signToken(user._id);
        return res.json({
            token,
            user: sanitizeUser(user)
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   GET /api/auth/me
// @desc    Get currently authenticated user profile
router.get('/me', protect, async (req, res) => {
    try {
        const user = await User.findById(req.user._id)
            .select('-password')
            .populate('mentor_id', 'name email');
        if (!user) return res.status(404).json({ message: 'User not found' });
        return res.json(sanitizeUser(user));
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   PUT /api/auth/me/program
// @desc    Update current user's program mode (continuous vs timed challenge)
router.put('/me/program', protect, async (req, res) => {
    try {
        const { mode, title, startDate, durationDays } = req.body;
        const user = await User.findById(req.user._id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const cleanMode = mode === 'challenge' ? 'challenge' : 'continuous';
        const parsedDays = cleanMode === 'challenge' ? Math.max(1, parseInt(durationDays, 10) || 28) : null;

        user.program = {
            mode: cleanMode,
            title: title ? String(title).trim() : (cleanMode === 'challenge' ? `${parsedDays}-Day Challenge` : 'Daily Tracker'),
            startDate: startDate || user.program?.startDate || new Date().toISOString().split('T')[0],
            durationDays: parsedDays
        };

        await user.save();
        const updated = await User.findById(user._id).select('-password').populate('mentor_id', 'name email');
        return res.json(sanitizeUser(updated));
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

module.exports = router;
