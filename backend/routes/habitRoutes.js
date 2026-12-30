const express = require('express');
const router = express.Router();
const Habit = require('../models/Habit');
const User = require('../models/User');
const { protect, authorize, canAccessUser } = require('../middleware/auth');

// @route   GET /api/habits
// @desc    Get current user's habits
router.get('/', protect, async (req, res) => {
    try {
        const filter = { user_id: req.user._id };
        if (req.query.includeArchived !== 'true') {
            filter.is_active = true;
        }
        const habits = await Habit.find(filter).sort({ order: 1, created_at: 1 });
        return res.json(habits);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   GET /api/habits/user/:userId
// @desc    Get a specific user's habits (owner, assigned mentor, or admin)
router.get('/user/:userId', protect, authorize('user', 'mentor', 'admin'), async (req, res) => {
    try {
        const target = await User.findById(req.params.userId).select('_id mentor_id');
        if (!target) return res.status(404).json({ message: 'User not found' });
        if (!canAccessUser(req.user, target)) {
            return res.status(403).json({ message: 'Not authorized to view this user\'s habits' });
        }

        const filter = { user_id: target._id };
        if (req.query.includeArchived !== 'true') {
            filter.is_active = true;
        }
        const habits = await Habit.find(filter).sort({ order: 1, created_at: 1 });
        return res.json(habits);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   POST /api/habits
// @desc    Create a habit (for self, or mentor/admin for an assigned user)
router.post('/', protect, async (req, res) => {
    try {
        const { user_id, title, category, type, target, unit, comparison, points } = req.body;
        if (!title || !String(title).trim()) {
            return res.status(400).json({ message: 'Habit title is required' });
        }

        let ownerId = req.user._id;
        let source = 'custom';

        if (user_id && String(user_id) !== String(req.user._id)) {
            const targetUser = await User.findById(user_id).select('_id mentor_id');
            if (!targetUser) return res.status(404).json({ message: 'Target user not found' });
            if (!canAccessUser(req.user, targetUser)) {
                return res.status(403).json({ message: 'Not authorized to assign habits to this user' });
            }
            ownerId = targetUser._id;
            source = req.user.role === 'mentor' ? 'mentor' : 'custom';
        }

        const cleanType = ['boolean', 'number', 'time', 'rating', 'text'].includes(type) ? type : 'boolean';
        const cleanComparison = ['gte', 'lte', 'eq', 'info'].includes(comparison)
            ? comparison
            : (cleanType === 'text' ? 'info' : cleanType === 'boolean' ? 'eq' : 'gte');

        const count = await Habit.countDocuments({ user_id: ownerId, is_active: true });

        const habit = await Habit.create({
            user_id: ownerId,
            title: String(title).trim(),
            category: category ? String(category).trim() : 'General',
            type: cleanType,
            target: target !== undefined && target !== '' ? target : (cleanType === 'boolean' ? true : null),
            unit: unit ? String(unit).trim() : '',
            comparison: cleanComparison,
            points: cleanComparison === 'info' ? 0 : (Number.isFinite(Number(points)) ? Math.max(0, Number(points)) : 10),
            order: count,
            source,
            created_by: req.user._id,
            is_active: true
        });

        return res.status(201).json(habit);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   PUT /api/habits/:id
// @desc    Update or restore a habit
router.put('/:id', protect, async (req, res) => {
    try {
        const habit = await Habit.findById(req.params.id);
        if (!habit) return res.status(404).json({ message: 'Habit not found' });

        const owner = await User.findById(habit.user_id).select('_id mentor_id');
        if (!canAccessUser(req.user, owner)) {
            return res.status(403).json({ message: 'Not authorized to edit this habit' });
        }

        const { title, category, type, target, unit, comparison, points, is_active, order } = req.body;
        if (title !== undefined) habit.title = String(title).trim();
        if (category !== undefined) habit.category = String(category).trim();
        if (type !== undefined && ['boolean', 'number', 'time', 'rating', 'text'].includes(type)) {
            habit.type = type;
        }
        if (target !== undefined) habit.target = target === '' ? null : target;
        if (unit !== undefined) habit.unit = String(unit).trim();
        if (comparison !== undefined && ['gte', 'lte', 'eq', 'info'].includes(comparison)) {
            habit.comparison = comparison;
        }
        if (points !== undefined && Number.isFinite(Number(points))) {
            habit.points = Math.max(0, Number(points));
        }
        if (habit.comparison === 'info') {
            habit.points = 0;
        }
        if (is_active !== undefined) habit.is_active = Boolean(is_active);
        if (order !== undefined && Number.isFinite(Number(order))) habit.order = Number(order);

        await habit.save();
        return res.json(habit);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   DELETE /api/habits/:id
// @desc    Archive (default) or permanently delete (?hard=true) a habit
router.delete('/:id', protect, async (req, res) => {
    try {
        const habit = await Habit.findById(req.params.id);
        if (!habit) return res.status(404).json({ message: 'Habit not found' });

        const owner = await User.findById(habit.user_id).select('_id mentor_id');
        if (!canAccessUser(req.user, owner)) {
            return res.status(403).json({ message: 'Not authorized to delete this habit' });
        }

        if (req.query.hard === 'true') {
            await Habit.findByIdAndDelete(habit._id);
            return res.json({ message: 'Habit deleted permanently' });
        }

        habit.is_active = false;
        await habit.save();
        return res.json({ message: 'Habit archived', habit });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

module.exports = router;
