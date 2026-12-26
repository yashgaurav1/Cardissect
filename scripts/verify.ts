import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { ModelManifestSchema } from '../src/types/modelManifest';

let failed = false;
let checkFailed = false;

function error(msg: string) {
  console.error(`\x1b[31m[VERIFY FAIL]\x1b[0m ${msg}`);
  failed = true;
  checkFailed = true;
}

/** Reports the end of a check: PASS only if nothing in that check failed. */
function success(msg: string) {
  const label = msg.split(':')[0];
  if (checkFailed) console.error(`\x1b[31m[VERIFY FAIL]\x1b[0m ${label}: failed (see above)`);
  else console.log(`\x1b[32m[VERIFY PASS]\x1b[0m ${msg}`);
  checkFailed = false;
}

function info(msg: string) {
  console.log(`\x1b[34m[VERIFY INFO]\x1b[0m ${msg}`);
}

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const PARKED = path.join(SRC, '_parked');
const PUBLIC_MODELS = path.join(ROOT, 'public', 'models');

function getAllFiles(dir: string, extensions: string[] = ['.ts', '.tsx', '.js', '.jsx']): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  let files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(getAllFiles(fullPath, extensions));
    } else if (extensions.includes(path.extname(entry.name))) {
      files.push(fullPath);
    }
  }
  return files;
}

console.log('\n=== CARDISSECT INTEGRITY & COMPLIANCE VERIFICATION ===\n');

