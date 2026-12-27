import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SESSION_COOKIE = 'flow_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_BODY_BYTES = 64 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

function signToken(payload, secret) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token, secret) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function isValidDateStr(str) {
  return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
}

function addDaysStr(dateStr, delta) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function dayOfWeekIdx(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function computeHabitStreak(dates = [], todayStr) {
  if (!dates.length) return { current: 0, best: 0 };
  const sorted = [...new Set(dates)].sort();
  const set = new Set(sorted);
  let current = 0;
  let cursor = set.has(todayStr) ? todayStr : addDaysStr(todayStr, -1);
  if (set.has(cursor)) {
    while (set.has(cursor)) {
      current += 1;
      cursor = addDaysStr(cursor, -1);
    }
  }
  let best = 0;
  let run = 0;
  let prev = null;
  for (const d of sorted) {
    run = prev && addDaysStr(prev, 1) === d ? run + 1 : 1;
    if (run > best) best = run;
    prev = d;
  }
  return { current, best };
}

function buildCoachReport(state, todayStr, localHour) {
  const activeHabits = (state.habits || []).filter((h) => !h.archived);
  const activeGoals = (state.goals || []).filter((g) => g.status === 'active');
  const existingNames = new Set(activeHabits.map((h) => h.name.toLowerCase()));
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayDow = dayOfWeekIdx(todayStr);

  // Last 7 days and prior 7 days
  const last7 = Array.from({ length: 7 }, (_, i) => addDaysStr(todayStr, -i));
  const prev7 = Array.from({ length: 7 }, (_, i) => addDaysStr(todayStr, -7 - i));
  const last14 = [...last7, ...prev7];
  const last30 = Array.from({ length: 30 }, (_, i) => addDaysStr(todayStr, -i));

  let checkinsLast7 = 0;
  let checkinsPrev7 = 0;
  const dayTotals = Array(7).fill(0);
  const habitStats = activeHabits.map((h) => {
    const set = new Set(h.completedDates || []);
    const l7 = last7.filter((d) => set.has(d)).length;
    const p7 = prev7.filter((d) => set.has(d)).length;
    const l14 = last14.filter((d) => set.has(d)).length;
    const l30 = last30.filter((d) => set.has(d)).length;
    checkinsLast7 += l7;
    checkinsPrev7 += p7;
    for (const d of last30) {
      if (set.has(d)) dayTotals[dayOfWeekIdx(d)] += 1;
    }
    const { current, best } = computeHabitStreak(h.completedDates || [], todayStr);
    const sameDowHits = last30.filter((d) => dayOfWeekIdx(d) === todayDow && set.has(d)).length;
    const sameDowTotal = last30.filter((d) => dayOfWeekIdx(d) === todayDow).length || 1;
    return {
      habit: h,
      l7,
      p7,
      rate14: Math.round((l14 / 14) * 100),
      rate30: Math.round((l30 / 30) * 100),
      sameDowRate: Math.round((sameDowHits / sameDowTotal) * 100),
      doneToday: set.has(todayStr),
      current,
      best,
    };
  });

  // 1. AI Motivation
  const doneTodayCount = habitStats.filter((s) => s.doneToday).length;
  const totalCount = activeHabits.length;
  const maxStreak = habitStats.reduce((m, s) => Math.max(m, s.current), 0);
  let motivation = '';
  if (totalCount === 0) {
    motivation = 'Start small today: pick one 2-minute habit to build your first spark of momentum.';
  } else if (doneTodayCount === totalCount) {
    motivation = `100% complete today! You've locked in all ${totalCount} habit${totalCount === 1 ? '' : 's'}—protect that ${maxStreak}-day streak.`;
  } else if (doneTodayCount > 0) {
    motivation = `Great momentum—${doneTodayCount} of ${totalCount} done today. Knock out just one more to keep your streak climbing.`;
  } else if (maxStreak > 0) {
    motivation = `Your ${maxStreak}-day streak is alive! Complete one quick habit now before the day winds down.`;
  } else {
    motivation = 'Every streak starts at day 1. Check off your easiest habit right now to build momentum.';
  }

  // 2. Habit Prediction (likely to be missed today)
  const predictions = habitStats
    .filter((s) => !s.doneToday)
    .map((s) => {
      let riskScore = 0;
      const reasons = [];
      if (localHour >= 19) {
        riskScore += 40;
        reasons.push('evening hours with no check-in yet');
      } else if (localHour >= 14) {
        riskScore += 20;
        reasons.push('afternoon with no check-in yet');
      }
      if (s.sameDowRate < 40) {
        riskScore += 35;
        reasons.push(`historically low on ${dayNames[todayDow]}s (${s.sameDowRate}%)`);
      }
      if (s.rate14 < 35) {
        riskScore += 25;
        reasons.push(`low 14-day consistency (${s.rate14}%)`);
      }
      const risk = riskScore >= 60 ? 'High' : riskScore >= 35 ? 'Medium' : 'Low';
      return {
        habitId: s.habit.id,
        name: s.habit.name,
        icon: s.habit.icon || '✨',
        risk,
        riskScore,
        reason: reasons.length ? reasons.join(' · ') : 'Still pending for today',
      };
    })
    .filter((p) => p.risk !== 'Low')
    .sort((a, b) => b.riskScore - a.riskScore);

  // 3. AI Habit Coach (goal-based suggestions)
  const goalHabitBank = {
    Fitness: [
      { name: '10m Mobility Stretch', icon: '🧘', color: '#10b981', category: 'Fitness' },
      { name: '8,000 Steps Walk', icon: '🏃', color: '#0ea5e9', category: 'Fitness' },
    ],
    Health: [
      { name: 'Drink 2L Water', icon: '💧', color: '#0ea5e9', category: 'Health' },
      { name: 'Sleep 7.5+ Hours', icon: '💤', color: '#8b5cf6', category: 'Health' },
    ],
    Mind: [
      { name: '10m Meditation', icon: '🧘', color: '#8b5cf6', category: 'Mind' },
      { name: 'Evening Gratitude', icon: '✍️', color: '#f59e0b', category: 'Mind' },
    ],
    Work: [
      { name: '45m Deep Work', icon: '💻', color: '#4f46e5', category: 'Work' },
      { name: 'Plan Top 3 Tasks', icon: '📖', color: '#0ea5e9', category: 'Work' },
    ],
    Life: [
      { name: '15m Tidy Up', icon: '🧹', color: '#10b981', category: 'Life' },
      { name: 'Read 20 Minutes', icon: '📖', color: '#f59e0b', category: 'Life' },
    ],
    General: [
      { name: 'Read 15 Minutes', icon: '📖', color: '#4f46e5', category: 'Mind' },
      { name: 'Morning Hydration', icon: '💧', color: '#0ea5e9', category: 'Health' },
    ],
  };

  const goalSuggestions = [];
  for (const g of activeGoals) {
    const pool = goalHabitBank[g.category] || goalHabitBank.General;
    for (const candidate of pool) {
      if (!existingNames.has(candidate.name.toLowerCase()) && !goalSuggestions.some((x) => x.name === candidate.name)) {
        goalSuggestions.push({
          ...candidate,
          goalId: g.id,
          reason: `Supports your goal "${g.title}"`,
        });
      }
    }
  }
  if (goalSuggestions.length === 0) {
    for (const candidate of [...goalHabitBank.Health, ...goalHabitBank.Mind]) {
      if (!existingNames.has(candidate.name.toLowerCase()) && goalSuggestions.length < 3) {
        goalSuggestions.push({ ...candidate, goalId: null, reason: 'High-impact keystone habit' });
      }
    }
  }

  // 4. Smart Recommendations (pattern-based)
  const smartRecommendations = [];
  const bestDow = dayTotals.indexOf(Math.max(...dayTotals));
  const weakestHabit = [...habitStats].sort((a, b) => a.rate30 - b.rate30)[0];
  const strongestHabit = [...habitStats].sort((a, b) => b.rate30 - a.rate30)[0];
  if (strongestHabit && !existingNames.has('2m post-habit review')) {
    smartRecommendations.push({
      name: '2m Post-Habit Review',
      icon: '✍️',
      color: '#f59e0b',
      category: 'Mind',
      reason: `Habit-stack onto "${strongestHabit.habit.name}" (${strongestHabit.rate30}% 30d rate) to anchor a new routine.`,
    });
  }
  if (activeHabits.length > 0 && !activeHabits.some((h) => h.category === 'Mind')) {
    smartRecommendations.push({
      name: '5m Breathwork',
      icon: '🧘',
      color: '#8b5cf6',
      category: 'Mind',
      reason: 'Balances your physical/work habits with a quick daily recovery habit.',
    });
  }
  if (activeHabits.length > 0 && !activeHabits.some((h) => h.category === 'Health')) {
    smartRecommendations.push({
      name: 'Morning Sunlight 10m',
      icon: '✨',
      color: '#f59e0b',
      category: 'Health',
      reason: `Your strongest day is ${dayNames[bestDow]}—use morning cues to lift weekday consistency.`,
    });
  }

  // 5. AI Weekly Review
  const weekDeltaPct = checkinsPrev7 === 0
    ? (checkinsLast7 > 0 ? 100 : 0)
    : Math.round(((checkinsLast7 - checkinsPrev7) / checkinsPrev7) * 100);
  const topHabit = [...habitStats].sort((a, b) => b.l7 - a.l7)[0];
  const tasksDone7 = (state.tasks || []).filter((t) => t.done && last7.includes(t.date)).length;
  const weeklyReview = {
    checkinsLast7,
    checkinsPrev7,
    weekDeltaPct,
    tasksDone7,
    bestDay: dayNames[bestDow],
    topHabit: topHabit ? `${topHabit.habit.icon || '✨'} ${topHabit.habit.name} (${topHabit.l7}/7)` : 'None yet',
    summary: totalCount === 0
      ? 'Add habits to unlock your weekly performance review.'
      : `You logged ${checkinsLast7} habit check-ins and ${tasksDone7} tasks in the last 7 days (${weekDeltaPct >= 0 ? '+' : ''}${weekDeltaPct}% vs prior week).`,
  };

  // 6. Smart Scheduling
  const scheduleWindows = {
    Health: 'Morning (7:00 – 9:00 AM)',
    Fitness: 'Morning or Early Evening (6:00 – 8:00 PM)',
    Mind: 'Evening Wind-down (8:30 – 9:30 PM)',
    Work: 'Morning Deep Focus (9:00 – 11:30 AM)',
    Life: 'Afternoon Reset (4:00 – 5:30 PM)',
    General: 'Morning Anchor (8:00 – 9:00 AM)',
  };
  const scheduling = habitStats.map((s) => ({
    habitId: s.habit.id,
    name: s.habit.name,
    icon: s.habit.icon || '✨',
    recommendedWindow: scheduleWindows[s.habit.category || 'General'] || scheduleWindows.General,
    bestDay: dayNames[bestDow],
  }));

  // 7. Personalized Goals
  const avgRate30 = habitStats.length
    ? Math.round(habitStats.reduce((sum, s) => sum + s.rate30, 0) / habitStats.length)
    : 0;
  const personalizedGoals = [];
  if (activeHabits.length > 0 && activeGoals.length < 3) {
    const targetPerWeek = Math.max(2, Math.min(7, Math.round((avgRate30 / 100) * 7) + 1));
    personalizedGoals.push({
      title: `Hit ${targetPerWeek} check-ins/week on ${strongestHabit?.habit.name || activeHabits[0].name}`,
      category: strongestHabit?.habit.category || 'General',
      targetPeriod: 'weekly',
      targetCount: targetPerWeek,
      targetDate: addDaysStr(todayStr, 28),
      linkedHabitIds: [strongestHabit?.habit.id || activeHabits[0].id],
      reason: `Calibrated to your current ${avgRate30}% 30-day pace (+1 stretch).`,
    });
  }
  if (weakestHabit && weakestHabit.rate30 < 50) {
    personalizedGoals.push({
      title: `Build a 3-day starter streak for ${weakestHabit.habit.name}`,
      category: weakestHabit.habit.category || 'General',
      targetPeriod: 'weekly',
      targetCount: 3,
      targetDate: addDaysStr(todayStr, 14),
      linkedHabitIds: [weakestHabit.habit.id],
      reason: 'Short 14-day sprint to rebuild momentum without burnout.',
    });
  }

  // 8. Consistency Analysis
  const consistencyAnalysis = habitStats
    .filter((s) => s.rate30 < 60)
    .map((s) => {
      const weekdayHits = last30.filter((d) => {
        const dow = dayOfWeekIdx(d);
        return dow >= 1 && dow <= 5 && (s.habit.completedDates || []).includes(d);
      }).length;
      const weekendHits = last30.filter((d) => {
        const dow = dayOfWeekIdx(d);
        return (dow === 0 || dow === 6) && (s.habit.completedDates || []).includes(d);
      }).length;
      let diagnosis = `Only ${s.rate30}% completion over the last 30 days.`;
      if (weekdayHits === 0 && weekendHits > 0) {
        diagnosis = 'Completed on weekends, but missed 100% of weekdays (Mon–Fri)—likely blocked by work schedule.';
      } else if (activeHabits.length >= 5) {
        diagnosis = `Tracking ${activeHabits.length} active habits at once may be causing decision fatigue.`;
      } else if (s.l7 === 0) {
        diagnosis = 'Zero check-ins in the last 7 days—try shrinking the habit to a 2-minute version.';
      }
      return {
        habitId: s.habit.id,
        name: s.habit.name,
        icon: s.habit.icon || '✨',
        rate30: s.rate30,
        diagnosis,
      };
    });

  // 9. Adaptive Difficulty
  const adaptiveAdjustments = [];
  for (const g of activeGoals) {
    if ((g.targetPeriod === 'weekly' || g.targetPeriod === 'monthly') && g.targetCount > 2) {
      const windowDays = g.targetPeriod === 'weekly' ? 7 : 30;
      const windowDates = Array.from({ length: windowDays }, (_, i) => addDaysStr(todayStr, -i));
      let actual = 0;
      for (const hid of g.linkedHabitIds || []) {
        const h = activeHabits.find((item) => item.id === hid);
        if (h) actual += windowDates.filter((d) => (h.completedDates || []).includes(d)).length;
      }
      if (actual < g.targetCount * 0.5) {
        const suggested = Math.max(1, Math.ceil(Math.max(actual + 1, g.targetCount * 0.6)));
        if (suggested < g.targetCount) {
          adaptiveAdjustments.push({
            type: 'goal',
            goalId: g.id,
            title: g.title,
            currentTarget: g.targetCount,
            suggestedTarget: suggested,
            period: g.targetPeriod,
            reason: `Current pace is ${actual}/${g.targetCount} (${g.targetPeriod}). Lowering to ${suggested} keeps it achievable.`,
          });
        }
      }
    }
  }

  return {
    source: 'local',
    motivation,
    predictions,
    goalSuggestions: goalSuggestions.slice(0, 4),
    smartRecommendations: smartRecommendations.slice(0, 3),
    weeklyReview,
    scheduling,
    personalizedGoals,
    consistencyAnalysis,
    adaptiveAdjustments,
  };
}

function getEffectiveAiConfig(state) {
  const apiKey = (state.aiConfig?.apiKey || process.env.GEMINI_API_KEY || '').trim();
  const model = (state.aiConfig?.model || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  return { apiKey, model };
}

async function callGeminiApi(apiKey, model, body) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error?.message || `Gemini API error (${res.status})`);
    err.status = res.status;
    err.retryAfterSec = Number(res.headers.get('retry-after')) || 0;
    throw err;
  }
  return data;
}

