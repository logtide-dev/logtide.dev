// Runs after `astro build`. Fails when an entry of src/content has no page in
// dist/, or a page is missing one of the diagrams its source declares. Astro can
// drop both without a non-zero exit code, see patches/ for the known cause.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const contentDir = join(root, 'src/content');
const distDir = join(root, 'dist');

// A new collection has to be listed here, or the check fails.
const ROUTES = {
  blog: 'blog',
  'use-cases': 'use-cases',
  integrations: 'integrations',
  comparisons: 'vs',
  changelog: 'changelog',
};

function readEntry(file) {
  const source = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(source);
  const front = match?.[1] ?? '';
  const field = (name) => new RegExp(`^${name}:[ \\t]*["']?([^"'#\\n]*)`, 'm').exec(front)?.[1].trim();
  return { field, body: source.slice(match?.[0].length ?? 0) };
}

// Fences that open a diagram. A ```d2 line quoted inside a longer fence is text.
function countDiagrams(body) {
  let open = null;
  let count = 0;
  for (const line of body.split('\n')) {
    const fence = /^[ \t]*(`{3,}|~{3,})[ \t]*([^\s`]*)/.exec(line);
    if (!fence) continue;
    const [, marker, lang] = fence;
    if (!open) {
      open = marker;
      if (lang === 'd2') count++;
    } else if (marker.startsWith(open) && !lang) {
      open = null;
    }
  }
  return count;
}

const errors = [];
let entries = 0;
let diagrams = 0;

for (const dirent of readdirSync(contentDir, { withFileTypes: true })) {
  if (!dirent.isDirectory()) continue;
  const collection = dirent.name;
  const route = ROUTES[collection];
  if (!route) {
    errors.push(`src/content/${collection}/: unknown collection, add its route to scripts/check-build-output.mjs`);
    continue;
  }

  const dir = join(contentDir, collection);
  for (const name of readdirSync(dir, { recursive: true })) {
    if (!name.endsWith('.md')) continue;
    const file = join(dir, name);
    const source = relative(root, file).replaceAll('\\', '/');
    const { field, body } = readEntry(file);
    if (field('draft') === 'true') continue;
    if (collection === 'changelog' && field('status') !== 'released') continue;

    const id = field('slug') || name.replaceAll('\\', '/').replace(/\.md$/, '');
    if (!/^[a-z0-9_/-]+$/.test(id)) {
      errors.push(`${source}: cannot tell its URL, use only a-z, 0-9, "-" and "_" in the file name`);
      continue;
    }

    let slug = id;
    if (collection === 'changelog') {
      // Same grouping as releaseGroupSlug in src/lib/changelog.ts.
      const release = /^v(\d+)-(\d+)-\d+$/.exec(id);
      if (!release) continue;
      slug = `v${release[1]}-${release[2]}`;
    }

    entries++;
    const page = `${route}/${slug}/index.html`;
    if (!existsSync(join(distDir, page))) {
      errors.push(`${source}: no page at dist/${page}`);
      continue;
    }

    const html = readFileSync(join(distDir, page), 'utf8');
    if (collection === 'changelog' && !html.includes(`id="${id}"`)) {
      errors.push(`${source}: release missing from dist/${page}`);
      continue;
    }

    const expected = countDiagrams(body);
    if (!expected) continue;
    // Every SVG written by D2 carries this attribute on its root element.
    const found = html.split('data-d2-version=').length - 1;
    diagrams += expected;
    if (found < expected) {
      errors.push(`${source}: ${expected} diagram(s) in the source, ${found} in dist/${page}`);
    }
  }
}

if (!entries) errors.push('no content entries found, nothing was checked');

if (errors.length) {
  console.error(`check-build-output: the build is incomplete, ${errors.length} problem(s):`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
console.log(`check-build-output: ${entries} entries have their page, ${diagrams} diagrams present`);
