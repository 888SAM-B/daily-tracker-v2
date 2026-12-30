const mongoose = require('mongoose');

const mentorRequestSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    requested_mentor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    message: { type: String, default: '', trim: true },
    status: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'cancelled'],
        default: 'pending',
        index: true
    },
    admin_note: { type: String, default: '', trim: true },
    handled_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    handled_at: { type: Date, default: null },
    created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('MentorRequest', mentorRequestSchema);
