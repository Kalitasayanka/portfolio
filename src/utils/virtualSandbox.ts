import type { Project } from '../data/portfolio';

export interface RepoFileNode {
  path: string;
  size: number;
  ext: string;
}

export type VirtualRuntimeKind = 'web-live' | 'virtual-vm' | 'offline';

export interface VirtualRepoSession {
  owner: string;
  repo: string;
  branch: string;
  commitSha?: string;
  kind: VirtualRuntimeKind;
  runtimeLabel: string;
  files: RepoFileNode[];
  entryPath: string;
  entryCode: string;
  readme: string;
  dependencies: string[];
  scripts: Record<string, string>;
  srcDoc?: string;
  logs: string[];
  error?: string;
}

interface RepoPackage {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  scripts?: Record<string, string>;
}

const sessionCache = new Map<string, VirtualRepoSession>();
const inflightCache = new Map<string, Promise<VirtualRepoSession>>();
const fileCache = new Map<string, string>();

const CODE_EXTS = new Set([
  'html',
  'htm',
  'css',
  'js',
  'mjs',
  'jsx',
  'ts',
  'tsx',
  'json',
  'md',
  'cpp',
  'cc',
  'c',
  'h',
  'hpp',
  'cs',
  'cu',
  'cuh',
  'glsl',
  'hlsl',
  'vert',
  'frag',
  'py',
  'rs',
  'uproject',
  'shader',
  'yml',
  'yaml',
]);

const ASSET_EXTS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'svg',
  'ico',
  'woff',
  'woff2',
  'ttf',
  'mp3',
  'wav',
  'ogg',
  'glb',
  'gltf',
]);

export function parseGitHubRepo(repoUrl?: string): { owner: string; repo: string } | null {
  if (!repoUrl) return null;
  const match = repoUrl.match(/github\.com\/([^/]+)\/([^/#?]+)/i);
  if (!match) return null;
  return { owner: match[1], repo: match[2].replace(/\.git$/i, '') };
}

function getExt(path: string): string {
  const name = path.split('/').pop() || '';
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

function storageKey(owner: string, repo: string) {
  return `vm_repo_v9_${owner}_${repo}`.toLowerCase();
}

function readStoredSession(owner: string, repo: string): VirtualRepoSession | null {
  const key = storageKey(owner, repo);
  for (const store of [sessionStorage, localStorage]) {
    try {
      const raw = store.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as { ts: number; data: VirtualRepoSession };
      if (Date.now() - parsed.ts <= 30 * 60 * 1000) return parsed.data;
    } catch {
      // Ignore storage access restrictions
    }
  }
  return null;
}

function storeSession(owner: string, repo: string, data: VirtualRepoSession) {
  const payload = JSON.stringify({ ts: Date.now(), data });
  const key = storageKey(owner, repo);
  try {
    sessionStorage.setItem(key, payload);
    localStorage.setItem(key, payload);
  } catch {
    // Ignore storage quota issues cleanly
  }
}

export function rawGitHubUrl(
  owner: string,
  repo: string,
  ref: string,
  path: string,
  cacheBust?: string,
): string {
  const clean = path.replace(/^\/+/, '');
  const base = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(ref)}/${clean}`;
  return cacheBust ? `${base}?t=${encodeURIComponent(cacheBust)}` : base;
}

export async function fetchRepoFileContent(
  owner: string,
  repo: string,
  ref: string,
  path: string,
  options: { bypassCache?: boolean; cacheBust?: string } = {},
): Promise<string> {
  const key = `${owner}/${repo}@${ref}:${path}`;
  if (!options.bypassCache) {
    const cached = fileCache.get(key);
    if (cached !== undefined) return cached;
  }

  const res = await fetch(rawGitHubUrl(owner, repo, ref, path, options.cacheBust), {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} loading ${path}`);
  }
  const text = await res.text();
  const clipped =
    text.length > 160_000
      ? `${text.slice(0, 160_000)}\n\n/* ... truncated (${text.length.toLocaleString()} chars total) ... */`
      : text;
  fileCache.set(key, clipped);
  return clipped;
}

function parsePackageJson(raw: string): RepoPackage | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as RepoPackage;
  } catch {
    return null;
  }
}

