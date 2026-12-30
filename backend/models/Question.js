const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    mentor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    subject: { type: String, default: '', trim: true },
    question: { type: String, required: true, trim: true },
    answer: { type: String, default: '', trim: true },
    status: {
        type: String,
        enum: ['open', 'answered'],
        default: 'open',
        index: true
    },
    answered_at: { type: Date, default: null },
    created_at: { type: Date, default: Date.now }
});

questionSchema.index({ mentor_id: 1, status: 1, created_at: -1 });
questionSchema.index({ user_id: 1, created_at: -1 });

module.exports = mongoose.model('Question', questionSchema);
