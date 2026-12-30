const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Not authorized, no token' });
    }

    try {
        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select('-password');
        if (!user) {
            return res.status(401).json({ message: 'Not authorized, user no longer exists' });
        }
        req.user = user;
        return next();
    } catch {
        return res.status(401).json({ message: 'Not authorized, token failed' });
    }
};

const authorize = (...roles) => (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
        return res.status(403).json({
            message: `User role ${req.user?.role || 'unknown'} is not authorized to access this route`
        });
    }
    return next();
};

const canAccessUser = (actor, targetUser) => {
    if (!actor || !targetUser) return false;
    if (actor.role === 'admin') return true;
    if (String(actor._id) === String(targetUser._id)) return true;
    if (actor.role === 'mentor' && targetUser.mentor_id && String(targetUser.mentor_id) === String(actor._id)) {
        return true;
    }
    return false;
};

module.exports = { protect, authorize, canAccessUser };
