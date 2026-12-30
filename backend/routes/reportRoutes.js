const express = require('express');
const router = express.Router();
const User = require('../models/User');
const DailyEntry = require('../models/DailyEntry');
const Habit = require('../models/Habit');
const { protect, authorize } = require('../middleware/auth');
const { calculateStreaks } = require('../utils/habitScorer');

const escapeCsv = (val) => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
};

const buildReportData = async (req) => {
    const { from, to, mentorId, userId, status } = req.query;

    const userFilter = { role: 'user' };
    if (req.user.role === 'mentor') {
        userFilter.mentor_id = req.user._id;
    } else if (req.user.role === 'admin') {
        if (mentorId === 'unassigned') {
            userFilter.mentor_id = null;
        } else if (mentorId && mentorId !== 'all') {
            userFilter.mentor_id = mentorId;
        }
    }

    if (userId && userId !== 'all') {
        userFilter._id = userId;
    }

    const users = await User.find(userFilter)
        .select('-password')
        .populate('mentor_id', 'name email')
        .sort({ name: 1 });

    const userIds = users.map((u) => u._id);
    const userMap = {};
    users.forEach((u) => {
        userMap[String(u._id)] = u;
    });

    const entryFilter = { user_id: { $in: userIds } };
    if (from || to) {
        entryFilter.date = {};
        if (from) entryFilter.date.$gte = from;
        if (to) entryFilter.date.$lte = to;
    }
    if (status && ['logged', 'reviewed', 'needs_attention'].includes(status)) {
        entryFilter.status = status;
    }

    const entries = await DailyEntry.find(entryFilter)
        .populate('reviewed_by', 'name role')
        .sort({ date: -1 });

    const habitCounts = await Habit.aggregate([
        { $match: { user_id: { $in: userIds }, is_active: true } },
        { $group: { _id: '$user_id', count: { $sum: 1 } } }
    ]);
    const habitCountMap = {};
    habitCounts.forEach((h) => {
        habitCountMap[String(h._id)] = h.count;
    });

    // Group entries per user
    const entriesByUser = {};
    entries.forEach((e) => {
        const key = String(e.user_id);
        if (!entriesByUser[key]) entriesByUser[key] = [];
        entriesByUser[key].push(e);
    });

    const userRows = users.map((u) => {
        const uEntries = entriesByUser[String(u._id)] || [];
        const totalEntries = uEntries.length;
        const avgScore = totalEntries
            ? Math.round(uEntries.reduce((sum, e) => sum + (e.finalScore ?? e.autoScore ?? 0), 0) / totalEntries)
            : 0;
        const bestScore = totalEntries
            ? Math.max(...uEntries.map((e) => e.finalScore ?? e.autoScore ?? 0))
            : 0;
        const reviewedCount = uEntries.filter((e) => e.status === 'reviewed').length;
        const needsAttentionCount = uEntries.filter((e) => e.status === 'needs_attention').length;
        const { currentStreak, longestStreak } = calculateStreaks(uEntries);
        const lastLoggedDate = uEntries.length > 0 ? uEntries[0].date : null;

        return {
            _id: u._id,
            name: u.name,
            email: u.email,
            mobile: u.mobile || '',
            mentor: u.mentor_id ? { _id: u.mentor_id._id, name: u.mentor_id.name, email: u.mentor_id.email } : null,
            program: u.program,
            activeHabits: habitCountMap[String(u._id)] || 0,
            totalEntries,
            avgScore,
            bestScore,
            reviewedCount,
            needsAttentionCount,
            currentStreak,
            longestStreak,
            lastLoggedDate
        };
    });

    // Daily trend (average score & entry count per date)
    const dayMap = {};
    entries.forEach((e) => {
        if (!dayMap[e.date]) dayMap[e.date] = { date: e.date, totalScore: 0, count: 0 };
        dayMap[e.date].totalScore += e.finalScore ?? e.autoScore ?? 0;
        dayMap[e.date].count += 1;
    });
    const dailyTrend = Object.values(dayMap)
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((d) => ({
            date: d.date,
            avgScore: Math.round(d.totalScore / d.count),
            count: d.count
        }));

    // Overview stats
    const totalUsers = users.length;
    const totalEntries = entries.length;
    const activeUsers = userRows.filter((u) => u.totalEntries > 0).length;
    const overallAvgScore = totalEntries
        ? Math.round(entries.reduce((sum, e) => sum + (e.finalScore ?? e.autoScore ?? 0), 0) / totalEntries)
        : 0;
    const reviewedCount = entries.filter((e) => e.status === 'reviewed').length;
    const needsAttentionCount = entries.filter((e) => e.status === 'needs_attention').length;

    // Flatten entries for table/CSV (capped at 500 for JSON summary)
    const entryRows = entries.slice(0, 500).map((e) => {
        const u = userMap[String(e.user_id)];
        return {
            _id: e._id,
            date: e.date,
            userName: u?.name || 'Unknown',
            userEmail: u?.email || '',
            mentorName: u?.mentor_id?.name || 'Unassigned',
            autoScore: e.autoScore ?? 0,
            finalScore: e.finalScore ?? e.autoScore ?? 0,
            isOverridden: Boolean(e.isOverridden),
            completedCount: e.completedCount ?? 0,
            scorableCount: e.scorableCount ?? 0,
            mood: e.mood ?? null,
            status: e.status,
            reviewedBy: e.reviewed_by?.name || '',
            note: e.note || ''
        };
    });

    const mentors = req.user.role === 'admin'
        ? await User.find({ role: 'mentor' }).select('_id name email').sort({ name: 1 })
        : [];

    return {
        filters: {
            from: from || null,
            to: to || null,
            mentorId: req.user.role === 'mentor' ? String(req.user._id) : (mentorId || 'all'),
            userId: userId || 'all',
            status: status || 'all'
        },
        overview: {
            totalUsers,
            activeUsers,
            totalEntries,
            overallAvgScore,
            reviewedCount,
            needsAttentionCount
        },
        mentors,
        users: userRows,
        dailyTrend,
        entries: entryRows,
        generatedAt: new Date().toISOString()
    };
};