function createGeminiRateLimiter(store) {
  let rpmTimestamps = [];
  let lastRequestAt = 0;
  let queue = Promise.resolve();

  function getLimits(model) {
    const isPro = typeof model === 'string' && model.includes('pro');
    return isPro
      ? { rpm: 4, daily: 50, minSpacingMs: 6000 }
      : { rpm: 10, daily: 200, minSpacingMs: 4000 };
  }

  function pruneWindow(now) {
    rpmTimestamps = rpmTimestamps.filter((ts) => now - ts < 60_000);
  }

  function getDailyUsed(todayKey) {
    const usage = store.getState().aiUsage;
    if (!usage || usage.date !== todayKey) return 0;
    return usage.count || 0;
  }

  function getStatus(model) {
    const now = Date.now();
    pruneWindow(now);
    const todayKey = new Date(now).toISOString().slice(0, 10);
    const limits = getLimits(model);
    return {
      rpmUsed: rpmTimestamps.length,
      rpmLimit: limits.rpm,
      dailyUsed: getDailyUsed(todayKey),
      dailyLimit: limits.daily,
      minSpacingMs: limits.minSpacingMs,
    };
  }

  function acquire(model) {
    const run = queue.then(async () => {
      const limits = getLimits(model);
      let now = Date.now();
      const todayKey = new Date(now).toISOString().slice(0, 10);

      if (getDailyUsed(todayKey) >= limits.daily) {
        const err = new Error(`Daily free-tier limit (${limits.daily}/day) reached. Using local engine.`);
        err.code = 'DAILY_LIMIT_REACHED';
        throw err;
      }

      // Space out burst requests (e.g. multi-step tool calls) to stay friendly to free tier
      const elapsed = now - lastRequestAt;
      if (lastRequestAt > 0 && elapsed < limits.minSpacingMs) {
        await new Promise((r) => setTimeout(r, limits.minSpacingMs - elapsed));
        now = Date.now();
      }

      pruneWindow(now);
      if (rpmTimestamps.length >= limits.rpm) {
        const oldest = rpmTimestamps[0];
        const waitMs = 60_000 - (now - oldest) + 150;
        if (waitMs > 15_000) {
          const err = new Error(`Free-tier RPM limit (${limits.rpm}/min) reached. Retry in ${Math.ceil(waitMs / 1000)}s.`);
          err.code = 'RPM_LIMIT_REACHED';
          err.retryAfterSec = Math.ceil(waitMs / 1000);
          throw err;
        }
        await new Promise((r) => setTimeout(r, waitMs));
        now = Date.now();
        pruneWindow(now);
      }

      lastRequestAt = now;
      rpmTimestamps.push(now);
      store.update((draft) => {
        if (!draft.aiUsage || draft.aiUsage.date !== todayKey) {
          draft.aiUsage = { date: todayKey, count: 1 };
        } else {
          draft.aiUsage.count = (draft.aiUsage.count || 0) + 1;
        }
      });
    });

    queue = run.catch(() => {});
    return run;
  }

  return { acquire, getStatus };
}

