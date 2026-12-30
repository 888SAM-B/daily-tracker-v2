const mongoose = require('mongoose');

const habitSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, default: 'General', trim: true },
    type: {
        type: String,
        enum: ['boolean', 'number', 'time', 'rating', 'text'],
        required: true,
        default: 'boolean'
    },
    target: { type: mongoose.Schema.Types.Mixed, default: null }, // boolean, number, "HH:MM", 1-5, or null
    unit: { type: String, default: '', trim: true }, // e.g., "L", "mins", "pages", "steps"
    comparison: {
        type: String,
        enum: ['gte', 'lte', 'eq', 'info'],
        default: 'gte'
    },
    points: { type: Number, default: 10, min: 0 },
    order: { type: Number, default: 0 },
    source: {
        type: String,
        enum: ['custom', 'template', 'mentor'],
        default: 'custom'
    },
    template_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Template', default: null },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    is_active: { type: Boolean, default: true },
    created_at: { type: Date, default: Date.now }
});

habitSchema.index({ user_id: 1, is_active: 1, order: 1 });

module.exports = mongoose.model('Habit', habitSchema);
