const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const { ensureDefaultTemplates } = require('./utils/defaultTemplates');

dotenv.config();

const requiredEnvVars = ['MONGO_URI', 'JWT_SECRET'];
const missingEnvVars = requiredEnvVars.filter((key) => !process.env[key]);
if (missingEnvVars.length > 0) {
    console.error(`Missing required environment variables: ${missingEnvVars.join(', ')}`);
    process.exit(1);
}

const app = express();

// Middleware
const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
    : [];

app.use(cors({
    origin: allowedOrigins.length > 0
        ? allowedOrigins
        : (process.env.NODE_ENV === 'production' ? false : true),
    credentials: true
}));
app.use(express.json());

// Database Connection
mongoose.connect(process.env.MONGO_URI, {
    family: 4 // Force IPv4 (fixes many Atlas connection issues)
})
    .then(async () => {
        console.log('MongoDB Connected');
        await ensureDefaultTemplates();
    })
    .catch((err) => console.error('MongoDB Connection Error:', err));

// Health check
app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', app: 'Daily Tracker API' });
});

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/templates', require('./routes/templateRoutes'));
app.use('/api/habits', require('./routes/habitRoutes'));
app.use('/api/entries', require('./routes/entryRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));
app.use('/api/mentor-requests', require('./routes/mentorRequestRoutes'));
app.use('/api/questions', require('./routes/questionRoutes'));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
