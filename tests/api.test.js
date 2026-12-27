import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../server.js';

function startTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'flow-test-'));
  const dbPath = path.join(tmpDir, 'db.json');
  const server = createServer({ dbPath });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () =>
          new Promise((res) => {
            server.close(() => {
              fs.rmSync(tmpDir, { recursive: true, force: true });
              res();
            });
          }),
      });
    });
  });
}

test('Single-user auth, habit CRUD, toggle, and PWA static assets', async () => {
  const app = await startTestServer();
  try {
    // 1. Health & initial auth status
    let res = await fetch(`${app.baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, remoteSync: 'local-only' });

    res = await fetch(`${app.baseUrl}/api/auth/status`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      initialized: false,
      authenticated: false,
      username: null,
    });

    // 2. Unauthenticated access to habits is blocked
    res = await fetch(`${app.baseUrl}/api/habits`);
    assert.equal(res.status, 401);

    // 3. Single-user setup
    res = await fetch(`${app.baseUrl}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'bhushan', password: 'secret123' }),
    });
    assert.equal(res.status, 201);
    const cookie = res.headers.get('set-cookie').split(';')[0];
    assert.ok(cookie.startsWith('flow_session='));

    // Second setup attempt must be rejected
    res = await fetch(`${app.baseUrl}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'other', password: 'secret123' }),
    });
    assert.equal(res.status, 409);

    // 4. Add a habit with category
    res = await fetch(`${app.baseUrl}/api/habits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ name: 'Drink water', icon: '💧', color: '#0ea5e9', category: 'Health' }),
    });
    assert.equal(res.status, 201);
    const { habit } = await res.json();
    assert.equal(habit.name, 'Drink water');
    assert.equal(habit.category, 'Health');
    assert.equal(habit.archived, false);
    assert.deepEqual(habit.completedDates, []);

    // Edit & archive habit
    res = await fetch(`${app.baseUrl}/api/habits/${habit.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ name: 'Drink 2L water', category: 'Fitness', archived: true }),
    });
    assert.equal(res.status, 200);
    const patched = await res.json();
    assert.equal(patched.habit.name, 'Drink 2L water');
    assert.equal(patched.habit.category, 'Fitness');
    assert.equal(patched.habit.archived, true);

    // Reorder habits
    res = await fetch(`${app.baseUrl}/api/habits/reorder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ orderedIds: [habit.id] }),
    });
    assert.equal(res.status, 200);

    // Daily notes
    res = await fetch(`${app.baseUrl}/api/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ date: '2026-12-26', text: 'Great energy today!' }),
    });
    assert.equal(res.status, 200);
    res = await fetch(`${app.baseUrl}/api/notes`, { headers: { Cookie: cookie } });
    assert.deepEqual((await res.json()).notes, { '2026-12-26': 'Great energy today!' });

    // Export & import backup
    res = await fetch(`${app.baseUrl}/api/export`, { headers: { Cookie: cookie } });
    assert.equal(res.status, 200);
    const backup = await res.json();
    assert.equal(backup.habits.length, 1);

    res = await fetch(`${app.baseUrl}/api/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify(backup),
    });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).habitsCount, 1);

    // Goals, milestones, daily tasks, challenges & rewards
    res = await fetch(`${app.baseUrl}/api/goals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        title: 'Run 10K',
        targetDate: '2027-01-15',
        targetPeriod: 'weekly',
        targetCount: 4,
        linkedHabitIds: [habit.id],
      }),
    });
    assert.equal(res.status, 201);
    const { goal } = await res.json();
    assert.equal(goal.title, 'Run 10K');

    res = await fetch(`${app.baseUrl}/api/goals/${goal.id}/milestones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ title: 'Run 5K without stopping' }),
    });
    assert.equal(res.status, 201);
    const withMilestone = await res.json();
    const milestoneId = withMilestone.goal.milestones[0].id;

    res = await fetch(`${app.baseUrl}/api/goals/${goal.id}/milestones/${milestoneId}/toggle`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).xpDelta, 30);

    res = await fetch(`${app.baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ title: 'Buy running shoes', date: '2026-12-26', priority: 'high' }),
    });
    assert.equal(res.status, 201);
    const { task } = await res.json();
    res = await fetch(`${app.baseUrl}/api/tasks/${task.id}/toggle`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).xpDelta, 15);

    res = await fetch(`${app.baseUrl}/api/challenges/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ challengeId: 'daily-test', xp: 40, coins: 40 }),
    });
    assert.equal(res.status, 200);

    res = await fetch(`${app.baseUrl}/api/rewards`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ title: 'Coffee', cost: 20 }),
    });
    assert.equal(res.status, 201);
    const { reward } = await res.json();
    res = await fetch(`${app.baseUrl}/api/rewards/${reward.id}/redeem`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    assert.equal(res.status, 200);

    // AI Coach report
    res = await fetch(`${app.baseUrl}/api/coach?date=2026-12-26&hour=20`, {
      headers: { Cookie: cookie },
    });
    assert.equal(res.status, 200);
    const coach = await res.json();
    assert.ok(typeof coach.motivation === 'string' && coach.motivation.length > 0);
    assert.ok(Array.isArray(coach.predictions));
    assert.ok(Array.isArray(coach.goalSuggestions));
    assert.ok(Array.isArray(coach.smartRecommendations));
    assert.ok(coach.weeklyReview && typeof coach.weeklyReview.summary === 'string');
    assert.ok(Array.isArray(coach.scheduling));
    assert.ok(Array.isArray(coach.personalizedGoals));
    assert.ok(Array.isArray(coach.consistencyAnalysis));
    assert.ok(Array.isArray(coach.adaptiveAdjustments));

    // AI Agent config & chat
    res = await fetch(`${app.baseUrl}/api/ai/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ apiKey: 'AIzaTestKey1234', model: 'gemini-2.5-flash' }),
    });
    assert.equal(res.status, 200);
    const aiCfg = await res.json();
    assert.equal(aiCfg.configured, true);
    assert.equal(aiCfg.maskedKey, 'AIza...1234');
    assert.equal(aiCfg.usage.rpmLimit, 10);
    assert.equal(aiCfg.usage.dailyLimit, 200);

    // Pro model has stricter free-tier limits
    res = await fetch(`${app.baseUrl}/api/ai/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ model: 'gemini-2.5-pro' }),
    });
    assert.equal(res.status, 200);
    const proCfg = await res.json();
    assert.equal(proCfg.usage.rpmLimit, 4);
    assert.equal(proCfg.usage.dailyLimit, 50);

    // Clear key and verify local fallback chat works
    res = await fetch(`${app.baseUrl}/api/ai/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ apiKey: '', model: 'gemini-2.5-flash' }),
    });
    assert.equal(res.status, 200);

    res = await fetch(`${app.baseUrl}/api/agent/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ message: 'Review my week', date: '2026-12-26', hour: 20 }),
    });
    assert.equal(res.status, 200);
    const chatRes = await res.json();
    assert.equal(chatRes.source, 'local');
    assert.ok(typeof chatRes.reply === 'string' && chatRes.reply.length > 0);

    // 5. Toggle habit completion (including Jan 1, 2026)
    res = await fetch(`${app.baseUrl}/api/habits/${habit.id}/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ date: '2026-01-01' }),
    });
    assert.equal(res.status, 200);
    let toggled = await res.json();
    assert.deepEqual(toggled.habit.completedDates, ['2026-01-01']);

    res = await fetch(`${app.baseUrl}/api/habits/${habit.id}/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ date: '2026-12-26' }),
    });
    assert.equal(res.status, 200);
    toggled = await res.json();
    assert.deepEqual(toggled.habit.completedDates, ['2026-01-01', '2026-12-26']);

    // Toggle Jan 1 off
    res = await fetch(`${app.baseUrl}/api/habits/${habit.id}/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ date: '2026-01-01' }),
    });
    assert.equal(res.status, 200);
    toggled = await res.json();
    assert.deepEqual(toggled.habit.completedDates, ['2026-12-26']);

    // 6. Remove habit
    res = await fetch(`${app.baseUrl}/api/habits/${habit.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookie },
    });
    assert.equal(res.status, 200);

    res = await fetch(`${app.baseUrl}/api/habits`, {
      headers: { Cookie: cookie },
    });
    assert.deepEqual(await res.json(), { habits: [] });

    // 7. Logout and login
    res = await fetch(`${app.baseUrl}/api/auth/logout`, { method: 'POST' });
    assert.equal(res.status, 200);

    res = await fetch(`${app.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'bhushan', password: 'wrong' }),
    });
    assert.equal(res.status, 401);

    res = await fetch(`${app.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'bhushan', password: 'secret123' }),
    });
    assert.equal(res.status, 200);

    // 8. PWA static assets
    for (const asset of ['/', '/manifest.webmanifest', '/sw.js', '/icons/apple-touch-icon.png']) {
      res = await fetch(`${app.baseUrl}${asset}`);
      assert.equal(res.status, 200, `Expected 200 for ${asset}`);
    }
  } finally {
    await app.close();
  }
});
