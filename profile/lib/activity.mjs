// Public default-branch commits authored by the profile owner.
const tidy = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();

export function normalizeActivity(items, login, limit = 4) {
  const seen = new Set();
  const rows = [];
  for (const item of items) {
    const repo = item.repository;
    const author = item.author?.login;
    if (repo?.private !== false || (repo.visibility && repo.visibility !== 'public') ||
        !author || author.toLowerCase() !== login.toLowerCase()) continue;
    const sha = tidy(item.sha);
    const message = tidy(String(item.commit?.message ?? '').split(/\r?\n/, 1)[0]);
    const authoredAt = item.commit?.author?.date;
    if (!/^[a-f0-9]{40}$/i.test(sha) || !repo.full_name || !message ||
        !authoredAt || !Number.isFinite(Date.parse(authoredAt))) continue;
    if (repo.full_name.toLowerCase() === `${login}/${login}`.toLowerCase() &&
        /^chore\(profile\): refresh cards$/i.test(message)) continue;
    rows.push({ sha, repo: tidy(repo.full_name), message, authoredAt });
  }
  rows.sort((a, b) => Date.parse(b.authoredAt) - Date.parse(a.authoredAt) || a.sha.localeCompare(b.sha) || a.repo.localeCompare(b.repo));
  return rows.filter(({ sha }) => {
    if (seen.has(sha)) return false;
    seen.add(sha);
    return true;
  }).slice(0, limit);
}

export async function fetchRecentCommits(login, token, fetchImpl = fetch) {
  const items = [];
  // Usually one page is enough; additional pages cover duplicate or filtered results.
  for (let page = 1; page <= 3; page++) {
    const query = new URLSearchParams({
      q: `author:${login} is:public`, sort: 'author-date', order: 'desc',
      per_page: '100', page: String(page),
    });
    const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'profile-cards' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetchImpl(`https://api.github.com/search/commits?${query}`, {
      headers, signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Error(`GitHub commit search failed (HTTP ${res.status}); keeping published cards unchanged.`);
    const json = await res.json();
    if (json.incomplete_results || !Array.isArray(json.items)) {
      throw new Error('GitHub commit search was incomplete; keeping published cards unchanged.');
    }
    items.push(...json.items);
    const rows = normalizeActivity(items, login);
    if (rows.length === 4 || json.items.length < 100) return rows;
  }
  return normalizeActivity(items, login);
}

export const activityRows = (data) => Array.isArray(data.recentCommits) ? data.recentCommits : [];
export const activityDate = (row) => row.authoredAt.slice(0, 10);
export function activityDescription(data) {
  const rows = activityRows(data);
  if (!rows.length) return data.sample || !Array.isArray(data.recentCommits)
    ? 'Recent public commits unavailable; run the GitHub data fetch.'
    : 'No recent public commits found.';
  return 'Recent public commits: ' + rows.map((row) =>
    `${row.sha.slice(0, 7)} ${row.repo}, ${activityDate(row)}: ${row.message}`).join('; ');
}