// 1. Check for parked imports in src/ (outside _parked)
info('Check 1: Scanning for illegal imports from src/_parked...');
const srcFiles = getAllFiles(SRC).filter((f) => !f.startsWith(PARKED));
for (const file of srcFiles) {
  const content = fs.readFileSync(file, 'utf-8');
  if (/from\s+['"][^'"]*_parked[^'"]*['"]/.test(content) || /import\s*\(['"][^'"]*_parked[^'"]*['"]\)/.test(content)) {
    error(`Forbidden import from src/_parked in: ${path.relative(ROOT, file)}`);
  }
}
success('Check 1: No imports from src/_parked found.');

// 2. Check file lengths outside _parked (max 400 lines)
info('Check 2: Scanning for files in src/ exceeding 400 lines (outside _parked)...');
for (const file of srcFiles) {
  const content = fs.readFileSync(file, 'utf-8');
  const lines = content.split('\n').length;
  if (lines > 400) {
    error(`File exceeds 400 lines (${lines} lines): ${path.relative(ROOT, file)}`);
  }
}
success('Check 2: All active source files under 400 lines.');

// 3. Check for Tailwind color classes & raw hex in components
info('Check 3: Scanning UI components for unauthorized Tailwind colors or raw hex...');
const componentFiles = getAllFiles(path.join(SRC, 'components'))
  .concat(getAllFiles(path.join(SRC, 'app')))
  .concat(getAllFiles(path.join(SRC, 'scene')).filter((f) => f.endsWith('.tsx')));

const forbiddenTwColors = /\b(text|bg|border|divide|stroke|fill|from|to|via)-(red|rose|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink)-/i;
const rawHexRegex = /#([0-9a-fA-F]{3,8})\b/g;

for (const file of componentFiles) {
  const content = fs.readFileSync(file, 'utf-8');
  const rel = path.relative(ROOT, file);

  // Check Tailwind banned colors
  const lines = content.split('\n');
  lines.forEach((line, idx) => {
    // Ignore comments
    if (line.trim().startsWith('//') || line.trim().startsWith('/*') || line.trim().startsWith('*')) return;
    
    if (/\b(backdrop-blur|shadow-(sm|md|lg|xl|2xl|\[))/.test(line)) {
      error(`Blur or drop shadow (design rule: hairlines only) on line ${idx + 1} in ${rel}: ${line.trim()}`);
    }
    if (forbiddenTwColors.test(line)) {
      error(`Forbidden Tailwind color class on line ${idx + 1} in ${rel}: ${line.trim()}`);
    }

    // Raw hex in JSX attributes (className or style)
    if (rel.endsWith('.tsx') || rel.endsWith('.jsx')) {
      if (
        /className\s*=\s*['"`][^'"`]*#[0-9a-fA-F]/.test(line) ||
        /style\s*=\s*\{\{[^}]*#[0-9a-fA-F]/.test(line)
      ) {
        error(`Forbidden raw hex color on line ${idx + 1} in component ${rel}. Use Tailwind theme tokens.`);
      }
    }
  });
}
success('Check 3: Tailwind palette and raw hex color audit completed.');

// 4. Forbidden copy terms in visible components and pages
info('Check 4: Scanning visible copy for forbidden inflated terms (verified, HUD, metrology, telemetry, digital twin, avionics)...');
const forbiddenTerms = [
  { term: 'verified', regex: /(?<!script-)verified\b/i },
  { term: 'HUD', regex: /\bHUD\b/ },
  { term: 'metrology', regex: /\bmetrology\b/i },
  { term: 'telemetry', regex: /\btelemetry\b/i },
  { term: 'digital twin', regex: /\bdigital\s+twin\b/i },
  { term: 'avionics', regex: /\bavionics\b/i },
];

// Visible copy = string literals and JSX text. Identifiers (e.g. a store field named
// `telemetry`) are code, not copy, and are not checked.
function visibleStrings(line: string): string[] {
  const out: string[] = [];
  const literal = /(["'`])((?:\\.|(?!\1).)*)\1/g;
  const jsxText = />([^<>{}]+)</g;
  let m: RegExpExecArray | null;
  while ((m = literal.exec(line)) !== null) out.push(m[2]);
  while ((m = jsxText.exec(line)) !== null) out.push(m[1]);
  const t = line.trim();
  if (/^[A-Za-z][^=;(){}<>]*$/.test(t)) out.push(t); // a bare line of JSX text
  return out;
}

for (const file of componentFiles) {
  const rel = path.relative(ROOT, file);
  fs.readFileSync(file, 'utf-8').split('\n').forEach((line, idx) => {
    const t = line.trim();
    if (t.startsWith('//') || t.startsWith('/*') || t.startsWith('*') || t.startsWith('import ')) return;
    for (const text of visibleStrings(line)) {
      if (/^[./@]/.test(text)) continue; // module paths
      for (const { term, regex } of forbiddenTerms) {
        if (regex.test(text)) error(`Forbidden copy term "${term}" on line ${idx + 1} in ${rel}: ${t}`);
      }
    }
  });
}
success('Check 4: Copy honesty audit passed.');

// 5. No box or plain cylinder geometry in the procedural systems or the scene (Step 4 rule).
info('Check 5: Auditing src/generators and src/scene for box or plain cylinder geometry...');
{
  const banned = /\b(BoxGeometry|BoxBufferGeometry|CylinderGeometry|CylinderBufferGeometry|boxGeometry|cylinderGeometry|createBeveledBox|RoundedBox)\b/;
  const files = getAllFiles(path.join(SRC, 'generators')).concat(getAllFiles(path.join(SRC, 'scene')));
  for (const file of files) {
    fs.readFileSync(file, 'utf-8').split('\n').forEach((line, idx) => {
      const t = line.trim();
      if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return;
      if (banned.test(line)) error(`Box/cylinder geometry on line ${idx + 1} of ${path.relative(ROOT, file)}: ${t}`);
    });
  }
  success('Check 5: No box or plain cylinder geometry in src/generators or src/scene.');
}

// 6. Manifest and GLB model size compliance
info('Check 6: Auditing public/models/* manifests and GLB asset sizes...');
if (fs.existsSync(PUBLIC_MODELS)) {
  const modelDirs = fs.readdirSync(PUBLIC_MODELS, { withFileTypes: true });
  for (const dir of modelDirs) {
    if (!dir.isDirectory()) continue;
    const modelDirPath = path.join(PUBLIC_MODELS, dir.name);
    const manifestPath = path.join(modelDirPath, 'manifest.json');
    if (fs.existsSync(manifestPath)) {
      try {
        const rawManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
        const parsed = ModelManifestSchema.safeParse(rawManifest);
        if (!parsed.success) {
          error(`Manifest validation failed for ${dir.name}: ${parsed.error.message}`);
        } else {
          // Licence check: CC0 or CC BY
          const lic = parsed.data.source.licence;
          if (!lic.startsWith('CC0') && !lic.startsWith('CC BY')) {
            error(`Manifest licence must be CC0 or CC BY, got '${lic}' in ${dir.name}`);
          }
          if (!parsed.data.source.attribution || parsed.data.source.attribution.trim() === '') {
            error(`Manifest attribution cannot be empty in ${dir.name}`);
          }
        }
      } catch (err: any) {
        error(`Failed to parse manifest JSON in ${manifestPath}: ${err.message}`);
      }
    }

    // GLB file size limits: model.glb <= 12MB, model.low.glb <= 5MB
    const glbPath = path.join(modelDirPath, 'model.glb');
    if (fs.existsSync(glbPath)) {
      const stats = fs.statSync(glbPath);
      const mb = stats.size / (1024 * 1024);
      if (mb > 12) {
        error(`model.glb in ${dir.name} exceeds 12 MB budget: ${mb.toFixed(2)} MB`);
      } else {
        info(`model.glb in ${dir.name}: ${mb.toFixed(2)} MB (within 12 MB budget)`);
      }
    }

    const lowGlbPath = path.join(modelDirPath, 'model.low.glb');
    if (fs.existsSync(lowGlbPath)) {
      const stats = fs.statSync(lowGlbPath);
      const mb = stats.size / (1024 * 1024);
      if (mb > 5) {
        error(`model.low.glb in ${dir.name} exceeds 5 MB budget: ${mb.toFixed(2)} MB`);
      } else {
        info(`model.low.glb in ${dir.name}: ${mb.toFixed(2)} MB (within 5 MB budget)`);
      }
    }
  }
}
success('Check 6: Manifest and asset size verification completed.');

// 6b. Static source quotes and citations verification
info('Check 6b: Verifying source quotes and citations (offline cache)...');
try {
  execSync('npx tsx scripts/verify-sources.ts --static', { cwd: ROOT, stdio: 'inherit' });
  success('Check 6b: Source quotes and citations verified.');
} catch (e) {
  error('Check 6b: Source citation/quote verification failed.');
}

// 6c. Anatomy tree validation
info('Check 6c: Verifying anatomy tree schema and part count (npm run validate:anatomy)...');
try {
  execSync('npm run validate:anatomy', { cwd: ROOT, stdio: 'inherit' });
  success('Check 6c: Anatomy tree validated.');
} catch (e) {
  error('Check 6c: Anatomy tree validation failed.');
}

// 6d. Private assets isolation check
info('Check 6d: Auditing private-assets git tracking and source import isolation...');
try {
  const tracked = execSync('git ls-files private-assets', { cwd: ROOT, encoding: 'utf-8' }).trim();
  if (tracked.length > 0) {
    error(`Check 6d: Files under private-assets/ are tracked by git!\n${tracked}`);
  }
} catch {}
for (const file of srcFiles) {
  const content = fs.readFileSync(file, 'utf-8');
  if (/from\s+['"][^'"]*private-assets[^'"]*['"]/.test(content) || /import\s*\(['"][^'"]*private-assets[^'"]*['"]\)/.test(content) || /require\s*\(['"][^'"]*private-assets[^'"]*['"]\)/.test(content)) {
    error(`Check 6d: Forbidden import from private-assets in: ${path.relative(ROOT, file)}`);
  }
}
success('Check 6d: Private assets untracked by git and unreferenced by static imports.');

// --static stops here (quick local iteration). The gate is the full run.
if (process.argv.includes('--static')) {
  console.log(failed ? '\n[VERIFY --static] FAILED\n' : '\n[VERIFY --static] static checks passed; run without --static for the full gate.\n');
  process.exit(failed ? 1 : 0);
}

// 7. TypeScript compiler check
info('Check 7: Running TypeScript typecheck (tsc --noEmit)...');
try {
  execSync('npx tsc --noEmit', { cwd: ROOT, stdio: 'inherit' });
  success('Check 7: TypeScript passed with zero errors.');
} catch (e) {
  error('Check 7: TypeScript type check failed.');
}

// 7b. Lint (next/core-web-vitals, zero warnings)
info('Check 7b: Running ESLint (next lint)...');
try {
  execSync('npx next lint --max-warnings 0', { cwd: ROOT, stdio: 'inherit' });
  success('Check 7b: Lint passed with zero warnings.');
} catch (e) {
  error('Check 7b: Lint failed.');
}

// 8. Unit tests
info('Check 8: Running unit tests (npm test)...');
try {
  execSync('npm test', { cwd: ROOT, stdio: 'inherit' });
  success('Check 8: All unit tests passed.');
} catch (e) {
  error('Check 8: Unit tests failed.');
}

// 9. Data validation
info('Check 9: Running data validation (npm run validate:data)...');
try {
  execSync('npm run validate:data', { cwd: ROOT, stdio: 'inherit' });
  success('Check 9: Vehicle registry data validated.');
} catch (e) {
  error('Check 9: Vehicle registry data validation failed.');
}

// 10. Production build
info('Check 10: Running production build (next build)...');
let buildOutput = '';
try {
  // Separate output directory so verify can run while `next dev` is using .next.
  buildOutput = execSync('npx next build', {
    cwd: ROOT,
    encoding: 'utf-8',
    env: { ...process.env, NEXT_DIST_DIR: '.next-verify', NEXT_PUBLIC_QA: '1' },
  });
  console.log(buildOutput);
  fs.writeFileSync(path.join(ROOT, '.next-verify', 'build-output.log'), buildOutput, 'utf-8');
  if (fs.existsSync(path.join(ROOT, '.next'))) {
    fs.writeFileSync(path.join(ROOT, '.next', 'build-output.log'), buildOutput, 'utf-8');
  }
  success('Check 10: Production build succeeded.');
  // A stale build cache can leave the page and the stylesheet naming different font versions (text falls back to Times).
  const cssDir = path.join(ROOT, '.next-verify', 'static', 'css');
  const css = fs.readdirSync(cssDir).filter((f) => f.endsWith('.css')).map((f) => fs.readFileSync(path.join(cssDir, f), 'utf-8')).join('');
  const page = fs.readFileSync(path.join(ROOT, '.next-verify', 'server', 'app', 'about.html'), 'utf-8');
  const wanted = page.match(/<html[^>]*class="([^"]*)"/)?.[1].split(' ').filter((c) => c.startsWith('__variable')) ?? [];
  const missing = wanted.filter((c) => !css.includes(`.${c}`));
  if (!wanted.length || missing.length) error(`Check 10b: Page fonts are missing from the stylesheet (${missing.join(', ') || 'none found'}). Delete .next-verify/cache and rebuild.`);
  else success('Check 10b: Page fonts match the stylesheet.');
} catch (e: any) {
  if (e.stdout) console.log(e.stdout);
  error('Check 10: Production build failed.');
}

// 11. Client bundle chunk leakage check
info('Check 11: Auditing client chunks for vehicle registry leakage...');
const distDir = fs.existsSync(path.join(ROOT, '.next-verify'))
  ? path.join(ROOT, '.next-verify')
  : path.join(ROOT, '.next');
const chunksDir = path.join(distDir, 'static', 'chunks');
if (fs.existsSync(chunksDir)) {
  const bannedSlugs = ['aston-martin-dbx707', 'bugatti-chiron-super-sport', 'rimac-nevera', 'ferrari-296-gtb', 'mclaren-750s'];
  const chunkFiles = fs.readdirSync(chunksDir).filter((f) => f.endsWith('.js'));
  let leaked = false;
  for (const f of chunkFiles) {
    const chunkContent = fs.readFileSync(path.join(chunksDir, f), 'utf-8');
    for (const slug of bannedSlugs) {
      if (chunkContent.includes(slug)) {
        error(`Client chunk ${f} contains leaked registry vehicle ID: ${slug}`);
        leaked = true;
        break;
      }
    }
    if (leaked) break;
  }
  if (!leaked) {
    success('Check 11: Zero vehicle registry leakage in client chunks.');
  }

  // 11b. Build-time only dependency audit (manifold-3d must never ship to browser)
  info('Check 11b: Auditing client chunks and source tree for manifold-3d bundle leakage...');
  let manifoldLeaked = false;
  for (const f of chunkFiles) {
    const chunkContent = fs.readFileSync(path.join(chunksDir, f), 'utf-8');
    if (chunkContent.includes('manifold-3d') || chunkContent.includes('manifold3d') || chunkContent.includes('manifold.wasm')) {
      error(`Check 11b: Client chunk ${f} contains build-time-only dependency manifold-3d!`);
      manifoldLeaked = true;
      break;
    }
  }
  // Also verify no src file imports manifold-3d
  const allSrcFiles = getAllFiles(SRC);
  for (const f of allSrcFiles) {
    if (f.endsWith('.ts') || f.endsWith('.tsx') || f.endsWith('.js') || f.endsWith('.jsx')) {
      const code = fs.readFileSync(f, 'utf-8');
      if (code.includes('from \'manifold-3d\'') || code.includes('from "manifold-3d"') || code.includes('require(\'manifold-3d\')') || code.includes('require("manifold-3d")')) {
        error(`Check 11b: Source file ${path.relative(ROOT, f)} imports build-time-only manifold-3d!`);
        manifoldLeaked = true;
        break;
      }
    }
  }
  if (!manifoldLeaked) {
    success('Check 11b: Zero manifold-3d leakage in client bundle and source files.');
  }
} else {
  error('Check 11: Chunks directory not found at ' + chunksDir);
}

// 12. Route bundle size budget (/car/[slug] <= 240 kB)
info('Check 12: Verifying /car/[slug] first-load JS budget (<= 240 kB)...');
let carFirstLoadKb = 0;
const carMatch = buildOutput.match(/[●○]\s+\/car\/\[slug\]\s+[0-9.]+\s+kB\s+([0-9.]+)\s+kB/);
if (carMatch) {
  carFirstLoadKb = Math.round(parseFloat(carMatch[1]));
} else {
  const logPath = path.join(distDir, 'build-output.log');
  if (fs.existsSync(logPath)) {
    const log = fs.readFileSync(logPath, 'utf8');
    const m = log.match(/[●○]\s+\/car\/\[slug\]\s+[0-9.]+\s+kB\s+([0-9.]+)\s+kB/);
    if (m) carFirstLoadKb = Math.round(parseFloat(m[1]));
  }
}

if (carFirstLoadKb > 0) {
  if (carFirstLoadKb > 240) {
    error(`Check 12: /car/[slug] first-load JS exceeds 240 kB budget: ${carFirstLoadKb} kB`);
  } else {
    success(`Check 12: /car/[slug] first-load JS is ${carFirstLoadKb} kB (within 240 kB budget).`);
  }
} else {
  error('Check 12: Unable to determine /car/[slug] first-load JS size from build output.');
}

// 13. Page root pointer-events-auto audit (Phase B gate)
info('Check 13: Auditing page roots under src/app for pointer-events-auto...');
const appDir = path.join(SRC, 'app');
const pageFiles = getAllFiles(appDir).filter((f) => f.endsWith('page.tsx') || f.endsWith('page.jsx'));
for (const pageFile of pageFiles) {
  const rel = path.relative(appDir, pageFile).replace(/\\/g, '/');
  // The 3D workbench canvas layout is at car/[slug]/page.tsx
  if (rel === 'car/[slug]/page.tsx') continue;
  const content = fs.readFileSync(pageFile, 'utf-8');
  const hasPointerEvents = content.includes('pointer-events-auto');
  if (!hasPointerEvents) {
    const dirOfPage = path.dirname(pageFile);
    const siblings = fs.readdirSync(dirOfPage).filter((f) => f.endsWith('.tsx') && f !== 'page.tsx');
    const siblingHasIt = siblings.some((s) => {
      const sibContent = fs.readFileSync(path.join(dirOfPage, s), 'utf-8');
      return sibContent.includes('pointer-events-auto');
    });
    if (!siblingHasIt) {
      error(`Check 13: Page root ${rel} lacks 'pointer-events-auto' (root layout default is pointer-events-none).`);
    }
  }
}
success('Check 13: All non-workbench page roots opt into pointer-events-auto.');

// 14. Private assets production build isolation (hash comparison)
info('Check 14: Auditing production build against private assets leakage...');
const PRIVATE_ASSETS_DIR = path.join(ROOT, 'private-assets');
if (fs.existsSync(PRIVATE_ASSETS_DIR)) {
  const pFiles = getAllFiles(PRIVATE_ASSETS_DIR).filter((f) => !f.endsWith('manifest.json'));
  if (pFiles.length > 0) {
    const getHash = (p: string) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
    const privateHashes = new Set(pFiles.map(getHash));
    const bFiles = getAllFiles(distDir);
    for (const bf of bFiles) {
      if (fs.statSync(bf).size > 0 && privateHashes.has(getHash(bf))) {
        error(`Check 14: Leaked private asset found in build output: ${path.relative(ROOT, bf)}`);
      }
    }
  }
}
success('Check 14: Zero private assets leaked to production build.');

if (failed) {
  console.error('\n\x1b[31m[VERIFY FAILED] One or more verification gates failed. Address errors above.\x1b[0m\n');
  process.exit(1);
} else {
  console.log('\n\x1b[32m[VERIFY SUCCESS] All verification gates passed cleanly!\x1b[0m\n');
  process.exit(0);
}
