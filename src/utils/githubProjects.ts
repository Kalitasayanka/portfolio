import type { Project } from '../data/portfolio';

interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  homepage: string | null;
  description: string | null;
  language: string | null;
  topics?: string[];
  stargazers_count: number;
  forks_count: number;
  fork: boolean;
  archived: boolean;
  has_pages?: boolean;
  pushed_at: string;
  created_at: string;
}

function resolveLiveUrl(repo: GitHubRepo, username: string): string {
  const hp = (repo.homepage || '').trim();
  if (hp) {
    if (/^https?:\/\//i.test(hp)) return hp;
    if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(hp)) return `https://${hp}`;
  }
  if (repo.has_pages) {
    return `https://${username.toLowerCase()}.github.io/${repo.name}/`;
  }
  return '';
}

const CACHE_TTL_MS = 3 * 60 * 1000;

function formatTitle(repoName: string): string {
  return repoName
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function detectCategory(repo: GitHubRepo): Exclude<Project['category'], 'ALL'> {
  const hay = [
    repo.name,
    repo.description ?? '',
    repo.language ?? '',
    ...(repo.topics ?? []),
  ]
    .join(' ')
    .toLowerCase();

  if (/shader|glsl|hlsl|wgsl|raymarch|vfx|render/.test(hay)) return 'SHADERS';
  if (/iitm|madras|data|ml|ai|neural|python|notebook|pandas|fastapi|flask|sql/.test(hay))
    return 'IITM LAB';
  if (/engine|voxel|webgl|three|physics|tool|editor|compiler|sdk|framework/.test(hay))
    return 'ENGINES';
  return 'GAMES';
}

function buildCoverDataUrl(title: string, language: string, category: string, index: number): string {
  const palettes: [string, string, string][] = [
    ['#0b1022', '#2147ea', '#5c7dff'],
    ['#0f1224', '#1a3ad8', '#46c2e8'],
    ['#11131f', '#2845d6', '#7e97ff'],
    ['#0d1528', '#1f54e8', '#52e0d4'],
  ];
  const [bg, accent, glow] = palettes[index % palettes.length];
  const safeTitle = escapeXml(title.length > 26 ? title.slice(0, 25) + '…' : title);
  const safeLang = escapeXml((language || 'CODE').toUpperCase());
  const safeCat = escapeXml(category);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1344 768" width="1344" height="768">
    <defs>
      <radialGradient id="g" cx="76%" cy="28%" r="68%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.72"/>
        <stop offset="55%" stop-color="${glow}" stop-opacity="0.16"/>
        <stop offset="100%" stop-color="${bg}" stop-opacity="0"/>
      </radialGradient>
      <pattern id="grid" width="84" height="84" patternUnits="userSpaceOnUse">
        <path d="M 84 0 L 0 0 0 84" fill="none" stroke="#ffffff" stroke-opacity="0.06" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="1344" height="768" fill="${bg}"/>
    <rect width="1344" height="768" fill="url(#g)"/>
    <rect width="1344" height="768" fill="url(#grid)"/>
    <circle cx="1040" cy="230" r="210" fill="none" stroke="${glow}" stroke-opacity="0.32" stroke-width="2"/>
    <circle cx="1040" cy="230" r="145" fill="none" stroke="#ffffff" stroke-opacity="0.16" stroke-width="1.5"/>
    <text x="92" y="132" fill="${glow}" font-family="ui-monospace,monospace" font-size="24" letter-spacing="4">GITHUB  ·  ${safeCat}  ·  ${safeLang}</text>
    <text x="92" y="420" fill="#f5f7ff" font-family="Inter,Arial,sans-serif" font-weight="600" font-size="84" letter-spacing="-3">${safeTitle}</text>
    <text x="92" y="492" fill="#aab6e8" font-family="ui-monospace,monospace" font-size="24" letter-spacing="2">LIVE REPOSITORY</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// Fetches exclusively public non-fork, non-archived repositories from GitHub.
// Ordered oldest -> newest so any newly uploaded repo automatically appends at the end.
export async function fetchGitHubProjects(username: string): Promise<{
  projects: Project[];
  error: boolean;
}> {
  const cleanUser = username.trim();
  if (!cleanUser) return { projects: [], error: true };

  const cacheKey = `gh-only:${cleanUser.toLowerCase()}`;
  let repos: GitHubRepo[] | null = null;

  try {
    const raw = sessionStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw) as { at: number; repos: GitHubRepo[] };
      if (Date.now() - parsed.at < CACHE_TTL_MS && Array.isArray(parsed.repos)) {
        repos = parsed.repos;
      }
    }
  } catch {
    /* sessionStorage unavailable */
  }

  if (!repos) {
    try {
      const res = await fetch(
        `https://api.github.com/users/${encodeURIComponent(cleanUser)}/repos?sort=created&direction=asc&per_page=100&type=owner`,
        { headers: { Accept: 'application/vnd.github+json' } },
      );
      if (!res.ok) throw new Error('github-fetch-failed');
      const data = (await res.json()) as GitHubRepo[];
      if (!Array.isArray(data)) throw new Error('github-invalid');
      repos = data;
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify({ at: Date.now(), repos }));
        localStorage.setItem(cacheKey, JSON.stringify(repos));
      } catch {
        /* ignore quota errors */
      }
    } catch {
      // Fall back to the last live-synced repo list if GitHub temporarily rate-limits.
      try {
        const saved = localStorage.getItem(cacheKey);
        if (saved) {
          const parsed = JSON.parse(saved) as GitHubRepo[];
          if (Array.isArray(parsed)) repos = parsed;
        }
      } catch {
        /* ignore storage errors */
      }
      if (!repos) return { projects: [], error: true };
    }
  }

  const filtered = repos
    .filter((repo) => {
      if (repo.fork || repo.archived) return false;
      if (repo.name.toLowerCase() === cleanUser.toLowerCase()) return false;
      return true;
    })
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

  const projects = filtered.map((repo, idx): Project => {
    const title = formatTitle(repo.name);
    const category = detectCategory(repo);
    const language = repo.language || 'Code';
    const topics = (repo.topics ?? []).slice(0, 2).map((t) => t.toUpperCase());
    const tags = [language.toUpperCase(), ...topics].slice(0, 3);
    const year = String(new Date(repo.created_at || repo.pushed_at).getFullYear());
    const updated = new Date(repo.pushed_at).toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    });

    return {
      id: `gh-${repo.id}`,
      index: String(idx + 1).padStart(2, '0'),
      title,
      subtitle: `${language} · GitHub Repository`,
      category,
      tags,
      year,
      role: 'Owner & Developer',
      engine: language,
      status: 'On GitHub',
      image: buildCoverDataUrl(title, language, category, idx),
      accent: '#2147ea',
      summary:
        repo.description?.trim() ||
        `Public ${language} project synced live from GitHub (@${cleanUser}).`,
      challenge:
        'Live-synced directly from your GitHub profile whenever you upload a new public repository.',
      solution:
        'Open the repository below to explore source code, commits, README, and any deployed demo.',
      metrics: [
        { label: 'Stars', value: String(repo.stargazers_count) },
        { label: 'Forks', value: String(repo.forks_count) },
        { label: 'Updated', value: updated },
      ],
      techStack: [language, ...(repo.topics ?? []).slice(0, 5)],
      repoUrl: repo.html_url,
      playUrl: resolveLiveUrl(repo, cleanUser),
    };
  });

  return { projects, error: false };
}
