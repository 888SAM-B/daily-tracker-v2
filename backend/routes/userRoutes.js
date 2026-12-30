const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Habit = require('../models/Habit');
const DailyEntry = require('../models/DailyEntry');
const Comment = require('../models/Comment');
const { protect, authorize } = require('../middleware/auth');

// @route   GET /api/users
// @desc    Admin: all users (supports ?role= and ?mentorId=<id|unassigned>)
//          Mentor: only users assigned to them
router.get('/', protect, authorize('mentor', 'admin'), async (req, res) => {
    try {
        const query = {};

        if (req.user.role === 'mentor') {
            query.role = 'user';
            query.mentor_id = req.user._id;
        } else {
            if (req.query.role && ['user', 'mentor', 'admin'].includes(req.query.role)) {
                query.role = req.query.role;
            }
            if (req.query.mentorId === 'unassigned') {
                query.role = 'user';
                query.mentor_id = null;
            } else if (req.query.mentorId) {
                query.mentor_id = req.query.mentorId;
            }
        }

        const users = await User.find(query)
            .select('-password')
            .populate('mentor_id', 'name email')
            .sort({ created_at: -1 });

        return res.json(users);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   GET /api/users/mentors
// @desc    Get all mentors with their assigned mentee counts (Admin only)
router.get('/mentors', protect, authorize('admin'), async (_req, res) => {
    try {
        const mentors = await User.find({ role: 'mentor' }).select('-password').sort({ name: 1 });
        const counts = await User.aggregate([
            { $match: { role: 'user', mentor_id: { $ne: null } } },
            { $group: { _id: '$mentor_id', count: { $sum: 1 } } }
        ]);
        const countMap = {};
        counts.forEach((c) => {
            countMap[String(c._id)] = c.count;
        });

        return res.json(mentors.map((m) => ({
            ...m.toObject(),
            menteeCount: countMap[String(m._id)] || 0
        })));
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   POST /api/users
// @desc    Admin creates a user with any valid role (user, mentor, admin)
router.post('/', protect, authorize('admin'), async (req, res) => {
    try {
        const { name, email, password, role = 'user', age, gender, mobile, mentor_id } = req.body;
        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Name, email, and password are required' });
        }
        if (!['user', 'mentor', 'admin'].includes(role)) {
            return res.status(400).json({ message: 'Invalid role. Allowed roles: user, mentor, admin' });
        }

        const normalizedEmail = String(email).trim().toLowerCase();
        const existing = await User.findOne({ email: normalizedEmail });
        if (existing) {
            return res.status(400).json({ message: 'An account with this email already exists' });
        }

        let validMentorId = null;
        if (role === 'user' && mentor_id) {
            const mentor = await User.findOne({ _id: mentor_id, role: 'mentor' });
            if (!mentor) return res.status(400).json({ message: 'Selected mentor does not exist' });
            validMentorId = mentor._id;
        }

        const user = await User.create({
            name: String(name).trim(),
            email: normalizedEmail,
            password,
            role,
            age: age ? Number(age) : undefined,
            gender: gender || undefined,
            mobile: mobile ? String(mobile).trim() : undefined,
            mentor_id: validMentorId,
            program: {
                mode: 'continuous',
                title: 'Daily Tracker',
                startDate: new Date().toISOString().split('T')[0],
                durationDays: null
            }
        });

        const safe = await User.findById(user._id).select('-password').populate('mentor_id', 'name email');
        return res.status(201).json(safe);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   PUT /api/users/assign
// @desc    Admin assigns/unassigns a Mentor to a user
router.put('/assign', protect, authorize('admin'), async (req, res) => {
    try {
        const { userId, mentorId } = req.body;
        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found' });

        if (user.role !== 'user') {
            return res.status(400).json({ message: 'Mentors can only be assigned to standard users' });
        }

        if (mentorId) {
            const mentor = await User.findOne({ _id: mentorId, role: 'mentor' });
            if (!mentor) return res.status(400).json({ message: 'Selected mentor not found or invalid role' });
            user.mentor_id = mentor._id;
        } else {
            user.mentor_id = null;
        }

        await user.save();
        const populated = await User.findById(user._id).select('-password').populate('mentor_id', 'name email');
        return res.json(populated);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   PUT /api/users/:id
// @desc    Admin updates user details or role
router.put('/:id', protect, authorize('admin'), async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const { name, email, role, age, gender, mobile, mentor_id } = req.body;

        if (name !== undefined) user.name = String(name).trim();
        if (email !== undefined) {
            const normalizedEmail = String(email).trim().toLowerCase();
            if (normalizedEmail !== user.email) {
                const duplicate = await User.findOne({ email: normalizedEmail, _id: { $ne: user._id } });
                if (duplicate) return res.status(400).json({ message: 'Email already in use' });
                user.email = normalizedEmail;
            }
        }
        if (age !== undefined) user.age = age === '' ? undefined : Number(age);
        if (gender !== undefined) user.gender = gender || undefined;
        if (mobile !== undefined) user.mobile = String(mobile).trim();

        const previousRole = user.role;
        if (role && ['user', 'mentor', 'admin'].includes(role) && role !== user.role) {
            if (user.role === 'admin' && role !== 'admin') {
                const adminCount = await User.countDocuments({ role: 'admin' });
                if (adminCount <= 1) {
                    return res.status(400).json({ message: 'Cannot demote the last admin account' });
                }
            }
            user.role = role;

            // If demoted from mentor, clear mentor_id on users previously assigned to them
            if (previousRole === 'mentor' && role !== 'mentor') {
                await User.updateMany({ mentor_id: user._id }, { mentor_id: null });
            }
            // If promoted away from user, clear their own mentor_id
            if (role !== 'user') {
                user.mentor_id = null;
            }
        }

        if (mentor_id !== undefined && user.role === 'user') {
            if (mentor_id) {
                const mentor = await User.findOne({ _id: mentor_id, role: 'mentor' });
                if (!mentor) return res.status(400).json({ message: 'Selected mentor not found' });
                user.mentor_id = mentor._id;
            } else {
                user.mentor_id = null;
            }
        }

        await user.save();
        const populated = await User.findById(user._id).select('-password').populate('mentor_id', 'name email');
        return res.json(populated);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   DELETE /api/users/:id
// @desc    Admin deletes a user (clears mentor references if deleting a mentor)
router.delete('/:id', protect, authorize('admin'), async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        if (String(user._id) === String(req.user._id)) {
            return res.status(400).json({ message: 'You cannot delete your own account' });
        }
        if (user.role === 'admin') {
            return res.status(403).json({ message: 'Admin accounts cannot be deleted' });
        }

        if (user.role === 'mentor') {
            await User.updateMany({ mentor_id: user._id }, { mentor_id: null });
        }

        const userEntries = await DailyEntry.find({ user_id: user._id }).select('_id');
        const entryIds = userEntries.map((e) => e._id);
        if (entryIds.length > 0) {
            await Comment.deleteMany({ entry_id: { $in: entryIds } });
        }
        await DailyEntry.deleteMany({ user_id: user._id });
        await Habit.deleteMany({ user_id: user._id });
        await User.findByIdAndDelete(user._id);

        return res.json({ message: 'User and related records removed' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

module.exports = router;
