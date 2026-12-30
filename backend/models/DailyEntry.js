const mongoose = require('mongoose');

const habitResponseSchema = new mongoose.Schema({
    habit_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Habit', required: true },
    title: { type: String, required: true },
    category: { type: String, default: 'General' },
    type: {
        type: String,
        enum: ['boolean', 'number', 'time', 'rating', 'text'],
        required: true
    },
    target: { type: mongoose.Schema.Types.Mixed, default: null },
    unit: { type: String, default: '' },
    comparison: {
        type: String,
        enum: ['gte', 'lte', 'eq', 'info'],
        default: 'gte'
    },
    points: { type: Number, default: 10 },
    value: { type: mongoose.Schema.Types.Mixed, default: null },
    earned: { type: Number, default: 0 },
    met: { type: Boolean, default: false }
}, { _id: false });

const dailyEntrySchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    responses: { type: [habitResponseSchema], default: [] },
    note: { type: String, default: '', trim: true },
    mood: { type: Number, min: 1, max: 5, default: null },
    autoScore: { type: Number, default: 0, min: 0, max: 100 },
    finalScore: { type: Number, default: 0, min: 0, max: 100 },
    earnedPoints: { type: Number, default: 0 },
    maxPoints: { type: Number, default: 0 },
    completedCount: { type: Number, default: 0 },
    scorableCount: { type: Number, default: 0 },
    isOverridden: { type: Boolean, default: false },
    status: {
        type: String,
        enum: ['logged', 'reviewed', 'needs_attention'],
        default: 'logged'
    },
    reviewed_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewed_at: { type: Date, default: null },
    updated_at: { type: Date, default: Date.now },
    created_at: { type: Date, default: Date.now }
});

dailyEntrySchema.index({ user_id: 1, date: 1 }, { unique: true });
dailyEntrySchema.index({ date: -1 });

module.exports = mongoose.model('DailyEntry', dailyEntrySchema);