// @route   GET /api/reports/summary
// @desc    Mentor (own mentees) or Admin (all + mentor-wise filter) analytics & report data
router.get('/summary', protect, authorize('mentor', 'admin'), async (req, res) => {
    try {
        const data = await buildReportData(req);
        return res.json(data);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   GET /api/reports/export.csv
// @desc    Download filtered report as CSV (mode=users|entries)
router.get('/export.csv', protect, authorize('mentor', 'admin'), async (req, res) => {
    try {
        const mode = req.query.mode === 'entries' ? 'entries' : 'users';
        const data = await buildReportData(req);
        const dateStamp = new Date().toISOString().split('T')[0];

        let csvLines = [];
        let filename = `daily-tracker-report-${dateStamp}.csv`;

        if (mode === 'users') {
            filename = `daily-tracker-user-summary-${dateStamp}.csv`;
            csvLines.push([
                'User Name', 'Email', 'Mobile', 'Mentor', 'Program Mode',
                'Active Habits', 'Total Entries', 'Avg Score (%)', 'Best Score (%)',
                'Current Streak (Days)', 'Longest Streak (Days)', 'Reviewed',
                'Needs Attention', 'Last Logged Date'
            ].join(','));

            data.users.forEach((u) => {
                csvLines.push([
                    u.name,
                    u.email,
                    u.mobile,
                    u.mentor?.name || 'Unassigned',
                    u.program?.mode === 'challenge' ? `${u.program.durationDays || 28}-Day Challenge` : 'Continuous',
                    u.activeHabits,
                    u.totalEntries,
                    u.avgScore,
                    u.bestScore,
                    u.currentStreak,
                    u.longestStreak,
                    u.reviewedCount,
                    u.needsAttentionCount,
                    u.lastLoggedDate || ''
                ].map(escapeCsv).join(','));
            });
        } else {
            filename = `daily-tracker-entries-${dateStamp}.csv`;
            csvLines.push([
                'Date', 'User Name', 'Email', 'Mentor', 'Auto Score (%)',
                'Final Score (%)', 'Overridden', 'Completed Habits', 'Total Scorable',
                'Mood', 'Status', 'Reviewed By', 'Note'
            ].join(','));

            data.entries.forEach((e) => {
                csvLines.push([
                    e.date,
                    e.userName,
                    e.userEmail,
                    e.mentorName,
                    e.autoScore,
                    e.finalScore,
                    e.isOverridden ? 'Yes' : 'No',
                    e.completedCount,
                    e.scorableCount,
                    e.mood ?? '',
                    e.status,
                    e.reviewedBy,
                    e.note
                ].map(escapeCsv).join(','));
            });
        }

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        return res.send(`\uFEFF${csvLines.join('\n')}`);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

module.exports = router;
