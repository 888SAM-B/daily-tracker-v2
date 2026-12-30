const express = require('express');
const router = express.Router();
const MentorRequest = require('../models/MentorRequest');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');

// @route   GET /api/mentor-requests/mentors
// @desc    List registered mentors (safe public fields) for users choosing a mentor
router.get('/mentors', protect, async (_req, res) => {
    try {
        const mentors = await User.find({ role: 'mentor' })
            .select('_id name email')
            .sort({ name: 1 });

        const counts = await User.aggregate([
            { $match: { role: 'user', mentor_id: { $ne: null } } },
            { $group: { _id: '$mentor_id', count: { $sum: 1 } } }
        ]);
        const countMap = {};
        counts.forEach((c) => {
            countMap[String(c._id)] = c.count;
        });

        return res.json(mentors.map((m) => ({
            _id: m._id,
            name: m.name,
            email: m.email,
            menteeCount: countMap[String(m._id)] || 0
        })));
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   GET /api/mentor-requests/mine
// @desc    Get current user's mentor assignment requests
router.get('/mine', protect, authorize('user'), async (req, res) => {
    try {
        const requests = await MentorRequest.find({ user_id: req.user._id })
            .populate('requested_mentor_id', 'name email')
            .populate('handled_by', 'name')
            .sort({ created_at: -1 });
        return res.json(requests);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   POST /api/mentor-requests
// @desc    User requests Admin to assign them to a chosen mentor
router.post('/', protect, authorize('user'), async (req, res) => {
    try {
        const { mentor_id, message = '' } = req.body;
        if (!mentor_id) {
            return res.status(400).json({ message: 'Please select a mentor' });
        }

        const mentor = await User.findOne({ _id: mentor_id, role: 'mentor' }).select('_id name email');
        if (!mentor) {
            return res.status(404).json({ message: 'Selected mentor not found' });
        }

        // Prevent redundant request if already assigned to this mentor
        if (req.user.mentor_id && String(req.user.mentor_id) === String(mentor._id)) {
            return res.status(400).json({ message: `You are already assigned to ${mentor.name}` });
        }

        // Cancel any previous pending request from this user so only one stays active
        await MentorRequest.updateMany(
            { user_id: req.user._id, status: 'pending' },
            { status: 'cancelled' }
        );

        const request = await MentorRequest.create({
            user_id: req.user._id,
            requested_mentor_id: mentor._id,
            message: String(message || '').trim(),
            status: 'pending'
        });

        const populated = await MentorRequest.findById(request._id)
            .populate('requested_mentor_id', 'name email');

        return res.status(201).json(populated);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   DELETE /api/mentor-requests/:id
// @desc    User cancels their own pending mentor request
router.delete('/:id', protect, authorize('user'), async (req, res) => {
    try {
        const request = await MentorRequest.findById(req.params.id);
        if (!request) return res.status(404).json({ message: 'Request not found' });

        if (String(request.user_id) !== String(req.user._id)) {
            return res.status(403).json({ message: 'Not authorized to cancel this request' });
        }
        if (request.status !== 'pending') {
            return res.status(400).json({ message: 'Only pending requests can be cancelled' });
        }

        request.status = 'cancelled';
        await request.save();
        return res.json({ message: 'Request cancelled', request });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   GET /api/mentor-requests
// @desc    Admin lists all mentor assignment requests (?status=pending|approved|rejected|all)
router.get('/', protect, authorize('admin'), async (req, res) => {
    try {
        const filter = {};
        if (req.query.status && ['pending', 'approved', 'rejected', 'cancelled'].includes(req.query.status)) {
            filter.status = req.query.status;
        }

        const requests = await MentorRequest.find(filter)
            .populate('user_id', 'name email mentor_id')
            .populate('requested_mentor_id', 'name email')
            .populate('handled_by', 'name')
            .sort({ status: 1, created_at: -1 });

        return res.json(requests);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   PUT /api/mentor-requests/:id/handle
// @desc    Admin approves (auto-assigns mentor) or rejects a mentor request
router.put('/:id/handle', protect, authorize('admin'), async (req, res) => {
    try {
        const { action, admin_note = '' } = req.body;
        if (!['approve', 'reject'].includes(action)) {
            return res.status(400).json({ message: 'Action must be "approve" or "reject"' });
        }

        const request = await MentorRequest.findById(req.params.id);
        if (!request) return res.status(404).json({ message: 'Request not found' });

        if (request.status !== 'pending') {
            return res.status(400).json({ message: 'This request has already been processed' });
        }

        if (action === 'approve') {
            const [user, mentor] = await Promise.all([
                User.findById(request.user_id),
                User.findOne({ _id: request.requested_mentor_id, role: 'mentor' })
            ]);
            if (!user) return res.status(404).json({ message: 'Requesting user no longer exists' });
            if (!mentor) return res.status(404).json({ message: 'Requested mentor no longer exists or changed role' });

            user.mentor_id = mentor._id;
            await user.save();

            request.status = 'approved';
            request.admin_note = String(admin_note || '').trim();
            request.handled_by = req.user._id;
            request.handled_at = new Date();
            await request.save();
        } else {
            request.status = 'rejected';
            request.admin_note = String(admin_note || '').trim();
            request.handled_by = req.user._id;
            request.handled_at = new Date();
            await request.save();
        }

        const populated = await MentorRequest.findById(request._id)
            .populate('user_id', 'name email mentor_id')
            .populate('requested_mentor_id', 'name email')
            .populate('handled_by', 'name');

        return res.json(populated);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

module.exports = router;
