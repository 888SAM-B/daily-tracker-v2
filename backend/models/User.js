const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: {
        type: String,
        enum: ['user', 'mentor', 'admin'],
        default: 'user'
    },
    age: { type: Number },
    gender: { type: String, enum: ['male', 'female', 'other'] },
    mobile: { type: String, trim: true },
    mentor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    program: {
        mode: { type: String, enum: ['continuous', 'challenge'], default: 'continuous' },
        title: { type: String, default: 'Daily Tracker' },
        startDate: { type: String, default: null }, // YYYY-MM-DD
        durationDays: { type: Number, default: null } // e.g. 28, 30, 90; null when continuous
    },
    active_template_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Template', default: null },
    created_at: { type: Date, default: Date.now }
});

userSchema.pre('save', async function () {
    if (!this.isModified('password')) return;
    this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = async function (candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
