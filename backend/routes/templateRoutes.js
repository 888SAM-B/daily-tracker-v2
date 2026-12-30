const express = require('express');
const router = express.Router();
const Template = require('../models/Template');
const Habit = require('../models/Habit');
const User = require('../models/User');
const { protect, authorize, canAccessUser } = require('../middleware/auth');

const normalizeHabits = (habits = []) =>
    habits
        .filter((h) => h && h.title && String(h.title).trim())
        .map((h) => {
            const type = ['boolean', 'number', 'time', 'rating', 'text'].includes(h.type) ? h.type : 'boolean';
            const comparison = ['gte', 'lte', 'eq', 'info'].includes(h.comparison)
                ? h.comparison
                : (type === 'text' ? 'info' : type === 'boolean' ? 'eq' : type === 'time' ? 'lte' : 'gte');
            const rawTarget = h.target !== undefined && h.target !== '' ? h.target : (type === 'boolean' ? true : null);
            const target = (type === 'number' || type === 'rating') && rawTarget !== null ? Number(rawTarget) : rawTarget;

            return {
                title: String(h.title).trim(),
                category: h.category ? String(h.category).trim() : 'General',
                type,
                target: Number.isNaN(target) ? null : target,
                unit: h.unit ? String(h.unit).trim() : '',
                comparison,
                points: comparison === 'info' ? 0 : (Number.isFinite(Number(h.points)) ? Math.max(0, Number(h.points)) : 10)
            };
        });

const isGlobalTemplate = (tpl) => tpl.scope === 'global' || (tpl.is_default && !tpl.created_by);