function resolveRelativePath(baseDir: string, ref: string): string | null {
  if (!ref || /^(https?:|data:|blob:|mailto:|#|\/\/)/i.test(ref)) return null;
  const cleanRef = ref.split('?')[0].split('#')[0].trim();
  if (!cleanRef) return null;
  const baseParts = cleanRef.startsWith('/') ? [] : baseDir.split('/').filter(Boolean);
  for (const seg of cleanRef.replace(/^\/+/, '').split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') baseParts.pop();
    else baseParts.push(seg);
  }
  return baseParts.join('/');
}

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

function toJsDataUrl(code: string): string {
  return `data:text/javascript;base64,${toBase64Utf8(code)}`;
}

function buildRuntimeShimHtml(
  owner: string,
  repo: string,
  branch: string,
  baseHref: string,
): string {
  const rawPublic = rawGitHubUrl(owner, repo, branch, 'public/');
  const shim = `<base href="${baseHref}" target="_blank" />
  <script>
  (function(){
    function makeStore(){
      var mem={};
      return {
        getItem:function(k){return Object.prototype.hasOwnProperty.call(mem,k)?mem[k]:null;},
        setItem:function(k,v){mem[k]=String(v);},
        removeItem:function(k){delete mem[k];},
        clear:function(){mem={};},
        key:function(i){return Object.keys(mem)[i]||null;},
        get length(){return Object.keys(mem).length;}
      };
    }
    try{window.localStorage.getItem('__vm');}catch(e){
      try{Object.defineProperty(window,'localStorage',{value:makeStore(),configurable:true});}catch(_){}
    }
    try{window.sessionStorage.getItem('__vm');}catch(e){
      try{Object.defineProperty(window,'sessionStorage',{value:makeStore(),configurable:true});}catch(_){}
    }
    var origPush=history.pushState,origRep=history.replaceState;
    history.pushState=function(s,t,u){try{return origPush.call(history,s,t,u);}catch(_){}};
    history.replaceState=function(s,t,u){try{return origRep.call(history,s,t,u);}catch(_){}};
    var OrigURL=window.URL;
    if(OrigURL){
      function SafeURL(u,b){
        if(typeof b==='string'&&b.indexOf('about:')===0)b='https://vm.local/';
        return arguments.length>1?new OrigURL(u,b):new OrigURL(u);
      }
      SafeURL.prototype=OrigURL.prototype;
      Object.setPrototypeOf(SafeURL,OrigURL);
      window.URL=SafeURL;
    }
    var rawPublic=${JSON.stringify(rawPublic)};
    var origFetch=window.fetch;
    if(origFetch){
      window.fetch=function(input,init){
        var url=typeof input==='string'?input:(input&&input.url)||'';
        if(/^https?:\\/\\/localhost(?::\\d+)?\\//i.test(url)){
          return Promise.resolve(new Response(JSON.stringify({ok:true,demo:true,visits:1,items:[]}),{
            status:200,headers:{'Content-Type':'application/json'}
          }));
        }
        return origFetch.apply(window,arguments);
      };
    }
    window.addEventListener('error',function(ev){
      if(!ev||!ev.message)return;
      if(ev.message.indexOf('ResizeObserver')>=0)return;
      var root=document.getElementById('root');
      if(root&&root.childElementCount===0){
        var box=document.createElement('div');
        box.style.cssText='position:fixed;bottom:12px;left:12px;right:12px;z-index:99999;padding:10px 14px;border-radius:10px;background:rgba(14,17,32,.92);color:#ffb4c4;font:12px/1.4 monospace;border:1px solid rgba(255,120,150,.35)';
        box.textContent='VM Runtime Note: '+ev.message;
        document.body.appendChild(box);
      }
    });
    document.addEventListener('error',function(ev){
      var t=ev.target;
      if(t&&t.tagName==='IMG'&&!t.dataset.vmRetried){
        var s=t.getAttribute('src')||'';
        if(s.startsWith('/')&&!s.startsWith('//')){
          t.dataset.vmRetried='1';
          t.src=rawPublic+s.slice(1);
        }
      }
    },true);
    var imgProto=window.HTMLImageElement&&window.HTMLImageElement.prototype;
    var srcDesc=imgProto&&Object.getOwnPropertyDescriptor(imgProto,'src');
    if(srcDesc&&srcDesc.set){
      Object.defineProperty(imgProto,'src',{
        configurable:true,
        enumerable:srcDesc.enumerable,
        get:srcDesc.get,
        set:function(v){
          if(typeof v==='string'&&v.startsWith('/')&&!v.startsWith('//')){
            v=rawPublic+v.slice(1);
          }
          return srcDesc.set.call(this,v);
        }
      });
    }
  })();
  </script>`;
  return shim;
}

function buildImportMapForPackages(packages: Set<string>, pkg: RepoPackage | null): Record<string, string> {
  const imports: Record<string, string> = {
    react: 'https://esm.sh/react@19.1.0',
    'react/jsx-runtime': 'https://esm.sh/react@19.1.0/jsx-runtime',
    'react/jsx-dev-runtime': 'https://esm.sh/react@19.1.0/jsx-dev-runtime',
    'react-dom': 'https://esm.sh/react-dom@19.1.0',
    'react-dom/client': 'https://esm.sh/react-dom@19.1.0/client',
  };

  const KNOWN: Record<string, string> = {
    'framer-motion': 'https://esm.sh/framer-motion@11.15.0?bundle&external=react,react-dom',
    'lucide-react': 'https://esm.sh/lucide-react@1.8.0?bundle&external=react',
    'react-router-dom': 'https://esm.sh/react-router-dom@7.1.5?bundle&external=react,react-dom',
    three: 'https://esm.sh/three@0.184.0?bundle',
    '@react-three/fiber': 'https://esm.sh/@react-three/fiber@9.6.0?bundle&external=react,react-dom,three',
    '@react-three/drei': 'https://esm.sh/@react-three/drei@10.7.7?bundle&external=react,react-dom,three,@react-three/fiber',
    gsap: 'https://esm.sh/gsap@3.12.7?bundle',
    lenis: 'https://esm.sh/lenis@1.2.3?bundle',
    recharts: 'https://esm.sh/recharts@2.15.1?bundle&external=react,react-dom',
    'socket.io-client': 'https://esm.sh/socket.io-client@4.8.1?bundle',
  };

  const deps = { ...(pkg?.dependencies || {}) };
  for (const spec of packages) {
    if (imports[spec]) continue;
    if (KNOWN[spec]) {
      imports[spec] = KNOWN[spec];
      continue;
    }
    const basePkg = spec.startsWith('@')
      ? spec.split('/').slice(0, 2).join('/')
      : spec.split('/')[0];
    if (basePkg === 'three' && spec.startsWith('three/')) {
      const subPath = spec.slice('three/'.length).replace(/^addons\//, 'examples/jsm/');
      const rawThree = deps['three'];
      const threeVer = rawThree && /^\^?\d+\.\d+/.test(rawThree) ? `@${rawThree.replace(/^[^\d]*/, '')}` : '@0.184.0';
      imports['three'] = `https://esm.sh/three${threeVer}`;
      imports[spec] = `https://esm.sh/three${threeVer}/${subPath}?external=three`;
      continue;
    }
    if (KNOWN[basePkg] && spec.startsWith(basePkg + '/')) {
      const sub = spec.slice(basePkg.length);
      const url = KNOWN[basePkg];
      const [baseUrl, query] = url.split('?');
      imports[spec] = `${baseUrl}${sub}${query ? '?' + query : ''}`;
      continue;
    }
    const rawVer = deps[basePkg];
    const cleanVer = rawVer && /^\^?\d+\.\d+/.test(rawVer) ? `@${rawVer.replace(/^[^\d]*/, '')}` : '';
    const subPath = spec.length > basePkg.length ? spec.slice(basePkg.length) : '';
    const extQuery = /react|three|drei|motion|router|recharts|lucide/i.test(basePkg)
      ? '?external=react,react-dom,three'
      : '';
    imports[spec] = `https://esm.sh/${basePkg}${cleanVer}${subPath}${extQuery}`;
  }

  return imports;
}

function rewriteCssUrls(
  css: string,
  owner: string,
  repo: string,
  branch: string,
  cssPath: string,
  pkg?: RepoPackage | null,
): string {
  const slash = cssPath.lastIndexOf('/');
  const dir = slash >= 0 ? cssPath.slice(0, slash + 1) : '';
  const deps = { ...(pkg?.dependencies || {}), ...(pkg?.devDependencies || {}) };
  let out = css.replace(/@import\s+(['"])([^'"]+)\1\s*;/gi, (full, _q, spec) => {
    if (/^(https?:|data:|blob:|\.|\/)/i.test(spec)) return full;
    const basePkg = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
    const rawVer = deps[basePkg];
    const ver = rawVer && /^\^?\d+\.\d+/.test(rawVer) ? `@${rawVer.replace(/^[^\d]*/, '')}` : '';
    const subPath = spec.length > basePkg.length ? spec.slice(basePkg.length) : '/index.css';
    return `@import url("https://cdn.jsdelivr.net/npm/${basePkg}${ver}${subPath}");`;
  });
  out = out.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (full, q, ref) => {
    if (!ref || /^(https?:|data:|blob:|#)/i.test(ref)) return full;
    if (ref.startsWith('/')) {
      return `url(${q}${rawGitHubUrl(owner, repo, branch, `public/${ref.slice(1)}`)}${q})`;
    }
    const resolved = resolveRelativePath(dir, ref);
    return resolved ? `url(${q}${rawGitHubUrl(owner, repo, branch, resolved)}${q})` : full;
  });
  return out;
}

async function resolveModuleFile(
  owner: string,
  repo: string,
  branch: string,
  basePath: string,
  fileSet: Set<string>,
): Promise<{ path: string; content: string } | null> {
  const candidates = getExt(basePath)
    ? [basePath]
    : [
        `${basePath}.jsx`,
        `${basePath}.tsx`,
        `${basePath}.js`,
        `${basePath}.ts`,
        `${basePath}/index.jsx`,
        `${basePath}/index.tsx`,
        `${basePath}/index.js`,
        `${basePath}/index.ts`,
      ];

  const narrowed = fileSet.size > 0 ? candidates.filter((c) => fileSet.has(c)) : candidates;
  const toTry = narrowed.length > 0 ? narrowed : candidates;

  for (const candidate of toTry) {
    const ext = getExt(candidate);
    if (ASSET_EXTS.has(ext)) {
      return { path: candidate, content: '' };
    }
    try {
      const content = await fetchRepoFileContent(owner, repo, branch, candidate);
      return { path: candidate, content };
    } catch {
      // Try next extension candidate
    }
  }
  return null;
}

const ES_IMPORT_RE =
  /((?:import|export)\s+(?:[\s\S]*?\s+from\s+)?|import\s*\(\s*)(['"])([^'"]+)\2/g;

async function bundleViteApp(
  owner: string,
  repo: string,
  branch: string,
  indexHtml: string,
  entrySrc: string,
  fileSet: Set<string>,
  pkg: RepoPackage | null,
): Promise<{ srcDoc: string; crawledFiles: RepoFileNode[] } | null> {
  const { transform } = await import('sucrase');
  const startPath = resolveRelativePath('', entrySrc);
  if (!startPath) return null;

  const moduleMap = new Map<string, string>();
  const rawSources = new Map<string, string>();
  const cssParts: string[] = [];
  const externalCss = new Set<string>();
  const npmPackages = new Set<string>(['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client']);
  const queue: string[] = [startPath];
  const visited = new Set<string>();

  // Pre-seed index.css / root favicon resolution
  const rawRootBase = rawGitHubUrl(owner, repo, branch, 'public/');

  while (queue.length > 0 && visited.size < 64) {
    const batch = queue.splice(0, 8).filter((p) => !visited.has(p));
    await Promise.all(
      batch.map(async (modPath) => {
        if (visited.has(modPath)) return;
        visited.add(modPath);

        const ext = getExt(modPath);
        if (ASSET_EXTS.has(ext)) {
          moduleMap.set(
            `vm/${modPath}`,
            `export default ${JSON.stringify(rawGitHubUrl(owner, repo, branch, modPath))};`,
          );
          rawSources.set(modPath, '');
          return;
        }

        let code = '';
        try {
          code = await fetchRepoFileContent(owner, repo, branch, modPath);
        } catch {
          return;
        }
        rawSources.set(modPath, code);

        if (ext === 'css') {
          cssParts.push(rewriteCssUrls(code, owner, repo, branch, modPath, pkg));
          return;
        }

        if (ext === 'json') {
          moduleMap.set(`vm/${modPath}`, `export default ${code};`);
          return;
        }

        let transpiled = code;
        try {
          transpiled = transform(code, {
            transforms: ['jsx', 'typescript'],
            jsxRuntime: 'automatic',
            jsxImportSource: 'react',
            filePath: modPath,
          }).code;
        } catch {
          // Leave as-is if already valid JS
        }

        transpiled = transpiled.replace(
          /\bimport\.meta\.env\b/g,
          '({DEV:false,PROD:true,BASE_URL:"/",MODE:"production"})',
        );
        // Inside about:srcdoc iframes, alias HashRouter/BrowserRouter to MemoryRouter cleanly
        transpiled = transpiled.replace(
          /import\s*\{([^}]*)\}\s*from\s*(['"])react-router-dom\2/g,
          (_full, specs, q) =>
            `import {${specs
              .replace(/\bHashRouter\b(?!\s+as\b)/g, 'MemoryRouter as HashRouter')
              .replace(/\bBrowserRouter\b(?!\s+as\b)/g, 'MemoryRouter as BrowserRouter')}} from ${q}react-router-dom${q}`,
        );

        const slash = modPath.lastIndexOf('/');
        const modDir = slash >= 0 ? modPath.slice(0, slash + 1) : '';
        const pendingResolves: Array<{ placeholder: string; resolved: string | null }> = [];
        let depCounter = 0;

        // First strip CSS side-effect imports cleanly while capturing package/local CSS
        const pkgDeps = { ...(pkg?.dependencies || {}), ...(pkg?.devDependencies || {}) };
        transpiled = transpiled.replace(
          /^\s*import\s+(['"])([^'"]+\.css(?:\?[^'"]*)?)\1\s*;?\s*$/gm,
          (_line, _q, cssSpec) => {
            const cleanSpec = cssSpec.split('?')[0];
            if (cleanSpec.startsWith('.') || cleanSpec.startsWith('/')) {
              const target = resolveRelativePath(modDir, cleanSpec);
              if (target && !visited.has(target)) queue.push(target);
            } else {
              const bp = cleanSpec.startsWith('@')
                ? cleanSpec.split('/').slice(0, 2).join('/')
                : cleanSpec.split('/')[0];
              const rv = pkgDeps[bp];
              const ver = rv && /^\^?\d+\.\d+/.test(rv) ? `@${rv.replace(/^[^\d]*/, '')}` : '';
              const sp = cleanSpec.slice(bp.length);
              externalCss.add(`https://cdn.jsdelivr.net/npm/${bp}${ver}${sp}`);
            }
            return '';
          },
        );

        const matches: Array<{ spec: string; token: string }> = [];
        transpiled = transpiled.replace(ES_IMPORT_RE, (full, prefix, q, spec) => {
          if (spec.startsWith('.') || spec.startsWith('/')) {
            const token = `__VM_REL_${depCounter++}__`;
            matches.push({ spec, token });
            return `${prefix}${q}${token}${q}`;
          }
          if (!/^(https?:|data:|blob:)/.test(spec)) {
            npmPackages.add(spec);
          }
          return full;
        });

        await Promise.all(
          matches.map(async ({ spec, token }) => {
            const targetBase = resolveRelativePath(modDir, spec);
            if (!targetBase) {
              pendingResolves.push({ placeholder: token, resolved: null });
              return;
            }
            const resolved = await resolveModuleFile(owner, repo, branch, targetBase, fileSet);
            if (!resolved) {
              pendingResolves.push({ placeholder: token, resolved: null });
              return;
            }
            if (!visited.has(resolved.path)) {
              const rExt = getExt(resolved.path);
              if (ASSET_EXTS.has(rExt)) {
                visited.add(resolved.path);
                rawSources.set(resolved.path, '');
                moduleMap.set(
                  `vm/${resolved.path}`,
                  `export default ${JSON.stringify(rawGitHubUrl(owner, repo, branch, resolved.path))};`,
                );
              } else {
                queue.push(resolved.path);
              }
            }
            pendingResolves.push({
              placeholder: token,
              resolved: `vm/${resolved.path}`,
            });
          }),
        );

        for (const item of pendingResolves) {
          transpiled = transpiled.replace(
            item.placeholder,
            item.resolved || 'data:text/javascript,export default {}',
          );
        }

        // Fix root-relative asset strings like "/work.webp" pointing to root on srcdoc
        transpiled = transpiled.replace(
          /(['"])\/([a-z0-9_.-]+\.(?:png|jpg|jpeg|webp|gif|svg|mp3|wav))\1/gi,
          (_m, q, fname) => {
            const assetPath =
              fileSet.has(`public/${fname}`) || !fileSet.has(fname) ? `public/${fname}` : fname;
            return `${q}${rawGitHubUrl(owner, repo, branch, assetPath)}${q}`;
          },
        );

        moduleMap.set(`vm/${modPath}`, transpiled);
      }),
    );
  }

  if (!moduleMap.has(`vm/${startPath}`)) return null;

  const pkgImports = buildImportMapForPackages(npmPackages, pkg);
  for (const [vmKey, jsCode] of moduleMap.entries()) {
    pkgImports[vmKey] = toJsDataUrl(jsCode);
  }

  // Strip Vite's original unbuilt entry script tags
  let html = indexHtml.replace(
    /<script\b[^>]*\bsrc\s*=\s*["'][^"']+["'][^>]*>\s*<\/script>/gi,
    '',
  );

  // Inline local <link rel="stylesheet" href="/style.css"> files from repo root or public/
  const linkMatches = [...html.matchAll(/<link\b([^>]*\brel\s*=\s*["']stylesheet["'][^>]*)>/gi)];
  for (const m of linkMatches) {
    const hrefMatch = m[1].match(/\bhref\s*=\s*["']([^"']+)["']/i);
    if (!hrefMatch) continue;
    const rawHref = hrefMatch[1].split('?')[0].split('#')[0];
    if (/^(https?:|\/\/)/i.test(rawHref)) continue;
    const cleanRel = rawHref.replace(/^\/+/, '');
    const candidate =
      fileSet.has(cleanRel) ? cleanRel : fileSet.has(`public/${cleanRel}`) ? `public/${cleanRel}` : cleanRel;
    try {
      const css = await fetchRepoFileContent(owner, repo, branch, candidate);
      const rewritten = rewriteCssUrls(css, owner, repo, branch, candidate, pkg);
      rawSources.set(candidate, css);
      html = html.replace(m[0], () => `<style data-vm-file="${candidate}">\n${rewritten}\n</style>`);
    } catch {
      // Leave if unresolvable
    }
  }

  // Rewrite root-relative HTML attributes (href="/mark.svg", src="/desk.webp", etc.) to raw GitHub URLs
  html = html.replace(
    /\b(src|href|poster)\s*=\s*(['"])\/([^/'"{}][^'"]*)\2/gi,
    (_full, attr, q, relPath) => {
      const cleanRel = relPath.split('?')[0].split('#')[0];
      const resolvedPath =
        fileSet.has(`public/${cleanRel}`) || !fileSet.has(cleanRel) ? `public/${cleanRel}` : cleanRel;
      return `${attr}=${q}${rawGitHubUrl(owner, repo, branch, resolvedPath)}${q}`;
    },
  );

  // Add Bootstrap / Fontsource / Google font fallback styles + inline CSS + Import Map + Entry boot
  const cssLinksHtml = [...externalCss]
    .map((href) => `<link rel="stylesheet" href="${href}" />`)
    .join('\n  ');
  const fontFallback = repo.includes('chandini')
    ? `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400;1,500&family=La+Belle+Aurore&family=Plus+Jakarta+Sans:wght@300;400;500;600&display=swap" />`
    : '';
  const styleBlock = cssParts.length > 0 ? `<style>\n${cssParts.join('\n')}\n</style>` : '';
  const importMapJson = JSON.stringify({ imports: pkgImports }).replace(/<\/script>/gi, '<\\/script>');
  const shim = buildRuntimeShimHtml(owner, repo, branch, rawRootBase);
  const bootScript = `<script type="module">import(${JSON.stringify(`vm/${startPath}`)}).catch(function(err){var b=document.createElement('div');b.style.cssText='position:fixed;bottom:12px;left:12px;right:12px;z-index:99999;padding:10px 14px;border-radius:10px;background:rgba(14,17,32,.92);color:#ffb4c4;font:12px/1.4 monospace';b.textContent='VM Boot Error: '+(err&&err.message||err);document.body.appendChild(b);});</script>`;

  const headInject = `${shim}\n  ${fontFallback}\n  ${cssLinksHtml}\n  ${styleBlock}\n  <script type="importmap">${importMapJson}</script>`;

  if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, () => `${headInject}\n</head>`);
  } else {
    html = `<!doctype html><html><head>${headInject}</head><body>${html}</body></html>`;
  }

  if (/<\/body>/i.test(html)) {
    html = html.replace(/<\/body>/i, () => `${bootScript}\n</body>`);
  } else {
    html += bootScript;
  }

  const crawledFiles: RepoFileNode[] = [...rawSources.entries()].map(([p, text]) => ({
    path: p,
    size: text.length,
    ext: getExt(p),
  }));

  return { srcDoc: html, crawledFiles };
}

async function bundleStaticHtml(
  owner: string,
  repo: string,
  branch: string,
  entryHtmlPath: string,
  fileSet: Set<string>,
  pkg: RepoPackage | null,
): Promise<{ srcDoc: string; crawledFiles: RepoFileNode[] } | null> {
  let html = await fetchRepoFileContent(owner, repo, branch, entryHtmlPath);
  const lastSlash = entryHtmlPath.lastIndexOf('/');
  const baseDir = lastSlash >= 0 ? entryHtmlPath.slice(0, lastSlash + 1) : '';
  const baseHref = rawGitHubUrl(owner, repo, branch, baseDir);

  // Detect Vite / React / TSX module scripts and compile them in-browser
  const moduleEntryMatch = html.match(
    /<script\b[^>]*type\s*=\s*["']module["'][^>]*\bsrc\s*=\s*["']([^"']+\.(?:jsx?|tsx?)(?:[?#][^"']*)?)["'][^>]*>/i,
  );
  if (moduleEntryMatch) {
    const cleanSrc = moduleEntryMatch[1].split('?')[0].split('#')[0];
    return bundleViteApp(owner, repo, branch, html, cleanSrc, fileSet, pkg);
  }

  const linkMatches = [...html.matchAll(/<link\b([^>]*\brel\s*=\s*["']stylesheet["'][^>]*)>/gi)];
  for (const m of linkMatches.slice(0, 12)) {
    const hrefMatch = m[1].match(/\bhref\s*=\s*["']([^"']+)["']/i);
    if (!hrefMatch) continue;
    const resolved = resolveRelativePath(baseDir, hrefMatch[1]);
    if (!resolved || (fileSet.size > 0 && !fileSet.has(resolved))) continue;
    try {
      const css = await fetchRepoFileContent(owner, repo, branch, resolved);
      html = html.replace(m[0], () => `<style data-vm-file="${resolved}">\n${css}\n</style>`);
    } catch {
      // Leave original link if fetch fails
    }
  }

  const scriptMatches = [...html.matchAll(/<script\b([^>]*)>\s*<\/script>/gi)];
  for (const m of scriptMatches.slice(0, 12)) {
    const srcMatch = m[1].match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    if (!srcMatch) continue;
    const resolved = resolveRelativePath(baseDir, srcMatch[1]);
    if (!resolved || (fileSet.size > 0 && !fileSet.has(resolved)) || /\.(tsx?|jsx)$/i.test(resolved)) {
      continue;
    }
    try {
      const js = await fetchRepoFileContent(owner, repo, branch, resolved);
      const isModule = /\btype\s*=\s*["']module["']/i.test(m[1]);
      const safeJs = js.replace(/<\/script>/gi, '<\\/script>');
      html = html.replace(
        m[0],
        () => `<script${isModule ? ' type="module"' : ''} data-vm-file="${resolved}">\n${safeJs}\n</script>`,
      );
    } catch {
      // Leave original script if fetch fails
    }
  }

  const shim = buildRuntimeShimHtml(owner, repo, branch, baseHref);
  if (/<head\b[^>]*>/i.test(html)) {
    html = html.replace(/<head\b([^>]*)>/i, (_full, attrs) => `<head${attrs}>\n  ${shim}`);
  } else {
    html = `<!doctype html><html><head>${shim}</head><body>${html}</body></html>`;
  }

  return { srcDoc: html, crawledFiles: [] };
}

function scoreEntryCandidate(path: string): number {
  const low = path.toLowerCase();
  if (low === 'src/app.jsx' || low === 'src/app.tsx') return 98;
  if (low === 'src/main.jsx' || low === 'src/main.tsx' || low === 'src/main.ts') return 95;
  if (low === 'index.html') return 92;
  if (low === 'app.js' || low === 'main.js' || low === 'script.js' || low === 'sketch.js') return 90;
  if (/^(src\/)?(main|app|game|engine|world|scene)\.(cpp|cc|cs|cu|py|rs|ts|tsx|js|jsx)$/.test(low)) return 88;
  if (low.endsWith('.uproject')) return 86;
  if (low === 'package.json') return 70;
  const ext = getExt(low);
  if (['tsx', 'ts', 'jsx', 'js', 'html', 'cpp', 'cs', 'cu', 'py', 'glsl', 'hlsl'].includes(ext)) return 55;
  if (CODE_EXTS.has(ext)) return 30;
  return 10;
}

function detectRuntimeLabel(files: RepoFileNode[], pkg: RepoPackage | null, project: Project, isLiveReact: boolean): string {
  const deps = { ...(pkg?.dependencies || {}), ...(pkg?.devDependencies || {}) };
  if (files.some((f) => f.ext === 'uproject')) return 'Unreal Engine 5';
  if (files.some((f) => f.ext === 'cu' || f.ext === 'cuh')) return 'CUDA Compute';
  if (files.some((f) => f.ext === 'cs') && files.some((f) => /unity|assets\//i.test(f.path))) return 'Unity C#';
  if (deps.three && deps.react) return isLiveReact ? 'React + Three.js Live' : 'React + Three.js VM';
  if (deps.react && (deps.vite || deps['@vitejs/plugin-react'])) return isLiveReact ? 'Vite + React Live' : 'Vite + React';
  if (deps.react) return isLiveReact ? 'React Live Sandbox' : 'React Runtime';
  if (files.some((f) => f.path.toLowerCase() === 'index.html')) return 'Static Web Sandbox';
  if (files.some((f) => f.ext === 'cpp' || f.ext === 'cc')) return 'C++ / Native';
  if (files.some((f) => f.ext === 'py')) return 'Python Runtime';
  return `${project.engine} Container`;
}

function buildFallbackSession(project: Project, owner: string, repo: string, branch: string, reason: string): VirtualRepoSession {
  return {
    owner,
    repo,
    branch,
    kind: 'offline',
    runtimeLabel: `${project.engine} Snapshot`,
    files: [],
    entryPath: '',
    entryCode: `// Live GitHub snapshot unavailable (${reason}).\n// Project: ${project.title}\n// Engine: ${project.engine}\n// Summary: ${project.summary}`,
    readme: project.summary,
    dependencies: project.techStack,
    scripts: {},
    logs: [
      `[vm] mounted offline snapshot for ${owner}/${repo}@${branch}`,
      `[vm] runtime target: ${project.engine}`,
      `[vm] note: ${reason}`,
    ],
    error: reason,
  };
}

async function runInspection(project: Project, force = false): Promise<VirtualRepoSession> {
  const parsed = parseGitHubRepo(project.repoUrl);
  if (!parsed) {
    return buildFallbackSession(project, 'local', project.id, 'main', 'No GitHub repository URL');
  }

  const { owner, repo } = parsed;
  const repoKey = `${owner}/${repo}`;
  const stored = readStoredSession(owner, repo);
  const existing = sessionCache.get(repoKey) || stored;

  let branch = project.defaultBranch || 'main';
  let liveSha = '';
  let treeData: { sha?: string; tree?: Array<{ path: string; type: string; size?: number }> } | null = null;
  let treeError = '';

  try {
    const shaRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/commits/${encodeURIComponent(branch)}`,
      { cache: 'no-store', headers: { Accept: 'application/vnd.github.sha' } },
    );
    if (shaRes.ok) {
      liveSha = (await shaRes.text()).trim();
    } else if (shaRes.status === 404 && !project.defaultBranch) {
      const repoMetaRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
        cache: 'no-store',
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (repoMetaRes.ok) {
        const meta = (await repoMetaRes.json()) as { default_branch?: string };
        if (meta.default_branch && meta.default_branch !== branch) {
          branch = meta.default_branch;
          const retrySha = await fetch(
            `https://api.github.com/repos/${owner}/${repo}/commits/${encodeURIComponent(branch)}`,
            { cache: 'no-store', headers: { Accept: 'application/vnd.github.sha' } },
          );
          if (retrySha.ok) liveSha = (await retrySha.text()).trim();
        }
      }
    }

    // Reuse compiled bundle ONLY when the live commit SHA on GitHub hasn't changed.
    if (!force && liveSha && existing && existing.commitSha === liveSha) {
      sessionCache.set(repoKey, existing);
      return existing;
    }

    const treeRef = liveSha || branch;
    const treeRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(treeRef)}?recursive=1`,
      { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } },
    );
    if (!treeRes.ok) {
      treeError = `GitHub API HTTP ${treeRes.status}`;
    } else {
      treeData = (await treeRes.json()) as {
        sha?: string;
        tree?: Array<{ path: string; type: string; size?: number }>;
      };
    }
  } catch (err) {
    treeError = err instanceof Error ? err.message : 'Network unavailable';
  }

  // Pin raw.githubusercontent.com asset/code reads to the exact live commit SHA when available,
  // bypassing any 5-minute branch CDN caching after a fresh push.
  const rawRef = liveSha || branch;
  const cacheBust = liveSha ? undefined : String(Date.now());

  // Fallback to raw.githubusercontent.com (exempt from GitHub REST API rate limits)
  if (!treeData) {
    const fetchOpts = { bypassCache: true, cacheBust };
    const [rawHtml, rawPkg, rawReadme] = await Promise.all([
      fetchRepoFileContent(owner, repo, rawRef, 'index.html', fetchOpts).catch(() => ''),
      fetchRepoFileContent(owner, repo, rawRef, 'package.json', fetchOpts).catch(() => ''),
      fetchRepoFileContent(owner, repo, rawRef, 'README.md', fetchOpts).catch(() => ''),
    ]);
    if (!rawHtml && !rawPkg && !rawReadme) {
      if (!force && existing) {
        sessionCache.set(repoKey, existing);
        return existing;
      }
      const fallback = buildFallbackSession(project, owner, repo, branch, treeError || 'Unavailable');
      sessionCache.set(repoKey, fallback);
      return fallback;
    }
    const pkg = parsePackageJson(rawPkg);
    const bundled = rawHtml
      ? await bundleStaticHtml(owner, repo, rawRef, 'index.html', new Set(), pkg).catch(() => null)
      : null;

    const mergedMap = new Map<string, RepoFileNode>();
    if (rawHtml) mergedMap.set('index.html', { path: 'index.html', size: rawHtml.length, ext: 'html' });
    if (rawPkg) mergedMap.set('package.json', { path: 'package.json', size: rawPkg.length, ext: 'json' });
    if (rawReadme) mergedMap.set('README.md', { path: 'README.md', size: rawReadme.length, ext: 'md' });
    for (const f of bundled?.crawledFiles || []) mergedMap.set(f.path, f);

    const probeFiles = [...mergedMap.values()].sort(
      (a, b) => scoreEntryCandidate(b.path) - scoreEntryCandidate(a.path) || a.path.localeCompare(b.path),
    );
    const entryNode = probeFiles[0];
    const entryCode =
      entryNode && entryNode.path !== 'index.html'
        ? await fetchRepoFileContent(owner, repo, rawRef, entryNode.path, fetchOpts).catch(
            () => rawHtml || rawPkg,
          )
        : rawHtml || rawPkg || rawReadme;

    const dependencies = Object.keys(pkg?.dependencies || {});
    const isLiveReact = Boolean(bundled?.srcDoc && dependencies.includes('react'));
    const rawSession: VirtualRepoSession = {
      owner,
      repo,
      branch,
      commitSha: liveSha || undefined,
      kind: bundled?.srcDoc ? 'web-live' : 'virtual-vm',
      runtimeLabel: detectRuntimeLabel(probeFiles, pkg, project, isLiveReact),
      files: probeFiles,
      entryPath: entryNode?.path || 'index.html',
      entryCode,
      readme: rawReadme || project.summary,
      dependencies: dependencies.length > 0 ? dependencies : project.techStack,
      scripts: pkg?.scripts || {},
      srcDoc: bundled?.srcDoc,
      logs: [
        `[vm] mounted live stream for ${owner}/${repo}@${liveSha ? liveSha.slice(0, 7) : branch}`,
        `[vm] crawled ${probeFiles.length} repository modules directly from GitHub raw`,
        bundled?.srcDoc ? '[vm] compiled ES module bundle -> sandbox live' : '[vm] source workspace active',
      ],
    };
    sessionCache.set(repoKey, rawSession);
    storeSession(owner, repo, rawSession);
    return rawSession;
  }

  const allBlobs: RepoFileNode[] = (treeData.tree || [])
    .filter((item) => item.type === 'blob' && !item.path.startsWith('.git/'))
    .map((item) => ({ path: item.path, size: item.size || 0, ext: getExt(item.path) }));

  const sortedFiles = [...allBlobs]
    .sort((a, b) => scoreEntryCandidate(b.path) - scoreEntryCandidate(a.path) || a.path.localeCompare(b.path))
    .slice(0, 120);

  const fileSet = new Set(allBlobs.map((f) => f.path));

  const pkgNode = allBlobs.find((f) => f.path.toLowerCase() === 'package.json');
  const readmeNode = allBlobs.find((f) => /^readme(\.md|\.txt)?$/i.test(f.path));
  const htmlNode =
    allBlobs.find((f) => f.path.toLowerCase() === 'index.html') ||
    allBlobs.find((f) => f.path.toLowerCase() === 'public/index.html');

  const sortedCode = allBlobs
    .filter((f) => CODE_EXTS.has(f.ext) && f.path.toLowerCase() !== 'package-lock.json')
    .sort((a, b) => scoreEntryCandidate(b.path) - scoreEntryCandidate(a.path));
  const entryNode = sortedCode[0] || allBlobs[0];

  const fetchOpts = { bypassCache: force, cacheBust };
  const [pkgText, readmeText, entryText] = await Promise.all([
    pkgNode ? fetchRepoFileContent(owner, repo, rawRef, pkgNode.path, fetchOpts).catch(() => '') : Promise.resolve(''),
    readmeNode ? fetchRepoFileContent(owner, repo, rawRef, readmeNode.path, fetchOpts).catch(() => '') : Promise.resolve(''),
    entryNode ? fetchRepoFileContent(owner, repo, rawRef, entryNode.path, fetchOpts).catch(() => '') : Promise.resolve(''),
  ]);

  const pkg = parsePackageJson(pkgText);

  const bundled = htmlNode
    ? await bundleStaticHtml(owner, repo, rawRef, htmlNode.path, fileSet, pkg).catch(() => null)
    : null;

  const dependencies = Object.keys(pkg?.dependencies || {});
  const scripts = pkg?.scripts || {};
  const isLiveReact = Boolean(bundled?.srcDoc && dependencies.includes('react'));
  const runtimeLabel = detectRuntimeLabel(allBlobs, pkg, project, isLiveReact);
  const kind: VirtualRuntimeKind = bundled?.srcDoc ? 'web-live' : 'virtual-vm';

  const shortSha = liveSha ? liveSha.slice(0, 7) : branch;
  const logs: string[] = [
    `[vm] mounted ${owner}/${repo} @ ${shortSha} (${allBlobs.length} live repository files indexed)`,
    `[vm] detected runtime: ${runtimeLabel}`,
    entryNode ? `[vm] primary entry: ${entryNode.path} (${entryNode.size.toLocaleString()} B)` : `[vm] no source entrypoint`,
    dependencies.length > 0
      ? `[vm] packages (${dependencies.length}): ${dependencies.slice(0, 6).join(', ')}`
      : `[vm] zero external runtime packages required`,
    bundled?.srcDoc
      ? `[vm] bundled ${htmlNode?.path} from latest commit -> live sandbox ready`
      : `[vm] mounted interactive code workspace & architecture inspector`,
  ];

  const session: VirtualRepoSession = {
    owner,
    repo,
    branch: liveSha ? `${branch}@${liveSha.slice(0, 7)}` : branch,
    commitSha: liveSha || undefined,
    kind,
    runtimeLabel,
    files: sortedFiles,
    entryPath: entryNode?.path || '',
    entryCode: entryText || '// No previewable source file detected in repository root.',
    readme: readmeText || project.summary,
    dependencies,
    scripts,
    srcDoc: bundled?.srcDoc,
    logs,
  };

  sessionCache.set(repoKey, session);
  storeSession(owner, repo, session);
  return session;
}

export function inspectRepoForVirtualRun(
  project: Project,
  options: { force?: boolean } = {},
): Promise<VirtualRepoSession> {
  const key = project.repoUrl || project.id;
  if (!options.force) {
    const existing = inflightCache.get(key);
    if (existing) return existing;
  }

  const task = runInspection(project, Boolean(options.force)).finally(() => {
    inflightCache.delete(key);
  });
  inflightCache.set(key, task);
  return task;
}
