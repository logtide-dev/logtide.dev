// Checks the sea engraving art files and their usage. Exits 1 on any violation.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const FULL_MAX = 300 * 1024;
const SM_MAX = 120 * 1024;
const FOOTER = 'footer-seabed';
const FOOTER_FILE = join('src', 'components', 'Footer.astro').replaceAll('\\', '/');

const errors = [];

const registry = readFileSync(join(root, 'src/data/engravings.ts'), 'utf8')
  .match(/^\s*'([^']+)'\s*:\s*\{/gm)
  ?.map((l) => l.match(/'([^']+)'/)[1]) ?? [];
if (registry.length === 0) errors.push('no names found in src/data/engravings.ts');

for (const name of registry) {
  for (const [file, max] of [[`${name}.webp`, FULL_MAX], [`${name}-sm.webp`, SM_MAX]]) {
    const p = join(root, 'public/art', file);
    if (!existsSync(p)) {
      errors.push(`missing public/art/${file}`);
      continue;
    }
    const size = statSync(p).size;
    if (size > max) errors.push(`public/art/${file} is ${Math.round(size / 1024)} KB, limit ${max / 1024} KB`);
  }
}

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

// Yields each <Engraving ...> tag, ending at the first '>' outside quotes and braces.
function* engravingTags(text) {
  for (const start of text.matchAll(/<Engraving\b/g)) {
    let depth = 0;
    let quote = null;
    let i = start.index;
    for (; i < text.length; i++) {
      const c = text[i];
      if (quote) {
        if (c === quote) quote = null;
      } else if (c === '"' || c === "'" || c === '`') quote = c;
      else if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === '>' && depth <= 0) break;
    }
    yield text.slice(start.index, i + 1);
  }
}

const srcFiles = walk(join(root, 'src'));
const usage = new Map();
for (const f of srcFiles) {
  const rel = f.slice(root.length).replace(/^[\\/]/, '').replaceAll('\\', '/');
  const text = readFileSync(f, 'utf8');
  if (text.includes('[STATO')) errors.push(`${rel} contains the placeholder "[STATO"`);
  if (extname(f) !== '.astro') continue;
  for (const tag of engravingTags(text)) {
    const m = tag.match(/\bname=(?:"([^"]*)"|'([^']*)')/);
    if (!m) {
      errors.push(`${rel} has an <Engraving without a literal name`);
      continue;
    }
    const name = m[1] ?? m[2];
    if (!registry.includes(name)) errors.push(`${rel} uses unknown engraving "${name}"`);
    if (!usage.has(name)) usage.set(name, new Set());
    usage.get(name).add(rel);
  }
}

for (const [name, files] of usage) {
  if (name === FOOTER) {
    for (const f of files) if (f !== FOOTER_FILE) errors.push(`${FOOTER} used in ${f}, only ${FOOTER_FILE} may use it`);
  } else if (files.size > 1) {
    errors.push(`${name} used in more than one file: ${[...files].join(', ')}`);
  }
}

if (errors.length) {
  for (const e of errors) console.error(e);
  process.exit(1);
}
console.log(`engravings ok (${registry.length} names)`);