async function callGeminiWithRetry(rateLimiter, apiKey, model, body) {
  await rateLimiter.acquire(model);
  try {
    return await callGeminiApi(apiKey, model, body);
  } catch (err) {
    if (err.status === 429) {
      const waitMs = Math.min(8000, Math.max(2500, (err.retryAfterSec || 3) * 1000));
      await new Promise((r) => setTimeout(r, waitMs));
      await rateLimiter.acquire(model);
      return await callGeminiApi(apiKey, model, body);
    }
    throw err;
  }
}

function executeAgentToolCall(store, name, args = {}, todayStr) {
  if (name === 'add_habit') {
    const habitName = typeof args.name === 'string' ? args.name.trim().slice(0, 80) : '';
    if (!habitName) return { error: 'Habit name required' };
    const habit = {
      id: crypto.randomUUID(),
      name: habitName,
      icon: typeof args.icon === 'string' && args.icon.trim() ? args.icon.trim().slice(0, 8) : '✨',
      color: typeof args.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(args.color) ? args.color : '#4f46e5',
      category: typeof args.category === 'string' && args.category.trim() ? args.category.trim().slice(0, 24) : 'General',
      archived: false,
      completedDates: [],
      createdAt: new Date().toISOString(),
    };
    store.update((draft) => { draft.habits.push(habit); });
    return { ok: true, summary: `Added habit "${habit.name}" (${habit.category})`, habit };
  }

  if (name === 'create_goal') {
    const title = typeof args.title === 'string' ? args.title.trim().slice(0, 100) : '';
    if (!title) return { error: 'Goal title required' };
    const milestones = Array.isArray(args.milestones)
      ? args.milestones.filter((m) => typeof m === 'string' && m.trim()).map((m) => ({
          id: crypto.randomUUID(),
          title: m.trim().slice(0, 100),
          done: false,
          completedAt: null,
        }))
      : [];
    const goal = {
      id: crypto.randomUUID(),
      title,
      description: typeof args.description === 'string' ? args.description.trim().slice(0, 300) : '',
      category: typeof args.category === 'string' && args.category.trim() ? args.category.trim().slice(0, 24) : 'General',
      targetDate: isValidDateStr(args.targetDate) ? args.targetDate : '',
      targetPeriod: ['weekly', 'monthly', 'none'].includes(args.targetPeriod) ? args.targetPeriod : 'none',
      targetCount: Number(args.targetCount) > 0 ? Math.min(100, Math.floor(Number(args.targetCount))) : 0,
      linkedHabitIds: [],
      milestones,
      status: 'active',
      completedAt: null,
      createdAt: new Date().toISOString(),
    };
    store.update((draft) => { draft.goals.push(goal); });
    return { ok: true, summary: `Created goal "${goal.title}" with ${milestones.length} milestone(s)`, goal };
  }

  if (name === 'add_task') {
    const title = typeof args.title === 'string' ? args.title.trim().slice(0, 100) : '';
    if (!title) return { error: 'Task title required' };
    const task = {
      id: crypto.randomUUID(),
      title,
      date: isValidDateStr(args.date) ? args.date : todayStr,
      priority: ['low', 'medium', 'high'].includes(args.priority) ? args.priority : 'medium',
      done: false,
      createdAt: new Date().toISOString(),
    };
    store.update((draft) => { draft.tasks.push(task); });
    return { ok: true, summary: `Added daily task "${task.title}" (${task.priority})`, task };
  }

  if (name === 'adjust_goal_target') {
    const goalId = args.goalId;
    const targetCount = Math.max(1, Math.min(100, Math.floor(Number(args.targetCount) || 1)));
    let updated = null;
    store.update((draft) => {
      const g = draft.goals.find((item) => item.id === goalId);
      if (g) {
        g.targetCount = targetCount;
        updated = g;
      }
    });
    if (!updated) return { error: 'Goal not found' };
    return { ok: true, summary: `Adjusted "${updated.title}" target to ${targetCount}`, goal: updated };
  }

  return { error: `Unknown tool: ${name}` };
}

export function createStore(dbPath) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const upstashUrl = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
  const upstashToken = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  const useUpstash = Boolean(upstashUrl && upstashToken);
  const upstashKey = process.env.FLOW_REMOTE_KEY || 'flow_db';

  function normalizeState(data) {
    if (!data.secret) {
      data.secret = process.env.FLOW_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
    }
    if (!Array.isArray(data.habits)) data.habits = [];
    if (!data.notes || typeof data.notes !== 'object') data.notes = {};
    if (!Array.isArray(data.goals)) data.goals = [];
    if (!Array.isArray(data.tasks)) data.tasks = [];
    if (!Array.isArray(data.rewards)) {
      data.rewards = [
        { id: 'r-coffee', title: 'Favorite Coffee / Treat', cost: 50, icon: '☕' },
        { id: 'r-movie', title: 'Movie Night', cost: 120, icon: '🎬' },
        { id: 'r-rest', title: 'Guilt-Free Break Hour', cost: 80, icon: '🎮' },
      ];
    }
    if (!Array.isArray(data.redemptions)) data.redemptions = [];
    if (!data.profile || typeof data.profile !== 'object') {
      data.profile = { xp: 0, coins: 0, claimedChallenges: [] };
    }
    if (!Array.isArray(data.profile.claimedChallenges)) data.profile.claimedChallenges = [];
    if (!data.aiConfig || typeof data.aiConfig !== 'object') {
      data.aiConfig = { apiKey: '', model: 'gemini-3.5-flash-lite' };
    }
    if (data.aiConfig.model === 'gemini-2.5-flash') {
      data.aiConfig.model = 'gemini-3.5-flash-lite';
    }
    if (!data.aiUsage || typeof data.aiUsage !== 'object') {
      data.aiUsage = { date: '', count: 0 };
    }
    if (!data.user && process.env.FLOW_USERNAME && process.env.FLOW_PASSWORD) {
      data.user = {
        username: process.env.FLOW_USERNAME.trim(),
        passwordHash: hashPassword(process.env.FLOW_PASSWORD),
        createdAt: new Date().toISOString(),
      };
    }
    return data;
  }

  function loadLocal() {
    if (!fs.existsSync(dbPath)) {
      const initial = normalizeState({
        secret: process.env.FLOW_SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
        user: null,
        habits: [],
        notes: {},
        goals: [],
        tasks: [],
      });
      saveLocal(initial);
      return initial;
    }
    const raw = fs.readFileSync(dbPath, 'utf8');
    return normalizeState(JSON.parse(raw));
  }

  function saveLocal(data) {
    const tmpPath = `${dbPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, dbPath);
  }

  let remoteQueue = Promise.resolve();
  function syncToUpstash(data) {
    if (!useUpstash) return;
    const payload = JSON.stringify(data);
    remoteQueue = remoteQueue
      .then(() =>
        fetch(`${upstashUrl}/set/${encodeURIComponent(upstashKey)}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${upstashToken}`,
            'Content-Type': 'text/plain; charset=utf-8',
          },
          body: payload,
        })
      )
      .catch((err) => {
        console.error('Upstash sync error:', err.message);
      });
  }

  let state = loadLocal();

  const ready = useUpstash
    ? fetch(`${upstashUrl}/get/${encodeURIComponent(upstashKey)}`, {
        headers: { Authorization: `Bearer ${upstashToken}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (json && typeof json.result === 'string' && json.result.trim()) {
            state = normalizeState(JSON.parse(json.result));
            saveLocal(state);
          } else {
            syncToUpstash(state);
          }
        })
        .catch((err) => {
          console.error('Upstash load error:', err.message);
        })
    : Promise.resolve();

  return {
    ready,
    isRemoteEnabled: () => useUpstash,
    getState: () => state,
    update: (mutator) => {
      const result = mutator(state);
      saveLocal(state);
      syncToUpstash(state);
      return result;
    },
  };
}

