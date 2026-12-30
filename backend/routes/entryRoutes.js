const express = require('express');
const router = express.Router();
const DailyEntry = require('../models/DailyEntry');
const Habit = require('../models/Habit');
const Comment = require('../models/Comment');
const User = require('../models/User');
const { protect, authorize, canAccessUser } = require('../middleware/auth');
const { scoreEntry, calculateStreaks } = require('../utils/habitScorer');

// @route   POST /api/entries
// @desc    Submit or update a daily entry (auto-scored from user's active habits)
router.post('/', protect, async (req, res) => {
    try {
        const { date, values = {}, note = '', mood = null } = req.body;
        if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return res.status(400).json({ message: 'Valid date (YYYY-MM-DD) is required' });
        }

        const habits = await Habit.find({ user_id: req.user._id, is_active: true }).sort({ order: 1, created_at: 1 });
        if (habits.length === 0) {
            return res.status(400).json({ message: 'Please add at least one habit or pick a starter template first' });
        }

        // Accept either an object map { [habitId]: value } or array [{ habit_id, value }]
        const valueMap = {};
        if (Array.isArray(values)) {
            values.forEach((item) => {
                if (item && item.habit_id) valueMap[String(item.habit_id)] = item.value;
            });
        } else if (values && typeof values === 'object') {
            Object.entries(values).forEach(([k, v]) => {
                valueMap[String(k)] = v;
            });
        }

        const scored = scoreEntry(habits, valueMap);
        const cleanMood = mood !== null && mood !== '' && Number.isFinite(Number(mood))
            ? Math.max(1, Math.min(5, Number(mood)))
            : null;

        let entry = await DailyEntry.findOne({ user_id: req.user._id, date });

        if (entry) {
            entry.responses = scored.responses;
            entry.note = String(note || '').trim();
            entry.mood = cleanMood;
            entry.autoScore = scored.autoScore;
            if (!entry.isOverridden) {
                entry.finalScore = scored.autoScore;
            }
            entry.earnedPoints = scored.earnedPoints;
            entry.maxPoints = scored.maxPoints;
            entry.completedCount = scored.completedCount;
            entry.scorableCount = scored.scorableCount;
            entry.updated_at = new Date();
            await entry.save();
            return res.json(entry);
        }

        entry = await DailyEntry.create({
            user_id: req.user._id,
            date,
            responses: scored.responses,
            note: String(note || '').trim(),
            mood: cleanMood,
            autoScore: scored.autoScore,
            finalScore: scored.autoScore,
            earnedPoints: scored.earnedPoints,
            maxPoints: scored.maxPoints,
            completedCount: scored.completedCount,
            scorableCount: scored.scorableCount,
            isOverridden: false,
            status: 'logged'
        });

        return res.status(201).json(entry);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   GET /api/entries/history
// @desc    Get current user's entry history + summary stats & streaks
router.get('/history', protect, async (req, res) => {
    try {
        const filter = { user_id: req.user._id };
        if (req.query.from || req.query.to) {
            filter.date = {};
            if (req.query.from) filter.date.$gte = req.query.from;
            if (req.query.to) filter.date.$lte = req.query.to;
        }

        const entries = await DailyEntry.find(filter)
            .sort({ date: -1 })
            .populate('reviewed_by', 'name role');

        const totalEntries = entries.length;
        const avgScore = totalEntries
            ? Math.round(entries.reduce((sum, e) => sum + (e.finalScore ?? e.autoScore ?? 0), 0) / totalEntries)
            : 0;
        const bestScore = totalEntries
            ? Math.max(...entries.map((e) => e.finalScore ?? e.autoScore ?? 0))
            : 0;

        const { currentStreak, longestStreak } = calculateStreaks(entries);

        // Habit-wise consistency
        const habitMap = {};
        entries.forEach((entry) => {
            (entry.responses || []).forEach((r) => {
                if (r.comparison === 'info') return;
                const key = r.title;
                if (!habitMap[key]) habitMap[key] = { title: key, met: 0, total: 0 };
                habitMap[key].total += 1;
                if (r.met) habitMap[key].met += 1;
            });
        });

        const habitStats = Object.values(habitMap)
            .map((h) => ({
                ...h,
                completionRate: h.total ? Math.round((h.met / h.total) * 100) : 0
            }))
            .sort((a, b) => b.completionRate - a.completionRate);

        return res.json({
            entries,
            stats: {
                totalEntries,
                avgScore,
                bestScore,
                currentStreak,
                longestStreak,
                reviewedCount: entries.filter((e) => e.status === 'reviewed').length,
                habitStats
            }
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   GET /api/entries/date/:date
// @desc    Get current user's entry + comments for a specific date
router.get('/date/:date', protect, async (req, res) => {
    try {
        const entry = await DailyEntry.findOne({
            user_id: req.user._id,
            date: req.params.date
        }).populate('reviewed_by', 'name role');

        if (!entry) return res.json(null);

        const comments = await Comment.find({ entry_id: entry._id })
            .populate('user_id', 'name role')
            .sort({ created_at: 1 });

        return res.json({ ...entry.toObject(), comments });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   GET /api/entries/user/:userId
// @desc    Get a specific user's entries (strictly scoped for mentors)
router.get('/user/:userId', protect, authorize('mentor', 'admin'), async (req, res) => {
    try {
        const target = await User.findById(req.params.userId).select('_id mentor_id name email');
        if (!target) return res.status(404).json({ message: 'User not found' });
        if (!canAccessUser(req.user, target)) {
            return res.status(403).json({ message: 'Not authorized to view this user\'s entries' });
        }

        const filter = { user_id: target._id };
        if (req.query.from || req.query.to) {
            filter.date = {};
            if (req.query.from) filter.date.$gte = req.query.from;
            if (req.query.to) filter.date.$lte = req.query.to;
        }

        const entries = await DailyEntry.find(filter)
            .sort({ date: -1 })
            .populate('reviewed_by', 'name role');

        const { currentStreak, longestStreak } = calculateStreaks(entries);
        const avgScore = entries.length
            ? Math.round(entries.reduce((sum, e) => sum + (e.finalScore ?? e.autoScore ?? 0), 0) / entries.length)
            : 0;

        // Attach comments for these entries in one query
        const entryIds = entries.map((e) => e._id);
        const comments = await Comment.find({ entry_id: { $in: entryIds } })
            .populate('user_id', 'name role')
            .sort({ created_at: 1 });

        const commentsByEntry = {};
        comments.forEach((c) => {
            const key = String(c.entry_id);
            if (!commentsByEntry[key]) commentsByEntry[key] = [];
            commentsByEntry[key].push(c);
        });

        const enriched = entries.map((e) => ({
            ...e.toObject(),
            comments: commentsByEntry[String(e._id)] || []
        }));

        return res.json({
            entries: enriched,
            stats: {
                totalEntries: entries.length,
                avgScore,
                currentStreak,
                longestStreak,
                reviewedCount: entries.filter((e) => e.status === 'reviewed').length,
                needsAttentionCount: entries.filter((e) => e.status === 'needs_attention').length
            }
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   PUT /api/entries/review/:id
// @desc    Mentor (assigned only) or Admin reviews an entry and optionally overrides score
router.put('/review/:id', protect, authorize('mentor', 'admin'), async (req, res) => {
    try {
        const entry = await DailyEntry.findById(req.params.id);
        if (!entry) return res.status(404).json({ message: 'Entry not found' });

        const owner = await User.findById(entry.user_id).select('_id mentor_id');
        if (!canAccessUser(req.user, owner)) {
            return res.status(403).json({ message: 'Not authorized to review this entry' });
        }

        const { overrideScore, resetOverride, status, feedback } = req.body;

        if (resetOverride) {
            entry.isOverridden = false;
            entry.finalScore = entry.autoScore;
        } else if (overrideScore !== undefined && overrideScore !== null && overrideScore !== '') {
            const num = Math.max(0, Math.min(100, Math.round(Number(overrideScore))));
            if (!Number.isNaN(num)) {
                entry.finalScore = num;
                entry.isOverridden = true;
            }
        }

        entry.status = ['reviewed', 'needs_attention', 'logged'].includes(status) ? status : 'reviewed';
        entry.reviewed_by = req.user._id;
        entry.reviewed_at = new Date();
        await entry.save();

        if (feedback && String(feedback).trim()) {
            await Comment.create({
                entry_id: entry._id,
                user_id: req.user._id,
                role: req.user.role,
                message: String(feedback).trim()
            });
        }

        const populated = await DailyEntry.findById(entry._id).populate('reviewed_by', 'name role');
        const comments = await Comment.find({ entry_id: entry._id })
            .populate('user_id', 'name role')
            .sort({ created_at: 1 });

        return res.json({ ...populated.toObject(), comments });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   POST /api/entries/comment
// @desc    Add a comment to an entry (owner, assigned mentor, or admin)
router.post('/comment', protect, async (req, res) => {
    try {
        const { entry_id, message } = req.body;
        if (!entry_id || !message || !String(message).trim()) {
            return res.status(400).json({ message: 'Entry ID and message are required' });
        }

        const entry = await DailyEntry.findById(entry_id);
        if (!entry) return res.status(404).json({ message: 'Entry not found' });

        const owner = await User.findById(entry.user_id).select('_id mentor_id');
        if (!canAccessUser(req.user, owner)) {
            return res.status(403).json({ message: 'Not authorized to comment on this entry' });
        }

        const comment = await Comment.create({
            entry_id: entry._id,
            user_id: req.user._id,
            role: req.user.role,
            message: String(message).trim()
        });

        const populated = await Comment.findById(comment._id).populate('user_id', 'name role');
        return res.status(201).json(populated);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   GET /api/entries/comments/:entryId
// @desc    Get comments for an entry (owner, assigned mentor, or admin)
router.get('/comments/:entryId', protect, async (req, res) => {
    try {
        const entry = await DailyEntry.findById(req.params.entryId);
        if (!entry) return res.status(404).json({ message: 'Entry not found' });

        const owner = await User.findById(entry.user_id).select('_id mentor_id');
        if (!canAccessUser(req.user, owner)) {
            return res.status(403).json({ message: 'Not authorized to view these comments' });
        }

        const comments = await Comment.find({ entry_id: entry._id })
            .populate('user_id', 'name role')
            .sort({ created_at: 1 });
        return res.json(comments);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

module.exports = router;
