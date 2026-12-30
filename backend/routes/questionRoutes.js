const express = require('express');
const router = express.Router();
const Question = require('../models/Question');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');

// @route   GET /api/questions/mine
// @desc    User gets their own questions & mentor answers
router.get('/mine', protect, authorize('user'), async (req, res) => {
    try {
        const questions = await Question.find({ user_id: req.user._id })
            .populate('mentor_id', 'name email')
            .sort({ created_at: -1 });
        return res.json(questions);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   POST /api/questions
// @desc    Mentee posts a question to their assigned mentor
router.post('/', protect, authorize('user'), async (req, res) => {
    try {
        const { subject = '', question } = req.body;
        if (!question || !String(question).trim()) {
            return res.status(400).json({ message: 'Question text is required' });
        }

        if (!req.user.mentor_id) {
            return res.status(400).json({ message: 'You do not have an assigned mentor yet. Request a mentor first!' });
        }

        const mentor = await User.findOne({ _id: req.user.mentor_id, role: 'mentor' }).select('_id name');
        if (!mentor) {
            return res.status(400).json({ message: 'Your assigned mentor is no longer available. Please request a new mentor.' });
        }

        const created = await Question.create({
            user_id: req.user._id,
            mentor_id: mentor._id,
            subject: String(subject || '').trim(),
            question: String(question).trim(),
            status: 'open'
        });

        const populated = await Question.findById(created._id)
            .populate('mentor_id', 'name email');

        return res.status(201).json(populated);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   GET /api/questions/mentor
// @desc    Mentor gets all questions from their assigned mentees (?status=open|answered)
router.get('/mentor', protect, authorize('mentor'), async (req, res) => {
    try {
        const menteeIds = await User.find({ role: 'user', mentor_id: req.user._id }).distinct('_id');

        const filter = {
            mentor_id: req.user._id,
            user_id: { $in: menteeIds }
        };
        if (req.query.status && ['open', 'answered'].includes(req.query.status)) {
            filter.status = req.query.status;
        }
        if (req.query.userId) {
            filter.user_id = menteeIds.some((id) => String(id) === String(req.query.userId))
                ? req.query.userId
                : null;
        }

        const questions = await Question.find(filter)
            .populate('user_id', 'name email')
            .sort({ status: 1, created_at: -1 });

        return res.json(questions);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   PUT /api/questions/:id/answer
// @desc    Mentor answers (or updates answer to) a mentee's question
router.put('/:id/answer', protect, authorize('mentor'), async (req, res) => {
    try {
        const { answer } = req.body;
        if (!answer || !String(answer).trim()) {
            return res.status(400).json({ message: 'Answer cannot be empty' });
        }

        const question = await Question.findById(req.params.id);
        if (!question) return res.status(404).json({ message: 'Question not found' });

        if (String(question.mentor_id) !== String(req.user._id)) {
            return res.status(403).json({ message: 'Not authorized to answer this question' });
        }

        question.answer = String(answer).trim();
        question.status = 'answered';
        question.answered_at = new Date();
        await question.save();

        const populated = await Question.findById(question._id)
            .populate('user_id', 'name email')
            .populate('mentor_id', 'name email');

        return res.json(populated);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   DELETE /api/questions/:id
// @desc    Mentee deletes their own unanswered question
router.delete('/:id', protect, authorize('user'), async (req, res) => {
    try {
        const question = await Question.findById(req.params.id);
        if (!question) return res.status(404).json({ message: 'Question not found' });

        if (String(question.user_id) !== String(req.user._id)) {
            return res.status(403).json({ message: 'Not authorized to delete this question' });
        }

        await Question.findByIdAndDelete(question._id);
        return res.json({ message: 'Question deleted' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

module.exports = router;
