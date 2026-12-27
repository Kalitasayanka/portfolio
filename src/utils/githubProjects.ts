import type { Project } from '../data/portfolio';

import { owner, snapshot } from '../data/projectSnapshot';

const features: Record<number, { title: string; summary: string; tags: string[] }> = {
  1219099858: {
    title: 'Tiffy',
    summary: 'A redesign of Tiffy, a web app for managing tiffin deliveries.',
    tags: ['Web design', 'JavaScript'],
  },
  1499869581: {
    title: 'A Little World',
    summary:
      'A digital letter for Chandini that opens with an animated envelope and unfolds into a series of interactive scenes.',
    tags: ['React', 'Motion'],
  },
  1501891935: {
    title: 'Chandini Flower',
    summary: 'An interactive flower for Chandini, built as a standalone web page.',
    tags: ['HTML', 'Interaction'],
  },
  1512901090: {
    title: 'Interactive Portfolio',
    summary:
      'The site you’re exploring. I built the 3D scenes, scroll-driven ribbon and refractive controls with Three.js, React and TypeScript.',
    tags: ['Three.js', 'WebGL'],
  },
};

interface GitHubRepo {
  id: number;
  name: string;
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
  default_branch?: string;
  pushed_at: string;
  created_at: string;
}

function resolveLiveUrl(repo: GitHubRepo, username: string): string {
  const hp = (repo.homepage || '').trim();
  // Tiffy's published GitHub Pages URL serves unbuilt raw JSX (/src/main.jsx),
  // so run it inside the built-in Virtual System instead of an empty external frame.
  if (repo.id === 1219099858) return '';
  if (hp) {
    if (/^https?:\/\//i.test(hp)) return hp;
    if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(hp)) return `https://${hp}`;
  }
  // These two inferred Pages URLs return 404. An explicit homepage above still takes precedence.
  if (repo.has_pages && repo.id !== 1499869581 && repo.id !== 1501891935) {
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

function detectCategory(repo: GitHubRepo): Exclude<Project['category'], 'ALL'> {
  const hay = [repo.name, repo.description ?? '', repo.language ?? '', ...(repo.topics ?? [])]
    .join(' ')
    .toLowerCase();

  if (/shader|glsl|hlsl|wgsl|raymarch|vfx|render/.test(hay)) return 'SHADERS';
  if (/iitm|madras|data|\b(?:ml|ai)\b|neural|python|notebook|pandas|fastapi|flask|sql/.test(hay))
    return 'IITM LAB';
  if (/engine|voxel|webgl|three|physics|tool|editor|compiler|sdk|framework/.test(hay)) return 'ENGINES';
  if (/game|unity|godot|unreal/.test(hay)) return 'GAMES';
  if (/javascript|typescript|html|css|react|website/.test(hay)) return 'WEB';
  return 'GAMES';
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
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(
        `https://api.github.com/users/${encodeURIComponent(cleanUser)}/repos?sort=created&direction=asc&per_page=100&type=owner`,
        { signal: controller.signal, headers: { Accept: 'application/vnd.github+json' } },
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
    } finally {
      window.clearTimeout(timeout);
    }
  }

  return { projects: toProjects(repos, cleanUser), error: false };
}

export function initialProjects(username: string) {
  return username.toLowerCase() === owner.toLowerCase() ? toProjects(snapshot, owner) : [];
}

function toProjects(repos: GitHubRepo[], cleanUser: string) {
  const filtered = repos
    .filter((repo) => {
      if (repo.fork || repo.archived) return false;
      if (repo.name.toLowerCase() === cleanUser.toLowerCase()) return false;
      return true;
    })
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

  const projects = filtered.map((repo, idx): Project => {
    const feature = features[repo.id];
    const title = feature?.title ?? formatTitle(repo.name);
    const category = feature ? 'WEB' : detectCategory(repo);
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
      tags: feature?.tags ?? tags,
      year,
      role: 'Owner & Developer',
      engine: language,
      status: 'On GitHub',
      image: '',
      accent: '#2147ea',
      summary: feature?.summary || repo.description?.trim() || `Explore ${title} on GitHub.`,
      challenge: '',
      solution: '',
      metrics: [
        { label: 'Stars', value: String(repo.stargazers_count) },
        { label: 'Forks', value: String(repo.forks_count) },
        { label: 'Updated', value: updated },
      ],
      techStack: [language, ...(repo.topics ?? []).slice(0, 5)],
      repoUrl: repo.html_url,
      playUrl: resolveLiveUrl(repo, cleanUser),
      defaultBranch: repo.default_branch,
    };
  });

  return projects;
}
