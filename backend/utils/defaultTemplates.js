const Template = require('../models/Template');

const DEFAULT_TEMPLATES = [
    {
        name: 'Fitness',
        description: 'Build consistent exercise, hydration, and sleep habits.',
        category: 'Health',
        durationDays: 30,
        scope: 'global',
        is_default: true,
        habits: [
            { title: 'Workout / Exercise', category: 'Fitness', type: 'number', target: 45, unit: 'mins', comparison: 'gte', points: 25 },
            { title: 'Water Intake', category: 'Hydration', type: 'number', target: 3, unit: 'L', comparison: 'gte', points: 20 },
            { title: 'Daily Steps', category: 'Activity', type: 'number', target: 8000, unit: 'steps', comparison: 'gte', points: 20 },
            { title: 'Wake-up Time', category: 'Sleep', type: 'time', target: '06:30', unit: '', comparison: 'lte', points: 15 },
            { title: 'Stretch / Mobility', category: 'Recovery', type: 'boolean', target: true, unit: '', comparison: 'eq', points: 10 },
            { title: 'Energy Level', category: 'Check-in', type: 'rating', target: 4, unit: '/5', comparison: 'gte', points: 10 }
        ]
    },
    {
        name: 'Study',
        description: 'Stay focused with daily deep work, revision, and reading goals.',
        category: 'Learning',
        durationDays: 28,
        scope: 'global',
        is_default: true,
        habits: [
            { title: 'Deep Study Session', category: 'Focus', type: 'number', target: 120, unit: 'mins', comparison: 'gte', points: 30 },
            { title: 'Reading / Notes', category: 'Learning', type: 'number', target: 30, unit: 'mins', comparison: 'gte', points: 20 },
            { title: 'Revision Complete', category: 'Retention', type: 'boolean', target: true, unit: '', comparison: 'eq', points: 20 },
            { title: 'Practice Problems', category: 'Practice', type: 'number', target: 5, unit: 'tasks', comparison: 'gte', points: 20 },
            { title: 'Focus Rating', category: 'Check-in', type: 'rating', target: 4, unit: '/5', comparison: 'gte', points: 10 }
        ]
    },
    {
        name: 'Wellness',
        description: 'Balance your mind, body, and daily routine with calm consistency.',
        category: 'Lifestyle',
        durationDays: null,
        scope: 'global',
        is_default: true,
        habits: [
            { title: 'Wake-up Time', category: 'Routine', type: 'time', target: '06:30', unit: '', comparison: 'lte', points: 15 },
            { title: 'Meditation / Mindfulness', category: 'Mindset', type: 'number', target: 15, unit: 'mins', comparison: 'gte', points: 20 },
            { title: 'Water Intake', category: 'Health', type: 'number', target: 2.5, unit: 'L', comparison: 'gte', points: 15 },
            { title: 'Screen-off Before Bed', category: 'Routine', type: 'number', target: 45, unit: 'mins', comparison: 'gte', points: 15 },
            { title: 'Bedtime', category: 'Sleep', type: 'time', target: '22:30', unit: '', comparison: 'lte', points: 15 },
            { title: 'Gratitude Done', category: 'Mindset', type: 'boolean', target: true, unit: '', comparison: 'eq', points: 10 },
            { title: 'Daily Highlight', category: 'Journal', type: 'text', target: null, unit: '', comparison: 'info', points: 0 }
        ]
    },
    {
        name: 'Productivity',
        description: 'Prioritize top tasks, minimize distractions, and close your day strong.',
        category: 'Work',
        durationDays: null,
        scope: 'global',
        is_default: true,
        habits: [
            { title: 'Top 3 Priorities Planned', category: 'Planning', type: 'boolean', target: true, unit: '', comparison: 'eq', points: 20 },
            { title: 'Deep Work Blocks', category: 'Execution', type: 'number', target: 3, unit: 'blocks', comparison: 'gte', points: 30 },
            { title: 'Inbox / Messages Cleared', category: 'Admin', type: 'boolean', target: true, unit: '', comparison: 'eq', points: 15 },
            { title: 'Distraction Limit (Social)', category: 'Focus', type: 'number', target: 30, unit: 'mins', comparison: 'lte', points: 20 },
            { title: 'End-of-Day Review', category: 'Reflection', type: 'boolean', target: true, unit: '', comparison: 'eq', points: 15 }
        ]
    }
];

const ensureDefaultTemplates = async () => {
    const count = await Template.countDocuments();
    if (count === 0) {
        await Template.insertMany(DEFAULT_TEMPLATES);
        console.log(`Seeded ${DEFAULT_TEMPLATES.length} starter habit templates`);
    }
};

module.exports = { DEFAULT_TEMPLATES, ensureDefaultTemplates };
