import test from 'node:test';
import assert from 'node:assert/strict';
import { activityDescription, fetchRecentCommits, normalizeActivity } from '../lib/activity.mjs';
import { activity } from '../lib/cards.mjs';
import { PAL } from '../lib/theme.mjs';

const login = 'Auric-Coder';
function item(id, overrides = {}) {
  const date = `2026-12-${String(id).padStart(2, '0')}T12:00:00Z`;
  return {
    sha: id.toString(16).padStart(40, '0'),
    repository: { full_name: 'Auric-Coder/Project', private: false },
    author: { login }, commit: { message: `commit ${id}\nBody`, author: { date } },
    ...overrides,
  };
}

test('sorts real SHAs, keeps four unique public authored commits, skips refreshes', () => {
  const refresh = item(20, {
    repository: { full_name: `${login}/${login}`, private: false },
    commit: { message: 'chore(profile): refresh cards', author: { date: '2026-12-20T12:00:00Z' } },
  });
  const rows = normalizeActivity([
    item(1), item(3), item(4), item(4), item(5), item(6), refresh,
    item(19, { repository: { full_name: 'Hidden/Secret', private: true } }),
    item(18, { author: { login: 'github-actions[bot]' } }),
    item(17, { author: null }),
    item(16, { repository: { full_name: 'Hidden/Secret' } }),
  ], login);
  assert.deepEqual(rows.map(r => r.message), ['commit 6', 'commit 5', 'commit 4', 'commit 3']);
  assert.equal(rows[0].sha, item(6).sha);
  assert.ok(rows.every(r => r.repo === 'Auric-Coder/Project'));
});

test('search requests author and public visibility, returns normalized rows', async () => {
  const rows = await fetchRecentCommits(login, 'test-token', async (url, opts) => {
    const query = new URL(url).searchParams;
    assert.equal(query.get('q'), 'author:Auric-Coder is:public');
    assert.equal(query.get('sort'), 'author-date');
    assert.equal(opts.headers.Authorization, 'Bearer test-token');
    return { ok: true, json: async () => ({ incomplete_results: false, items: [item(1), item(2)] }) };
  });
  assert.deepEqual(rows.map(r => r.message), ['commit 2', 'commit 1']);
});

test('API errors or incomplete search stop refresh instead of publishing misleading assets', async () => {
  await assert.rejects(fetchRecentCommits(login, null, async () => ({ ok: false, status: 403 })), /keeping published cards unchanged/);
  await assert.rejects(fetchRecentCommits(login, null, async () => ({ ok: true, json: async () => ({ incomplete_results: true, items: [] }) })), /incomplete/);
});

test('empty or offline data does not invent commits or hashes', async () => {
  assert.match(activityDescription({ sample: true }), /unavailable/);
  assert.equal(activityDescription({ recentCommits: [] }), 'No recent public commits found.');
  const card = await activity({ data: { recentCommits: [] }, mode: 'dark', pal: PAL.dark });
  const svg = await card.svg();
  assert.match(svg, /No recent public commits found/);
  assert.doesNotMatch(svg, /<circle/);
});

test('light and dark cards show authentic short SHA, repository, date and escaped message', async () => {
  const row = normalizeActivity([item(7, {
    sha: '97c9b2489fc6d06af1af5a5de55a8c7428f27839',
    commit: { message: 'Fix <markup> & "quotes"', author: { date: '2026-12-29T23:46:09+05:30' } },
  })], login)[0];
  for (const mode of ['dark', 'light']) {
    const svg = await (await activity({ data: { recentCommits: [row] }, mode, pal: PAL[mode] })).svg();
    assert.match(svg, /97c9b24/);
    assert.match(svg, /Auric-Coder\/Project/);
    assert.match(svg, /2026-12-29/);
    assert.match(svg, /Fix &lt;markup&gt; &amp; &quot;quotes&quot;/);
    assert.doesNotMatch(svg, /HEAD -&gt; main/);
  }
});