// @route   GET /api/templates
// @desc    Get active templates visible to the current user:
//          - user: global starter templates
//          - mentor: mentor's own templates + global starter templates
//          - admin: read-only list of active global templates
router.get('/', protect, async (req, res) => {
    try {
        let filter;
        if (req.user.role === 'mentor') {
            filter = {
                is_active: true,
                $or: [
                    { scope: 'mentor', created_by: req.user._id },
                    { scope: 'global' },
                    { is_default: true, created_by: null }
                ]
            };
        } else {
            filter = {
                is_active: true,
                $or: [
                    { scope: 'global' },
                    { is_default: true, created_by: null }
                ]
            };
        }

        const templates = await Template.find(filter)
            .sort({ scope: -1, created_at: -1 });
        return res.json(templates);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   GET /api/templates/mine
// @desc    Get all named templates created by the logged-in mentor
router.get('/mine', protect, authorize('mentor'), async (req, res) => {
    try {
        const templates = await Template.find({
            scope: 'mentor',
            created_by: req.user._id
        }).sort({ created_at: -1 });
        return res.json(templates);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   POST /api/templates
// @desc    Create a named reusable template (Mentor only)
router.post('/', protect, authorize('mentor'), async (req, res) => {
    try {
        const { name, description, category, durationDays, habits } = req.body;
        if (!name || !String(name).trim()) {
            return res.status(400).json({ message: 'Template name is required' });
        }

        const normalized = normalizeHabits(habits);
        if (normalized.length === 0) {
            return res.status(400).json({ message: 'Add at least one habit to the template' });
        }

        const template = await Template.create({
            name: String(name).trim(),
            description: description ? String(description).trim() : '',
            category: category ? String(category).trim() : 'General',
            durationDays: durationDays ? Math.max(1, parseInt(durationDays, 10)) : null,
            scope: 'mentor',
            is_default: false,
            is_active: true,
            created_by: req.user._id,
            habits: normalized
        });

        return res.status(201).json(template);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   PUT /api/templates/:id
// @desc    Update a mentor's own named template (Mentor owner only)
router.put('/:id', protect, authorize('mentor'), async (req, res) => {
    try {
        const template = await Template.findById(req.params.id);
        if (!template) return res.status(404).json({ message: 'Template not found' });

        if (isGlobalTemplate(template) || String(template.created_by) !== String(req.user._id)) {
            return res.status(403).json({ message: 'You can only edit your own mentor templates' });
        }

        const { name, description, category, durationDays, habits, is_active } = req.body;
        if (name !== undefined) template.name = String(name).trim();
        if (description !== undefined) template.description = String(description).trim();
        if (category !== undefined) template.category = String(category).trim();
        if (durationDays !== undefined) {
            template.durationDays = durationDays ? Math.max(1, parseInt(durationDays, 10)) : null;
        }
        if (is_active !== undefined) template.is_active = Boolean(is_active);
        if (Array.isArray(habits)) {
            const normalized = normalizeHabits(habits);
            if (normalized.length === 0) {
                return res.status(400).json({ message: 'Template must contain at least one habit' });
            }
            template.habits = normalized;
        }

        await template.save();
        return res.json(template);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   DELETE /api/templates/:id
// @desc    Delete a mentor's own named template (Mentor owner only)
router.delete('/:id', protect, authorize('mentor'), async (req, res) => {
    try {
        const template = await Template.findById(req.params.id);
        if (!template) return res.status(404).json({ message: 'Template not found' });

        if (isGlobalTemplate(template) || String(template.created_by) !== String(req.user._id)) {
            return res.status(403).json({ message: 'You can only delete your own mentor templates' });
        }

        await Template.findByIdAndDelete(template._id);
        return res.json({ message: 'Template deleted' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   POST /api/templates/:id/apply
// @desc    Apply a global starter template to the logged-in user's own habits
router.post('/:id/apply', protect, async (req, res) => {
    try {
        const { mode = 'append', startChallenge = true } = req.body;
        const template = await Template.findById(req.params.id);
        if (!template) return res.status(404).json({ message: 'Template not found' });

        if (!isGlobalTemplate(template) && String(template.created_by) !== String(req.user._id)) {
            return res.status(403).json({ message: 'Not authorized to apply this template' });
        }

        const userId = req.user._id;

        if (mode === 'replace') {
            await Habit.updateMany({ user_id: userId, is_active: true }, { is_active: false });
        }

        const existingCount = await Habit.countDocuments({ user_id: userId, is_active: true });

        const docs = template.habits.map((h, idx) => ({
            user_id: userId,
            title: h.title,
            category: h.category || template.category || 'General',
            type: h.type,
            target: h.target ?? null,
            unit: h.unit || '',
            comparison: h.comparison || (h.type === 'text' ? 'info' : h.type === 'boolean' ? 'eq' : 'gte'),
            points: h.points ?? 10,
            order: existingCount + idx,
            source: 'template',
            template_id: template._id,
            created_by: userId,
            is_active: true
        }));

        const createdHabits = docs.length > 0 ? await Habit.insertMany(docs) : [];

        const userUpdate = { active_template_id: template._id };
        if (startChallenge) {
            const today = new Date().toISOString().split('T')[0];
            if (template.durationDays) {
                userUpdate.program = {
                    mode: 'challenge',
                    title: `${template.name} (${template.durationDays}-Day)`,
                    startDate: today,
                    durationDays: template.durationDays
                };
            } else {
                userUpdate.program = {
                    mode: 'continuous',
                    title: template.name,
                    startDate: today,
                    durationDays: null
                };
            }
        }

        const updatedUser = await User.findByIdAndUpdate(userId, userUpdate, { new: true })
            .select('-password')
            .populate('mentor_id', 'name email');

        return res.status(201).json({
            habits: createdHabits,
            user: updatedUser
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @route   POST /api/templates/:id/assign/:userId
// @desc    Mentor customizes a template (without altering original) and assigns it to a mentee
router.post('/:id/assign/:userId', protect, authorize('mentor'), async (req, res) => {
    try {
        const template = await Template.findById(req.params.id);
        if (!template) return res.status(404).json({ message: 'Template not found' });

        if (!isGlobalTemplate(template) && String(template.created_by) !== String(req.user._id)) {
            return res.status(403).json({ message: 'You can only assign your own templates or starter templates' });
        }

        const targetUser = await User.findById(req.params.userId).select('_id mentor_id role name');
        if (!targetUser || targetUser.role !== 'user') {
            return res.status(404).json({ message: 'Assigned user not found' });
        }
        if (!canAccessUser(req.user, targetUser)) {
            return res.status(403).json({ message: 'This user is not assigned to you' });
        }

        const {
            mode = 'append',
            habits: customHabits,
            updateProgram = false,
            programTitle,
            durationDays
        } = req.body;

        const sourceHabits = Array.isArray(customHabits) && customHabits.length > 0
            ? customHabits
            : template.habits;

        const normalized = normalizeHabits(sourceHabits);
        if (normalized.length === 0) {
            return res.status(400).json({ message: 'Provide at least one habit to assign' });
        }

        if (mode === 'replace') {
            await Habit.updateMany({ user_id: targetUser._id, is_active: true }, { is_active: false });
        }

        const existingCount = await Habit.countDocuments({ user_id: targetUser._id, is_active: true });

        const docs = normalized.map((h, idx) => ({
            user_id: targetUser._id,
            title: h.title,
            category: h.category || template.category || 'General',
            type: h.type,
            target: h.target ?? null,
            unit: h.unit || '',
            comparison: h.comparison,
            points: h.points,
            order: existingCount + idx,
            source: 'mentor',
            template_id: template._id,
            created_by: req.user._id,
            is_active: true
        }));

        const createdHabits = await Habit.insertMany(docs);

        const userUpdate = { active_template_id: template._id };
        if (updateProgram) {
            const today = new Date().toISOString().split('T')[0];
            const parsedDays = durationDays ? Math.max(1, parseInt(durationDays, 10)) : template.durationDays;
            if (parsedDays) {
                userUpdate.program = {
                    mode: 'challenge',
                    title: programTitle ? String(programTitle).trim() : `${template.name} (${parsedDays}-Day)`,
                    startDate: today,
                    durationDays: parsedDays
                };
            } else {
                userUpdate.program = {
                    mode: 'continuous',
                    title: programTitle ? String(programTitle).trim() : template.name,
                    startDate: today,
                    durationDays: null
                };
            }
        }

        await User.findByIdAndUpdate(targetUser._id, userUpdate);

        return res.status(201).json({
            message: `Assigned ${createdHabits.length} customized habit(s) from "${template.name}" to ${targetUser.name}`,
            habits: createdHabits
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

module.exports = router;
