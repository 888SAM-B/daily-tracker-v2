const mongoose = require('mongoose');

const templateHabitSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    category: { type: String, default: 'General', trim: true },
    type: {
        type: String,
        enum: ['boolean', 'number', 'time', 'rating', 'text'],
        required: true,
        default: 'boolean'
    },
    target: { type: mongoose.Schema.Types.Mixed, default: null },
    unit: { type: String, default: '', trim: true },
    comparison: {
        type: String,
        enum: ['gte', 'lte', 'eq', 'info'],
        default: 'gte'
    },
    points: { type: Number, default: 10, min: 0 }
}, { _id: false });

const templateSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    category: { type: String, default: 'General', trim: true },
    durationDays: { type: Number, default: null }, // null = continuous, e.g. 28/30 = timed challenge
    scope: {
        type: String,
        enum: ['global', 'mentor'],
        default: 'mentor'
    },
    is_default: { type: Boolean, default: false },
    is_active: { type: Boolean, default: true },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    habits: { type: [templateHabitSchema], default: [] },
    created_at: { type: Date, default: Date.now }
});

templateSchema.index({ scope: 1, created_by: 1, is_active: 1 });

module.exports = mongoose.model('Template', templateSchema);
