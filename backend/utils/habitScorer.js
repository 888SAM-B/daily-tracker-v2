/**
 * Computes auto-scores for a dynamic daily entry from active habits and submitted values.
 * Snapshots habit metadata onto each response so historical entries remain accurate
 * even if a user edits or archives habits later.
 */

const timeToMinutes = (val) => {
    if (typeof val !== 'string' || !val.includes(':')) return null;
    const [h, m] = val.split(':').map((n) => parseInt(n, 10));
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
};

const evaluateHabit = (habit, rawValue) => {
    const points = Number(habit.points) >= 0 ? Number(habit.points) : 10;
    const type = habit.type;
    const comparison = habit.comparison || (type === 'text' ? 'info' : 'gte');

    if (comparison === 'info' || points === 0) {
        const hasVal = rawValue !== undefined && rawValue !== null && String(rawValue).trim() !== '';
        return { value: rawValue ?? null, earned: 0, met: hasVal, scorable: false };
    }

    if (type === 'boolean') {
        const done = rawValue === true || rawValue === 'true' || rawValue === 1 || rawValue === '1';
        return { value: done, earned: done ? points : 0, met: done, scorable: true };
    }

    if (type === 'number') {
        const num = rawValue === '' || rawValue === null || rawValue === undefined ? NaN : Number(rawValue);
        const target = Number(habit.target);
        if (Number.isNaN(num)) {
            return { value: null, earned: 0, met: false, scorable: true };
        }
        if (Number.isNaN(target) || target <= 0) {
            if (comparison === 'lte') {
                const met = num <= (Number.isNaN(target) ? 0 : target);
                return { value: num, earned: met ? points : 0, met, scorable: true };
            }
            const met = num > 0;
            return { value: num, earned: met ? points : 0, met, scorable: true };
        }
        if (comparison === 'lte') {
            const met = num <= target;
            return { value: num, earned: met ? points : 0, met, scorable: true };
        }
        if (comparison === 'eq') {
            const met = num === target;
            return { value: num, earned: met ? points : 0, met, scorable: true };
        }
        // Default: gte — proportional credit capped at 100%
        const ratio = Math.max(0, Math.min(1, num / target));
        const earned = Math.round(points * ratio * 100) / 100;
        return { value: num, earned, met: num >= target, scorable: true };
    }

    if (type === 'time') {
        const actualMin = timeToMinutes(rawValue);
        const targetMin = timeToMinutes(habit.target);
        if (actualMin === null) {
            return { value: rawValue || null, earned: 0, met: false, scorable: true };
        }
        if (targetMin === null) {
            return { value: rawValue, earned: points, met: true, scorable: true };
        }
        let met = false;
        if (comparison === 'lte') met = actualMin <= targetMin;
        else if (comparison === 'gte') met = actualMin >= targetMin;
        else met = actualMin === targetMin;
        return { value: rawValue, earned: met ? points : 0, met, scorable: true };
    }

    if (type === 'rating') {
        const num = rawValue === '' || rawValue === null || rawValue === undefined ? NaN : Number(rawValue);
        if (Number.isNaN(num)) {
            return { value: null, earned: 0, met: false, scorable: true };
        }
        const clamped = Math.max(1, Math.min(5, num));
        const target = Number(habit.target) || 4;
        if (comparison === 'lte') {
            const met = clamped <= target;
            return { value: clamped, earned: met ? points : 0, met, scorable: true };
        }
        const ratio = Math.max(0, Math.min(1, clamped / target));
        const earned = Math.round(points * ratio * 100) / 100;
        return { value: clamped, earned, met: clamped >= target, scorable: true };
    }

    // text
    const str = rawValue === null || rawValue === undefined ? '' : String(rawValue).trim();
    const met = str.length > 0;
    return { value: str, earned: met ? points : 0, met, scorable: true };
};

const scoreEntry = (habits, valueByHabitId) => {
    let earnedPoints = 0;
    let maxPoints = 0;
    let completedCount = 0;
    let scorableCount = 0;

    const responses = habits.map((habit) => {
        const idStr = String(habit._id);
        const rawValue = valueByHabitId[idStr];
        const result = evaluateHabit(habit, rawValue);
        const pts = Number(habit.points) >= 0 ? Number(habit.points) : 10;

        if (result.scorable) {
            scorableCount += 1;
            maxPoints += pts;
            earnedPoints += result.earned;
            if (result.met) completedCount += 1;
        }

        return {
            habit_id: habit._id,
            title: habit.title,
            category: habit.category || 'General',
            type: habit.type,
            target: habit.target ?? null,
            unit: habit.unit || '',
            comparison: habit.comparison || (habit.type === 'text' ? 'info' : 'gte'),
            points: pts,
            value: result.value,
            earned: result.earned,
            met: result.met
        };
    });

    const autoScore = maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100) : 0;

    return {
        responses,
        autoScore,
        earnedPoints: Math.round(earnedPoints * 100) / 100,
        maxPoints,
        completedCount,
        scorableCount
    };
};

/**
 * Calculates current streak and longest streak (in days) based on YYYY-MM-DD entries
 * where finalScore >= threshold.
 */
const calculateStreaks = (entries, threshold = 60, todayStr = new Date().toISOString().split('T')[0]) => {
    const qualifiedDates = new Set(
        entries
            .filter((e) => (e.finalScore ?? e.autoScore ?? 0) >= threshold)
            .map((e) => e.date)
    );

    if (qualifiedDates.size === 0) {
        return { currentStreak: 0, longestStreak: 0 };
    }

    const toDateObj = (dStr) => new Date(`${dStr}T00:00:00Z`);
    const toDateStr = (dObj) => dObj.toISOString().split('T')[0];

    // Current streak: walk backwards from today (or yesterday if today isn't logged yet)
    let cursor = toDateObj(todayStr);
    if (!qualifiedDates.has(toDateStr(cursor))) {
        cursor.setUTCDate(cursor.getUTCDate() - 1);
    }

    let currentStreak = 0;
    while (qualifiedDates.has(toDateStr(cursor))) {
        currentStreak += 1;
        cursor.setUTCDate(cursor.getUTCDate() - 1);
    }

    // Longest streak: iterate sorted unique dates
    const sorted = Array.from(qualifiedDates).sort();
    let longestStreak = 1;
    let run = 1;
    for (let i = 1; i < sorted.length; i += 1) {
        const prev = toDateObj(sorted[i - 1]);
        const curr = toDateObj(sorted[i]);
        const diffDays = Math.round((curr - prev) / 86400000);
        if (diffDays === 1) {
            run += 1;
            if (run > longestStreak) longestStreak = run;
        } else if (diffDays > 1) {
            run = 1;
        }
    }

    return { currentStreak, longestStreak };
};

module.exports = { scoreEntry, evaluateHabit, calculateStreaks };