export function createServer({
  dbPath = path.join(process.env.FLOW_DATA_DIR || path.join(__dirname, 'data'), 'db.json'),
  publicDir = path.join(__dirname, 'public'),
} = {}) {
  const store = createStore(dbPath);
  const resolvedPublicDir = path.resolve(publicDir);
  const rateLimiter = createGeminiRateLimiter(store);
  let coachAiCache = { hash: '', data: null, expiresAt: 0 };

  function buildCookieHeader(req, value, maxAgeSeconds) {
    const isHttps = req.headers['x-forwarded-proto'] === 'https' || Boolean(req.socket?.encrypted);
    const parts = [
      `${SESSION_COOKIE}=${encodeURIComponent(value)}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${maxAgeSeconds}`,
    ];
    if (isHttps) parts.push('Secure');
    return parts.join('; ');
  }

  function getAuthenticatedUser(req) {
    const state = store.getState();
    if (!state.user) return null;
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE];
    const payload = verifyToken(token, state.secret);
    if (!payload || payload.u !== state.user.username) return null;
    return state.user;
  }

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;
    const method = req.method || 'GET';

    // API routes
    if (pathname.startsWith('/api/')) {
      try {
        await store.ready;
        if (method === 'GET' && pathname === '/api/health') {
          return sendJson(res, 200, { ok: true, remoteSync: store.isRemoteEnabled() ? 'upstash' : 'local-only' });
        }

        if (method === 'GET' && pathname === '/api/auth/status') {
          const state = store.getState();
          const user = getAuthenticatedUser(req);
          return sendJson(res, 200, {
            initialized: Boolean(state.user),
            authenticated: Boolean(user),
            username: user ? user.username : null,
          });
        }

        if (method === 'POST' && pathname === '/api/auth/setup') {
          const state = store.getState();
          if (state.user) {
            return sendJson(res, 409, { error: 'Account already initialized. Please sign in.' });
          }
          const body = await readJsonBody(req);
          const username = typeof body.username === 'string' ? body.username.trim() : '';
          const password = typeof body.password === 'string' ? body.password : '';
          if (username.length < 2 || username.length > 40) {
            return sendJson(res, 400, { error: 'Username must be between 2 and 40 characters.' });
          }
          if (password.length < 6) {
            return sendJson(res, 400, { error: 'Password must be at least 6 characters.' });
          }

          store.update((draft) => {
            draft.user = {
              username,
              passwordHash: hashPassword(password),
              createdAt: new Date().toISOString(),
            };
          });

          const token = signToken({ u: username, exp: Date.now() + SESSION_TTL_MS }, store.getState().secret);
          return sendJson(
            res,
            201,
            { authenticated: true, username },
            { 'Set-Cookie': buildCookieHeader(req, token, Math.floor(SESSION_TTL_MS / 1000)) }
          );
        }

        if (method === 'POST' && pathname === '/api/auth/login') {
          const state = store.getState();
          if (!state.user) {
            return sendJson(res, 400, { error: 'No account exists yet. Create your account first.' });
          }
          const body = await readJsonBody(req);
          const username = typeof body.username === 'string' ? body.username.trim() : '';
          const password = typeof body.password === 'string' ? body.password : '';

          if (username !== state.user.username || !verifyPassword(password, state.user.passwordHash)) {
            return sendJson(res, 401, { error: 'Invalid username or password.' });
          }

          const token = signToken({ u: state.user.username, exp: Date.now() + SESSION_TTL_MS }, state.secret);
          return sendJson(
            res,
            200,
            { authenticated: true, username: state.user.username },
            { 'Set-Cookie': buildCookieHeader(req, token, Math.floor(SESSION_TTL_MS / 1000)) }
          );
        }

        if (method === 'POST' && pathname === '/api/auth/logout') {
          return sendJson(
            res,
            200,
            { authenticated: false },
            { 'Set-Cookie': buildCookieHeader(req, '', 0) }
          );
        }

        // Protected routes below
        const user = getAuthenticatedUser(req);
        if (!user) {
          return sendJson(res, 401, { error: 'Authentication required.' });
        }

        if (method === 'POST' && pathname === '/api/auth/password') {
          const body = await readJsonBody(req);
          const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
          const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
          if (!verifyPassword(currentPassword, user.passwordHash)) {
            return sendJson(res, 401, { error: 'Current password is incorrect.' });
          }
          if (newPassword.length < 6) {
            return sendJson(res, 400, { error: 'New password must be at least 6 characters.' });
          }
          store.update((draft) => {
            draft.user.passwordHash = hashPassword(newPassword);
          });
          return sendJson(res, 200, { ok: true });
        }

        if (method === 'GET' && pathname === '/api/habits') {
          const state = store.getState();
          return sendJson(res, 200, { habits: state.habits });
        }

        if (method === 'POST' && pathname === '/api/habits') {
          const body = await readJsonBody(req);
          const name = typeof body.name === 'string' ? body.name.trim() : '';
          const icon = typeof body.icon === 'string' && body.icon.trim() ? body.icon.trim().slice(0, 8) : '✨';
          const color = typeof body.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.color)
            ? body.color
            : '#4f46e5';
          const category = typeof body.category === 'string' && body.category.trim()
            ? body.category.trim().slice(0, 24)
            : 'General';

          if (!name || name.length > 80) {
            return sendJson(res, 400, { error: 'Habit name must be between 1 and 80 characters.' });
          }

          const habit = {
            id: crypto.randomUUID(),
            name,
            icon,
            color,
            category,
            archived: false,
            completedDates: [],
            createdAt: new Date().toISOString(),
          };

          store.update((draft) => {
            draft.habits.push(habit);
          });
          return sendJson(res, 201, { habit });
        }

        if (method === 'POST' && pathname === '/api/habits/reorder') {
          const body = await readJsonBody(req);
          const orderedIds = Array.isArray(body.orderedIds) ? body.orderedIds : null;
          if (!orderedIds) {
            return sendJson(res, 400, { error: 'orderedIds array is required.' });
          }
          store.update((draft) => {
            const byId = new Map(draft.habits.map((h) => [h.id, h]));
            const reordered = [];
            for (const id of orderedIds) {
              if (byId.has(id)) {
                reordered.push(byId.get(id));
                byId.delete(id);
              }
            }
            for (const remaining of byId.values()) {
              reordered.push(remaining);
            }
            draft.habits = reordered;
          });
          return sendJson(res, 200, { habits: store.getState().habits });
        }

        const habitPatchMatch = pathname.match(/^\/api\/habits\/([^/]+)$/);
        if (method === 'PATCH' && habitPatchMatch) {
          const habitId = decodeURIComponent(habitPatchMatch[1]);
          const body = await readJsonBody(req);
          let updatedHabit = null;
          let validationError = null;

          store.update((draft) => {
            const habit = draft.habits.find((h) => h.id === habitId);
            if (!habit) return;
            if (body.name !== undefined) {
              const name = typeof body.name === 'string' ? body.name.trim() : '';
              if (!name || name.length > 80) {
                validationError = 'Habit name must be between 1 and 80 characters.';
                return;
              }
              habit.name = name;
            }
            if (typeof body.icon === 'string' && body.icon.trim()) {
              habit.icon = body.icon.trim().slice(0, 8);
            }
            if (typeof body.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.color)) {
              habit.color = body.color;
            }
            if (typeof body.category === 'string' && body.category.trim()) {
              habit.category = body.category.trim().slice(0, 24);
            }
            if (typeof body.archived === 'boolean') {
              habit.archived = body.archived;
            }
            updatedHabit = habit;
          });

          if (validationError) {
            return sendJson(res, 400, { error: validationError });
          }
          if (!updatedHabit) {
            return sendJson(res, 404, { error: 'Habit not found.' });
          }
          return sendJson(res, 200, { habit: updatedHabit });
        }

        if (method === 'GET' && pathname === '/api/notes') {
          const state = store.getState();
          return sendJson(res, 200, { notes: state.notes || {} });
        }

        if (method === 'POST' && pathname === '/api/notes') {
          const body = await readJsonBody(req);
          const date = body.date;
          const text = typeof body.text === 'string' ? body.text.trim().slice(0, 1000) : '';
          if (!isValidDateStr(date)) {
            return sendJson(res, 400, { error: 'Invalid date format. Expected YYYY-MM-DD.' });
          }
          store.update((draft) => {
            if (!draft.notes) draft.notes = {};
            if (text) {
              draft.notes[date] = text;
            } else {
              delete draft.notes[date];
            }
          });
          return sendJson(res, 200, { date, text });
        }

        if (method === 'GET' && pathname === '/api/export') {
          const state = store.getState();
          return sendJson(res, 200, {
            exportedAt: new Date().toISOString(),
            habits: state.habits,
            notes: state.notes || {},
            goals: state.goals || [],
            tasks: state.tasks || [],
            rewards: state.rewards || [],
            redemptions: state.redemptions || [],
            profile: state.profile || { xp: 0, coins: 0, claimedChallenges: [] },
          });
        }

        if (method === 'POST' && pathname === '/api/import') {
          const body = await readJsonBody(req);
          if (!Array.isArray(body.habits)) {
            return sendJson(res, 400, { error: 'Invalid backup format: habits array required.' });
          }
          const sanitizedHabits = body.habits
            .filter((h) => h && typeof h.name === 'string' && h.name.trim())
            .map((h) => ({
              id: typeof h.id === 'string' && h.id ? h.id : crypto.randomUUID(),
              name: h.name.trim().slice(0, 80),
              icon: typeof h.icon === 'string' && h.icon.trim() ? h.icon.trim().slice(0, 8) : '✨',
              color: typeof h.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(h.color) ? h.color : '#4f46e5',
              category: typeof h.category === 'string' && h.category.trim() ? h.category.trim().slice(0, 24) : 'General',
              archived: Boolean(h.archived),
              completedDates: Array.isArray(h.completedDates)
                ? [...new Set(h.completedDates.filter(isValidDateStr))].sort()
                : [],
              createdAt: typeof h.createdAt === 'string' ? h.createdAt : new Date().toISOString(),
            }));

          const sanitizedNotes = {};
          if (body.notes && typeof body.notes === 'object') {
            for (const [k, v] of Object.entries(body.notes)) {
              if (isValidDateStr(k) && typeof v === 'string' && v.trim()) {
                sanitizedNotes[k] = v.trim().slice(0, 1000);
              }
            }
          }

          store.update((draft) => {
            draft.habits = sanitizedHabits;
            draft.notes = sanitizedNotes;
            if (Array.isArray(body.goals)) draft.goals = body.goals;
            if (Array.isArray(body.tasks)) draft.tasks = body.tasks;
            if (Array.isArray(body.rewards)) draft.rewards = body.rewards;
            if (Array.isArray(body.redemptions)) draft.redemptions = body.redemptions;
            if (body.profile && typeof body.profile === 'object') draft.profile = body.profile;
          });
          return sendJson(res, 200, {
            ok: true,
            habitsCount: sanitizedHabits.length,
            notesCount: Object.keys(sanitizedNotes).length,
          });
        }

        const habitToggleMatch = pathname.match(/^\/api\/habits\/([^/]+)\/toggle$/);
        if (method === 'POST' && habitToggleMatch) {
          const habitId = decodeURIComponent(habitToggleMatch[1]);
          const body = await readJsonBody(req);
          const date = body.date;
          if (!isValidDateStr(date)) {
            return sendJson(res, 400, { error: 'Invalid date format. Expected YYYY-MM-DD.' });
          }

          let updatedHabit = null;
          let addedCompletion = false;
          store.update((draft) => {
            const habit = draft.habits.find((h) => h.id === habitId);
            if (!habit) return;
            if (!Array.isArray(habit.completedDates)) habit.completedDates = [];
            if (!draft.profile) draft.profile = { xp: 0, coins: 0, claimedChallenges: [] };
            const idx = habit.completedDates.indexOf(date);
            if (idx === -1) {
              habit.completedDates.push(date);
              habit.completedDates.sort();
              draft.profile.xp = (draft.profile.xp || 0) + 10;
              draft.profile.coins = (draft.profile.coins || 0) + 10;
              addedCompletion = true;
            } else {
              habit.completedDates.splice(idx, 1);
              draft.profile.xp = Math.max(0, (draft.profile.xp || 0) - 10);
              draft.profile.coins = Math.max(0, (draft.profile.coins || 0) - 10);
            }
            updatedHabit = habit;
          });

          if (!updatedHabit) {
            return sendJson(res, 404, { error: 'Habit not found.' });
          }
          return sendJson(res, 200, {
            habit: updatedHabit,
            xpDelta: addedCompletion ? 10 : -10,
            profile: store.getState().profile,
          });
        }

        // Goals API
        if (method === 'GET' && pathname === '/api/goals') {
          return sendJson(res, 200, { goals: store.getState().goals || [] });
        }

        if (method === 'POST' && pathname === '/api/goals') {
          const body = await readJsonBody(req);
          const title = typeof body.title === 'string' ? body.title.trim() : '';
          if (!title || title.length > 100) {
            return sendJson(res, 400, { error: 'Goal title must be between 1 and 100 characters.' });
          }
          const goal = {
            id: crypto.randomUUID(),
            title,
            description: typeof body.description === 'string' ? body.description.trim().slice(0, 300) : '',
            category: typeof body.category === 'string' && body.category.trim() ? body.category.trim().slice(0, 24) : 'General',
            targetDate: isValidDateStr(body.targetDate) ? body.targetDate : '',
            targetPeriod: ['weekly', 'monthly', 'none'].includes(body.targetPeriod) ? body.targetPeriod : 'none',
            targetCount: Number(body.targetCount) > 0 ? Math.min(100, Math.floor(Number(body.targetCount))) : 0,
            linkedHabitIds: Array.isArray(body.linkedHabitIds) ? body.linkedHabitIds.filter((id) => typeof id === 'string') : [],
            milestones: Array.isArray(body.milestones)
              ? body.milestones
                  .filter((m) => m && typeof m.title === 'string' && m.title.trim())
                  .map((m) => ({ id: crypto.randomUUID(), title: m.title.trim().slice(0, 100), done: false, completedAt: null }))
              : [],
            status: 'active',
            completedAt: null,
            createdAt: new Date().toISOString(),
          };
          store.update((draft) => {
            draft.goals.push(goal);
          });
          return sendJson(res, 201, { goal });
        }

        const goalMatch = pathname.match(/^\/api\/goals\/([^/]+)$/);
        if (method === 'PATCH' && goalMatch) {
          const goalId = decodeURIComponent(goalMatch[1]);
          const body = await readJsonBody(req);
          let updatedGoal = null;
          let xpDelta = 0;
          store.update((draft) => {
            const goal = draft.goals.find((g) => g.id === goalId);
            if (!goal) return;
            if (typeof body.title === 'string' && body.title.trim()) goal.title = body.title.trim().slice(0, 100);
            if (typeof body.description === 'string') goal.description = body.description.trim().slice(0, 300);
            if (typeof body.category === 'string' && body.category.trim()) goal.category = body.category.trim().slice(0, 24);
            if (body.targetDate !== undefined) goal.targetDate = isValidDateStr(body.targetDate) ? body.targetDate : '';
            if (['weekly', 'monthly', 'none'].includes(body.targetPeriod)) goal.targetPeriod = body.targetPeriod;
            if (body.targetCount !== undefined) {
              goal.targetCount = Number(body.targetCount) > 0 ? Math.min(100, Math.floor(Number(body.targetCount))) : 0;
            }
            if (Array.isArray(body.linkedHabitIds)) {
              goal.linkedHabitIds = body.linkedHabitIds.filter((id) => typeof id === 'string');
            }
            if (['active', 'completed', 'archived'].includes(body.status) && body.status !== goal.status) {
              const prevStatus = goal.status;
              goal.status = body.status;
              if (body.status === 'completed' && prevStatus !== 'completed') {
                goal.completedAt = new Date().toISOString();
                draft.profile.xp = (draft.profile.xp || 0) + 100;
                draft.profile.coins = (draft.profile.coins || 0) + 100;
                xpDelta = 100;
              } else if (body.status === 'active') {
                goal.completedAt = null;
              }
            }
            updatedGoal = goal;
          });
          if (!updatedGoal) return sendJson(res, 404, { error: 'Goal not found.' });
          return sendJson(res, 200, { goal: updatedGoal, xpDelta, profile: store.getState().profile });
        }

        if (method === 'DELETE' && goalMatch) {
          const goalId = decodeURIComponent(goalMatch[1]);
          let removed = false;
          store.update((draft) => {
            const idx = draft.goals.findIndex((g) => g.id === goalId);
            if (idx !== -1) {
              draft.goals.splice(idx, 1);
              removed = true;
            }
          });
          if (!removed) return sendJson(res, 404, { error: 'Goal not found.' });
          return sendJson(res, 200, { ok: true });
        }

        const milestoneAddMatch = pathname.match(/^\/api\/goals\/([^/]+)\/milestones$/);
        if (method === 'POST' && milestoneAddMatch) {
          const goalId = decodeURIComponent(milestoneAddMatch[1]);
          const body = await readJsonBody(req);
          const title = typeof body.title === 'string' ? body.title.trim() : '';
          if (!title || title.length > 100) {
            return sendJson(res, 400, { error: 'Milestone title must be between 1 and 100 characters.' });
          }
          let updatedGoal = null;
          store.update((draft) => {
            const goal = draft.goals.find((g) => g.id === goalId);
            if (!goal) return;
            if (!Array.isArray(goal.milestones)) goal.milestones = [];
            goal.milestones.push({ id: crypto.randomUUID(), title, done: false, completedAt: null });
            updatedGoal = goal;
          });
          if (!updatedGoal) return sendJson(res, 404, { error: 'Goal not found.' });
          return sendJson(res, 201, { goal: updatedGoal });
        }

        const milestoneToggleMatch = pathname.match(/^\/api\/goals\/([^/]+)\/milestones\/([^/]+)\/toggle$/);
        if (method === 'POST' && milestoneToggleMatch) {
          const goalId = decodeURIComponent(milestoneToggleMatch[1]);
          const milestoneId = decodeURIComponent(milestoneToggleMatch[2]);
          let updatedGoal = null;
          let completedNow = false;
          store.update((draft) => {
            const goal = draft.goals.find((g) => g.id === goalId);
            if (!goal || !Array.isArray(goal.milestones)) return;
            const m = goal.milestones.find((item) => item.id === milestoneId);
            if (!m) return;
            m.done = !m.done;
            m.completedAt = m.done ? new Date().toISOString() : null;
            completedNow = m.done;
            const delta = m.done ? 30 : -30;
            draft.profile.xp = Math.max(0, (draft.profile.xp || 0) + delta);
            draft.profile.coins = Math.max(0, (draft.profile.coins || 0) + delta);
            updatedGoal = goal;
          });
          if (!updatedGoal) return sendJson(res, 404, { error: 'Goal or milestone not found.' });
          return sendJson(res, 200, {
            goal: updatedGoal,
            completedNow,
            xpDelta: completedNow ? 30 : -30,
            profile: store.getState().profile,
          });
        }

        const milestoneDeleteMatch = pathname.match(/^\/api\/goals\/([^/]+)\/milestones\/([^/]+)$/);
        if (method === 'DELETE' && milestoneDeleteMatch) {
          const goalId = decodeURIComponent(milestoneDeleteMatch[1]);
          const milestoneId = decodeURIComponent(milestoneDeleteMatch[2]);
          let updatedGoal = null;
          store.update((draft) => {
            const goal = draft.goals.find((g) => g.id === goalId);
            if (!goal || !Array.isArray(goal.milestones)) return;
            goal.milestones = goal.milestones.filter((m) => m.id !== milestoneId);
            updatedGoal = goal;
          });
          if (!updatedGoal) return sendJson(res, 404, { error: 'Goal not found.' });
          return sendJson(res, 200, { goal: updatedGoal });
        }

        // Daily Tasks API
        if (method === 'GET' && pathname === '/api/tasks') {
          return sendJson(res, 200, { tasks: store.getState().tasks || [] });
        }

        if (method === 'POST' && pathname === '/api/tasks') {
          const body = await readJsonBody(req);
          const title = typeof body.title === 'string' ? body.title.trim() : '';
          if (!title || title.length > 100) {
            return sendJson(res, 400, { error: 'Task title must be between 1 and 100 characters.' });
          }
          const task = {
            id: crypto.randomUUID(),
            title,
            date: isValidDateStr(body.date) ? body.date : new Date().toISOString().slice(0, 10),
            priority: ['low', 'medium', 'high'].includes(body.priority) ? body.priority : 'medium',
            done: false,
            createdAt: new Date().toISOString(),
          };
          store.update((draft) => {
            draft.tasks.push(task);
          });
          return sendJson(res, 201, { task });
        }

        const taskToggleMatch = pathname.match(/^\/api\/tasks\/([^/]+)\/toggle$/);
        if (method === 'POST' && taskToggleMatch) {
          const taskId = decodeURIComponent(taskToggleMatch[1]);
          let updatedTask = null;
          store.update((draft) => {
            const task = draft.tasks.find((t) => t.id === taskId);
            if (!task) return;
            task.done = !task.done;
            const delta = task.done ? 15 : -15;
            draft.profile.xp = Math.max(0, (draft.profile.xp || 0) + delta);
            draft.profile.coins = Math.max(0, (draft.profile.coins || 0) + delta);
            updatedTask = task;
          });
          if (!updatedTask) return sendJson(res, 404, { error: 'Task not found.' });
          return sendJson(res, 200, {
            task: updatedTask,
            xpDelta: updatedTask.done ? 15 : -15,
            profile: store.getState().profile,
          });
        }

        const taskDeleteMatch = pathname.match(/^\/api\/tasks\/([^/]+)$/);
        if (method === 'DELETE' && taskDeleteMatch) {
          const taskId = decodeURIComponent(taskDeleteMatch[1]);
          let removed = false;
          store.update((draft) => {
            const idx = draft.tasks.findIndex((t) => t.id === taskId);
            if (idx !== -1) {
              draft.tasks.splice(idx, 1);
              removed = true;
            }
          });
          if (!removed) return sendJson(res, 404, { error: 'Task not found.' });
          return sendJson(res, 200, { ok: true });
        }

        if (method === 'GET' && pathname === '/api/ai/config') {
          const { apiKey, model } = getEffectiveAiConfig(store.getState());
          return sendJson(res, 200, {
            configured: Boolean(apiKey),
            model,
            maskedKey: apiKey ? `${apiKey.slice(0, 4)}...${apiKey.slice(-4)}` : '',
            usage: rateLimiter.getStatus(model),
          });
        }

        if (method === 'POST' && pathname === '/api/ai/config') {
          const body = await readJsonBody(req);
          const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : undefined;
          const model = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : 'gemini-2.5-flash';
          store.update((draft) => {
            if (!draft.aiConfig) draft.aiConfig = { apiKey: '', model: 'gemini-2.5-flash' };
            if (apiKey !== undefined) draft.aiConfig.apiKey = apiKey;
            draft.aiConfig.model = model;
          });
          coachAiCache = { hash: '', data: null, expiresAt: 0 };
          const effective = getEffectiveAiConfig(store.getState());
          return sendJson(res, 200, {
            configured: Boolean(effective.apiKey),
            model: effective.model,
            maskedKey: effective.apiKey ? `${effective.apiKey.slice(0, 4)}...${effective.apiKey.slice(-4)}` : '',
            usage: rateLimiter.getStatus(effective.model),
          });
        }

        if (method === 'POST' && pathname === '/api/agent/chat') {
          const body = await readJsonBody(req);
          const message = typeof body.message === 'string' ? body.message.trim() : '';
          if (!message) return sendJson(res, 400, { error: 'Message is required.' });
          const todayStr = isValidDateStr(body.date) ? body.date : new Date().toISOString().slice(0, 10);
          const localHour = Number.isFinite(Number(body.hour)) ? Number(body.hour) : new Date().getHours();

          const currentState = store.getState();
          const baseReport = buildCoachReport(currentState, todayStr, localHour);
          const { apiKey, model } = getEffectiveAiConfig(currentState);

          if (!apiKey) {
            return sendJson(res, 200, {
              source: 'local',
              reply: `${baseReport.motivation}\n\nWeekly summary: ${baseReport.weeklyReview.summary}\n\nTip: Add your Gemini API key in Settings → AI Agent to enable live conversational coaching and autonomous tool actions.`,
              actionsTaken: [],
            });
          }

          const contextSnapshot = {
            today: todayStr,
            localHour,
            habits: (currentState.habits || []).filter((h) => !h.archived).map((h) => ({
              id: h.id,
              name: h.name,
              category: h.category,
              completedDatesCount: (h.completedDates || []).length,
              doneToday: (h.completedDates || []).includes(todayStr),
            })),
            goals: (currentState.goals || []).filter((g) => g.status === 'active').map((g) => ({
              id: g.id,
              title: g.title,
              category: g.category,
              targetDate: g.targetDate,
              targetPeriod: g.targetPeriod,
              targetCount: g.targetCount,
              milestones: g.milestones,
            })),
            tasksToday: (currentState.tasks || []).filter((t) => t.date === todayStr),
            analytics: baseReport,
          };

          const toolDeclarations = [
            {
              name: 'add_habit',
              description: 'Create a new daily habit for the user.',
              parameters: {
                type: 'OBJECT',
                properties: {
                  name: { type: 'STRING', description: 'Short habit name' },
                  category: { type: 'STRING', description: 'Health, Fitness, Mind, Work, Life, or General' },
                  icon: { type: 'STRING', description: 'Single emoji icon' },
                  color: { type: 'STRING', description: 'Hex color like #4f46e5' },
                },
                required: ['name'],
              },
            },
            {
              name: 'create_goal',
              description: 'Create a new long-term goal with optional milestones.',
              parameters: {
                type: 'OBJECT',
                properties: {
                  title: { type: 'STRING' },
                  description: { type: 'STRING' },
                  category: { type: 'STRING' },
                  targetDate: { type: 'STRING', description: 'YYYY-MM-DD' },
                  targetPeriod: { type: 'STRING', description: 'weekly, monthly, or none' },
                  targetCount: { type: 'INTEGER' },
                  milestones: { type: 'ARRAY', items: { type: 'STRING' } },
                },
                required: ['title'],
              },
            },
            {
              name: 'add_task',
              description: 'Add a daily task for the user.',
              parameters: {
                type: 'OBJECT',
                properties: {
                  title: { type: 'STRING' },
                  priority: { type: 'STRING', description: 'low, medium, or high' },
                  date: { type: 'STRING', description: 'YYYY-MM-DD' },
                },
                required: ['title'],
              },
            },
            {
              name: 'adjust_goal_target',
              description: 'Adjust the weekly/monthly targetCount of an existing goal.',
              parameters: {
                type: 'OBJECT',
                properties: {
                  goalId: { type: 'STRING' },
                  targetCount: { type: 'INTEGER' },
                },
                required: ['goalId', 'targetCount'],
              },
            },
          ];

          const systemInstruction = {
            parts: [{
              text: `You are Flow's AI Habit Coach Agent. Be concise, encouraging, and practical. Use the provided user habit/goal/analytics JSON to give tailored advice, predictions, scheduling, and consistency analysis. When the user asks you to create a habit, goal, task, or adjust a goal target, call the appropriate tool(s). Current user context:\n${JSON.stringify(contextSnapshot)}`,
            }],
          };

          const contents = [{ role: 'user', parts: [{ text: message }] }];
          try {
            const firstResp = await callGeminiWithRetry(rateLimiter, apiKey, model, {
              systemInstruction,
              contents,
              tools: [{ functionDeclarations: toolDeclarations }],
            });

            const candidate = firstResp.candidates?.[0];
            const parts = candidate?.content?.parts || [];
            const functionCalls = parts.filter((p) => p.functionCall);
            const actionsTaken = [];

            if (functionCalls.length > 0) {
              const functionResponses = [];
              for (const part of functionCalls) {
                const { name, args } = part.functionCall;
                const result = executeAgentToolCall(store, name, args, todayStr);
                if (result.summary) actionsTaken.push(result.summary);
                functionResponses.push({
                  functionResponse: { name, response: { result } },
                });
              }

              const secondResp = await callGeminiWithRetry(rateLimiter, apiKey, model, {
                systemInstruction,
                contents: [
                  ...contents,
                  candidate.content,
                  { role: 'user', parts: functionResponses },
                ],
                tools: [{ functionDeclarations: toolDeclarations }],
              });
              const finalText = (secondResp.candidates?.[0]?.content?.parts || [])
                .map((p) => p.text)
                .filter(Boolean)
                .join('\n') || actionsTaken.join('\n');

              return sendJson(res, 200, {
                source: 'gemini',
                reply: finalText,
                actionsTaken,
                usage: rateLimiter.getStatus(model),
              });
            }

            const replyText = parts.map((p) => p.text).filter(Boolean).join('\n') || 'I analyzed your habits—keep building momentum!';
            return sendJson(res, 200, {
              source: 'gemini',
              reply: replyText,
              actionsTaken: [],
              usage: rateLimiter.getStatus(model),
            });
          } catch (err) {
            // Seamless fallback to local engine on rate-limit or transient 429
            if (err.code === 'DAILY_LIMIT_REACHED' || err.code === 'RPM_LIMIT_REACHED' || err.status === 429) {
              return sendJson(res, 200, {
                source: 'local',
                rateLimited: true,
                reply: `${baseReport.motivation}\n\nWeekly summary: ${baseReport.weeklyReview.summary}\n\n(${err.message})`,
                actionsTaken: [],
                usage: rateLimiter.getStatus(model),
              });
            }
            throw err;
          }
        }

        if (method === 'GET' && pathname === '/api/coach') {
          const todayParam = reqUrl.searchParams.get('date');
          const todayStr = isValidDateStr(todayParam) ? todayParam : new Date().toISOString().slice(0, 10);
          const hourParam = Number(reqUrl.searchParams.get('hour'));
          const localHour = Number.isFinite(hourParam) && hourParam >= 0 && hourParam <= 23
            ? hourParam
            : new Date().getHours();
          const currentState = store.getState();
          const report = buildCoachReport(currentState, todayStr, localHour);

          if (reqUrl.searchParams.get('ai') === '1') {
            const { apiKey, model } = getEffectiveAiConfig(currentState);
            if (apiKey) {
              const cachePayload = JSON.stringify({
                todayStr,
                model,
                habits: (currentState.habits || []).filter((h) => !h.archived).map((h) => [h.id, h.name, (h.completedDates || []).length]),
                goals: (currentState.goals || []).filter((g) => g.status === 'active').map((g) => [g.id, g.title, g.targetCount]),
              });
              const cacheHash = crypto.createHash('sha256').update(cachePayload).digest('hex');

              const forceRefresh = reqUrl.searchParams.get('force') === '1';
              if (!forceRefresh && coachAiCache.hash === cacheHash && Date.now() < coachAiCache.expiresAt && coachAiCache.data) {
                Object.assign(report, coachAiCache.data.patch);
                report.weeklyReview.summary = coachAiCache.data.weeklyReviewSummary;
                report.source = 'gemini';
                report.cached = true;
              } else {
                try {
                  const prompt = `You are an expert habit coach analyzing a user's habit tracker data. Analyze the JSON below and return a JSON object with:
- "motivation": string (1-2 sentences, context-aware encouragement for today)
- "weeklyReviewSummary": string (1-2 sentences summarizing the last 7 days vs prior week)
- "goalSuggestions": array of up to 3 objects { "name": string, "icon": string (1 emoji), "color": string (hex), "category": string, "reason": string } tailored to the user's goals (do not repeat existing habits)
- "smartRecommendations": array of up to 3 objects { "name": string, "icon": string (1 emoji), "color": string (hex), "category": string, "reason": string } based on activity patterns
- "personalizedGoals": array of up to 2 objects { "title": string, "category": string, "targetPeriod": "weekly"|"monthly", "targetCount": number, "reason": string } calibrated to current pace
- "consistencyAnalysis": array of objects { "name": string, "icon": string, "rate30": number, "diagnosis": string } explaining why struggling habits are failing
- "scheduling": array of objects { "name": string, "icon": string, "recommendedWindow": string, "bestDay": string }

User data:
${JSON.stringify({
  today: todayStr,
  localHour,
  habits: (currentState.habits || []).filter((h) => !h.archived).map((h) => ({
    name: h.name,
    category: h.category,
    totalCheckins: (h.completedDates || []).length,
    recentDates: (h.completedDates || []).slice(-14),
  })),
  goals: (currentState.goals || []).filter((g) => g.status === 'active').map((g) => ({
    title: g.title,
    category: g.category,
    targetDate: g.targetDate,
    targetPeriod: g.targetPeriod,
    targetCount: g.targetCount,
  })),
  baselineStats: {
    weeklyReview: report.weeklyReview,
    predictions: report.predictions,
    consistencyAnalysis: report.consistencyAnalysis,
    scheduling: report.scheduling,
  },
})}`;
                  const aiResp = await callGeminiWithRetry(rateLimiter, apiKey, model, {
                    contents: [{ role: 'user', parts: [{ text: prompt }] }],
                    generationConfig: { responseMimeType: 'application/json' },
                  });
                  const rawJson = aiResp.candidates?.[0]?.content?.parts?.[0]?.text;
                  if (rawJson) {
                    const parsed = JSON.parse(rawJson);
                    const patch = {};
                    if (typeof parsed.motivation === 'string' && parsed.motivation.trim()) {
                      patch.motivation = parsed.motivation.trim();
                    }
                    if (Array.isArray(parsed.goalSuggestions) && parsed.goalSuggestions.length > 0) {
                      patch.goalSuggestions = parsed.goalSuggestions.slice(0, 4);
                    }
                    if (Array.isArray(parsed.smartRecommendations) && parsed.smartRecommendations.length > 0) {
                      patch.smartRecommendations = parsed.smartRecommendations.slice(0, 3);
                    }
                    if (Array.isArray(parsed.personalizedGoals) && parsed.personalizedGoals.length > 0) {
                      patch.personalizedGoals = parsed.personalizedGoals.slice(0, 2);
                    }
                    if (Array.isArray(parsed.consistencyAnalysis) && parsed.consistencyAnalysis.length > 0) {
                      patch.consistencyAnalysis = parsed.consistencyAnalysis;
                    }
                    if (Array.isArray(parsed.scheduling) && parsed.scheduling.length > 0) {
                      patch.scheduling = parsed.scheduling;
                    }
                    const weeklySummary = typeof parsed.weeklyReviewSummary === 'string' && parsed.weeklyReviewSummary.trim()
                      ? parsed.weeklyReviewSummary.trim()
                      : report.weeklyReview.summary;

                    Object.assign(report, patch);
                    report.weeklyReview.summary = weeklySummary;
                    report.source = 'gemini';
                    coachAiCache = {
                      hash: cacheHash,
                      data: { patch, weeklyReviewSummary: weeklySummary },
                      expiresAt: Date.now() + 5 * 60_000,
                    };
                  }
                } catch (err) {
                  report.aiError = err.message;
                }
              }
            }
            report.usage = rateLimiter.getStatus(model);
          }
          return sendJson(res, 200, report);
        }

        // Profile, Challenges & Rewards API
        if (method === 'GET' && pathname === '/api/profile') {
          const s = store.getState();
          return sendJson(res, 200, {
            profile: s.profile || { xp: 0, coins: 0, claimedChallenges: [] },
            rewards: s.rewards || [],
            redemptions: s.redemptions || [],
          });
        }

        if (method === 'POST' && pathname === '/api/challenges/claim') {
          const body = await readJsonBody(req);
          const challengeId = typeof body.challengeId === 'string' ? body.challengeId.trim() : '';
          const xp = Math.min(500, Math.max(0, Math.floor(Number(body.xp) || 0)));
          const coins = Math.min(500, Math.max(0, Math.floor(Number(body.coins) || 0)));
          if (!challengeId) return sendJson(res, 400, { error: 'challengeId is required.' });
          let alreadyClaimed = false;
          store.update((draft) => {
            if (draft.profile.claimedChallenges.includes(challengeId)) {
              alreadyClaimed = true;
              return;
            }
            draft.profile.claimedChallenges.push(challengeId);
            draft.profile.xp = (draft.profile.xp || 0) + xp;
            draft.profile.coins = (draft.profile.coins || 0) + coins;
          });
          if (alreadyClaimed) return sendJson(res, 409, { error: 'Challenge already claimed.' });
          return sendJson(res, 200, { profile: store.getState().profile });
        }

        if (method === 'POST' && pathname === '/api/rewards') {
          const body = await readJsonBody(req);
          const title = typeof body.title === 'string' ? body.title.trim() : '';
          const cost = Math.max(5, Math.min(10000, Math.floor(Number(body.cost) || 50)));
          const icon = typeof body.icon === 'string' && body.icon.trim() ? body.icon.trim().slice(0, 8) : '🎁';
          if (!title || title.length > 80) {
            return sendJson(res, 400, { error: 'Reward title must be between 1 and 80 characters.' });
          }
          const reward = { id: crypto.randomUUID(), title, cost, icon };
          store.update((draft) => {
            draft.rewards.push(reward);
          });
          return sendJson(res, 201, { reward });
        }

        const rewardRedeemMatch = pathname.match(/^\/api\/rewards\/([^/]+)\/redeem$/);
        if (method === 'POST' && rewardRedeemMatch) {
          const rewardId = decodeURIComponent(rewardRedeemMatch[1]);
          let errorMsg = null;
          let redemption = null;
          store.update((draft) => {
            const reward = draft.rewards.find((r) => r.id === rewardId);
            if (!reward) {
              errorMsg = 'NOT_FOUND';
              return;
            }
            if ((draft.profile.coins || 0) < reward.cost) {
              errorMsg = 'INSUFFICIENT_COINS';
              return;
            }
            draft.profile.coins -= reward.cost;
            redemption = {
              id: crypto.randomUUID(),
              rewardId: reward.id,
              title: reward.title,
              icon: reward.icon,
              cost: reward.cost,
              redeemedAt: new Date().toISOString(),
            };
            draft.redemptions.unshift(redemption);
            if (draft.redemptions.length > 30) draft.redemptions.length = 30;
          });
          if (errorMsg === 'NOT_FOUND') return sendJson(res, 404, { error: 'Reward not found.' });
          if (errorMsg === 'INSUFFICIENT_COINS') return sendJson(res, 400, { error: 'Not enough coins to redeem this reward.' });
          return sendJson(res, 200, {
            redemption,
            profile: store.getState().profile,
            redemptions: store.getState().redemptions,
          });
        }

        const rewardDeleteMatch = pathname.match(/^\/api\/rewards\/([^/]+)$/);
        if (method === 'DELETE' && rewardDeleteMatch) {
          const rewardId = decodeURIComponent(rewardDeleteMatch[1]);
          store.update((draft) => {
            draft.rewards = draft.rewards.filter((r) => r.id !== rewardId);
          });
          return sendJson(res, 200, { ok: true });
        }

        const habitDeleteMatch = pathname.match(/^\/api\/habits\/([^/]+)$/);
        if (method === 'DELETE' && habitDeleteMatch) {
          const habitId = decodeURIComponent(habitDeleteMatch[1]);
          let removed = false;
          store.update((draft) => {
            const idx = draft.habits.findIndex((h) => h.id === habitId);
            if (idx !== -1) {
              draft.habits.splice(idx, 1);
              removed = true;
            }
          });
          if (!removed) {
            return sendJson(res, 404, { error: 'Habit not found.' });
          }
          return sendJson(res, 200, { ok: true, id: habitId });
        }

        return sendJson(res, 404, { error: 'Not found.' });
      } catch (err) {
        if (err.message === 'PAYLOAD_TOO_LARGE') {
          return sendJson(res, 413, { error: 'Request payload too large.' });
        }
        if (err.message === 'INVALID_JSON') {
          return sendJson(res, 400, { error: 'Invalid JSON body.' });
        }
        console.error('API Error:', err);
        return sendJson(res, 500, { error: 'Internal server error.' });
      }
    }

    // Static file serving
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    const safeRelPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const filePath = path.resolve(resolvedPublicDir, safeRelPath);
    if (!filePath.startsWith(resolvedPublicDir + path.sep) && filePath !== resolvedPublicDir) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    let targetPath = filePath;
    if (!fs.existsSync(targetPath) || fs.statSync(targetPath).isDirectory()) {
      targetPath = path.join(resolvedPublicDir, 'index.html');
    }

    const ext = path.extname(targetPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const headers = { 'Content-Type': contentType };
    if (targetPath.endsWith('sw.js')) {
      headers['Cache-Control'] = 'no-cache';
    }

    res.writeHead(200, headers);
    if (method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(targetPath).pipe(res);
  });

  return server;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  const server = createServer();
  server.listen(port, host, () => {
    console.log(`Flow Habit Tracker listening on http://${host}:${port}`);
  });
}
