#!/usr/bin/env node
// Reads public profile data from the GitHub GraphQL API and saves it to profile/data/github.json.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fetchRecentCommits } from './lib/activity.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const LEVELS = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

export const Q_PROFILE = `
query($login: String!, $after: String) {
  user(login: $login) {
    createdAt
    followers { totalCount }
    following { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    repositories(ownerAffiliations: OWNER, isFork: false, first: 100, after: $after, orderBy: { field: PUSHED_AT, direction: DESC }) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        stargazerCount
        languages(first: 12, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } }
      }
    }
  }
}`;

export const Q_RANGE = `
query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel weekday } }
      }
    }
  }
}`;

export function normalize({ login, profile, repos, commits, calendar, recentCommits }) {
  const langs = new Map();
  let stars = 0;
  for (const r of repos) {
    stars += r.stargazerCount;
    for (const e of r.languages.edges) {
      const cur = langs.get(e.node.name) || { name: e.node.name, color: e.node.color, size: 0 };
      cur.size += e.size; langs.set(e.node.name, cur);
    }
  }
  return {
    sample: false, login, fetchedAt: new Date().toISOString(), recentCommits,
    followers: profile.followers.totalCount, following: profile.following.totalCount,
    repos: profile.repositories.totalCount, stars, commits,
    prs: profile.pullRequests.totalCount, issues: profile.issues.totalCount,
    languages: [...langs.values()].sort((a, b) => b.size - a.size),
    calendar: {
      total: calendar.totalContributions,
      weeks: calendar.weeks.map((w) => ({ days: w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, level: LEVELS[d.contributionLevel] ?? 0, weekday: d.weekday })) })),
    },
  };
}

async function main() {
  const cfg = JSON.parse(await fs.readFile(path.join(here, 'config.json'), 'utf8'));
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log('GITHUB_TOKEN is not set, so nothing was fetched. The cards will use sample data labelled "Sample data".');
    return;
  }
  const gql = async (query, variables) => {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
      body: JSON.stringify({ query, variables }),
    });
    if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
    const json = await res.json();
    if (json.errors) throw new Error(`GitHub API errors: ${JSON.stringify(json.errors)}`);
    return json.data;
  };
  const login = cfg.username;

  // profile + all owned, non-fork repos (stars and language sizes)
  let after = null, profile = null; const repos = [];
  do {
    const { user } = await gql(Q_PROFILE, { login, after });
    profile ??= user;
    repos.push(...user.repositories.nodes);
    after = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null;
  } while (after);

  // commits: contributionsCollection covers at most one year, so add up year by year
  const now = new Date(), created = new Date(profile.createdAt);
  let commits = 0;
  for (let y = created.getUTCFullYear(); y <= now.getUTCFullYear(); y++) {
    const from = new Date(Math.max(created.getTime(), Date.UTC(y, 0, 1))), to = new Date(Math.min(now.getTime(), Date.UTC(y, 11, 31, 23, 59, 59)));
    const { user } = await gql(Q_RANGE, { login, from: from.toISOString(), to: to.toISOString() });
    commits += user.contributionsCollection.totalCommitContributions;
  }

  // calendar: the last 12 months
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 364));
  const { user } = await gql(Q_RANGE, { login, from: from.toISOString(), to: now.toISOString() });
  const calendar = user.contributionsCollection.contributionCalendar;

  const recentCommits = await fetchRecentCommits(login, token);
  const out = normalize({ login, profile, repos, commits, calendar, recentCommits });
  await fs.mkdir(path.join(here, 'data'), { recursive: true });
  await fs.writeFile(path.join(here, 'data', 'github.json'), JSON.stringify(out, null, 2));
  console.log(`Saved profile/data/github.json: ${out.commits} commits, ${out.prs} PRs, ${out.issues} issues, ${out.stars} stars, ${out.repos} repos, ${out.calendar.total} contributions in the last year.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
