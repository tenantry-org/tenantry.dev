#!/usr/bin/env node
/**
 * Content pipeline for the docs site.
 *
 * Ingests the markdown docs authored in the Tenantry Core and Pro repos into `content/docs`, one tree per docs
 * version, preparing them for the Fumadocs render step:
 *   - injects frontmatter (`title` from the first H1, which is then removed from the body),
 *   - takes each guide's `description` from its line in the docs folder's index (README.md), or else from its first
 *     paragraph, and orders the sidebar as the index lists the guides,
 *   - rewrites relative `.md` links to clean docs paths (e.g. `(tenant-stores.md)` → `(tenant-stores)`),
 *   - adds the version's releases from each tag's CHANGELOG.md as the group's Changelog page (docs-changelog.mjs).
 * The pages are written as `.md`, which Fumadocs compiles as plain Markdown: braces and tags in a release's docs are
 * text, never code run while the site builds. Only the version's landing page, which this script writes, is MDX.
 *
 * The versions are listed in docs-versions.json (docs-versions.mjs), each with the release tags of Core's
 * repository and of the public tenantry-pro-docs repository (which each Pro release publishes to and tags; Vercel
 * cannot fetch the private Pro repository). Each tag's `docs/` folder is read from git, from partial clones kept
 * in `content/_src/{core,pro}` (gitignored), so the site shows what each release's packages do. The newest
 * version is written to `content/docs/(latest)` and served at /docs; each older one to `content/docs/v<version>`,
 * served at /docs/v<version>. Each is a Fumadocs root folder, which the sidebar offers as a version dropdown.
 * The list follows the release tags by itself (docs-versions-update.mjs and the docs-versions workflow).
 *
 * To preview unreleased docs locally, point CORE_DOCS_DIR / PRO_DOCS_DIR at a docs folder (for example
 * `PRO_DOCS_DIR=../tenantry-pro/docs pnpm dev`); it replaces the newest version's docs. Vercel and CI refuse these
 * overrides, and a missing source fails those builds instead of shipping without the docs.
 *
 * Run with: pnpm sync:docs
 */
import { execFileSync } from 'child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { changelogPage } from './docs-changelog.mjs';
import { guideIndex, orderPages, pageDescription } from './docs-description.mjs';
import {
  brokenDocsLinks,
  headingIds,
  linkApiTypes,
  relativeLinks,
  retargetLinksToOtherGroup,
  rewriteLinks,
} from './docs-links.mjs';
import {
  basePath,
  compareMinors,
  minorOf,
  oldestReleaseShown,
  readVersions,
  versionProblems,
} from './docs-versions.mjs';
import { CHANGELOG_SINCE, docsProblem, fileAt, hasTag, partialClone, REPOSITORIES, tagDate } from './docs-sources.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const siteRoot = resolve(here, '..');
const releaseBuild = Boolean(process.env.VERCEL || process.env.CI);

// Links in released docs to a heading by a slug the site does not produce (a heading's inline code keeps its type
// parameters, so `ITenantEntity<TKey>` is itenantentitytkey). Docs are read at their release tag, which cannot change:
// the next release corrects the link, and an entry goes when that release's docs leave the site.
const RELEASE_LINK_FIXES = {
  'core@v0.7.0': [['/core/core-concepts#itenantentity', '/core/core-concepts#itenantentitytkey']],
};

const groups = [
  {
    name: 'core',
    title: 'Tenantry Core',
    envVar: 'CORE_DOCS_DIR',
    repository: REPOSITORIES.core,
  },
  {
    name: 'pro',
    title: 'Tenantry Pro',
    envVar: 'PRO_DOCS_DIR',
    repository: REPOSITORIES.pro,
  },
];

function toFrontmatter(raw, group, source, dir, context, indexDescription) {
  const lines = raw.split('\n');
  let title = '';
  const body = [];
  let removedH1 = false;

  for (const line of lines) {
    if (!removedH1 && line.startsWith('# ')) {
      // Code spans are for the page heading; the sidebar and <title> show plain text.
      title = line.slice(2).replaceAll('`', '').trim();
      removedH1 = true;
      continue;
    }
    body.push(line);
  }

  const description = indexDescription ?? pageDescription(body);

  const linked = dir === 'api' ? body.join('\n') : linkApiTypes(body.join('\n'), context.apiTypes);
  const rewritten = rewriteLinks(linked, group, source, dir, context.base).trimStart();
  const fixed = (RELEASE_LINK_FIXES[`${group}@${source?.ref}`] ?? []).reduce(
    (text, [from, to]) => text.replaceAll(`](${context.base}${from})`, `](${context.base}${to})`),
    rewritten,
  );

  const yamlTitle = title.replaceAll('"', String.raw`\"`);
  const yamlDesc = description.replaceAll('"', String.raw`\"`);

  const released = source?.date ? `lastModified: "${source.date}"\n` : '';
  return `---\ntitle: "${yamlTitle}"\ndescription: "${yamlDesc}"\n${released}---\n\n${fixed}`;
}

// Writes one folder's markdown pages as MDX and returns their slugs (README.md becomes the folder's index), each with
// the description `descriptions` has for it, if any.
function syncFolder(sourceDir, outDir, group, linkSource, dir, context, descriptions = new Map()) {
  const slugs = [];
  for (const file of readdirSync(sourceDir).filter((f) => f.endsWith('.md'))) {
    const slug = file.toLowerCase() === 'readme.md' ? 'index' : file.replace(/\.md$/, '');
    const raw = readFileSync(join(sourceDir, file), 'utf8');
    const content = toFrontmatter(raw, group.name, linkSource, dir, context, descriptions.get(slug));
    for (const link of relativeLinks(content))
      brokenLinks.push(`${context.version} ${group.name}/${dir ? `${dir}/` : ''}${file}: ${link}`);
    writeFileSync(join(outDir, `${slug}.md`), content);
    slugs.push(slug);
    total += 1;
  }
  return slugs;
}

// The API reference's navigation: its index, then the types under a separator per namespace.
function apiPages(sourceDir, slugs) {
  const byNamespace = new Map();
  for (const slug of slugs.filter((slug) => slug !== 'index').sort()) {
    const text = readFileSync(join(sourceDir, `${slug}.md`), 'utf8');
    const namespace = text.match(/^Namespace: `([^`]+)`/m)?.[1] ?? 'Other';
    if (!byNamespace.has(namespace)) byNamespace.set(namespace, []);
    byNamespace.get(namespace).push(slug);
  }
  return [
    'index',
    ...[...byNamespace.keys()]
      .sort((a, b) => a.localeCompare(b))
      .flatMap((namespace) => [`---${namespace}---`, ...byNamespace.get(namespace)]),
  ];
}

let total = 0;
const brokenLinks = [];
const scratch = [];

function fail(message) {
  console.error(`sync-docs: ${message}`);
  process.exit(1);
}

// Why a tag's docs cannot be synced (docsProblem: a docs folder, and the release's section in its changelog), or null.
function tagProblem(dir, group, tag) {
  if (!tag) return 'no tag is pinned';
  if (!dir || !hasTag(dir, tag)) return `${tag} cannot be read`;
  return docsProblem(dir, group, tag);
}

// The docs folder of a tag, extracted to a temporary folder, with the tag's CHANGELOG.md beside it.
function docsAt(dir, tag) {
  const out = mkdtempSync(join(tmpdir(), 'tenantry-docs-'));
  scratch.push(out);
  const archive = execFileSync('git', ['-C', dir, 'archive', '--format=tar', tag, 'docs'], { maxBuffer: 1 << 28 }); // NOSONAR
  execFileSync('tar', ['-x', '-C', out], { input: archive }); // NOSONAR: tar from the build's PATH
  const changelog = fileAt(dir, tag, 'CHANGELOG.md');
  if (changelog !== null) writeFileSync(join(out, 'CHANGELOG.md'), changelog);
  return join(out, 'docs');
}

// The group's Changelog page, from the CHANGELOG.md beside its docs folder (the tag's, or a local preview's
// repository's), or null when there is none.
function syncChangelog(source, outDir, group, linkSource, context) {
  const file = join(source, '..', 'CHANGELOG.md');
  if (!existsSync(file)) {
    if (compareMinors(linkSource.minor, CHANGELOG_SINCE[group.name]) < 0) return null;
    const message = `no CHANGELOG.md for ${linkSource.minor} ${group.name}.`;
    if (releaseBuild) fail(message);
    console.warn(`sync-docs: ${message}`);
    return null;
  }
  const page = changelogPage(readFileSync(file, 'utf8'), {
    product: group.title,
    minor: linkSource.minor,
    fullChangelog: `${linkSource.repository}/blob/${linkSource.ref}/CHANGELOG.md`,
    // Nothing older than the group's first release sold, nor than the release the docs are of when that is older.
    from: oldestReleaseShown(group.name, context.tags[group.name]),
  });
  const content = toFrontmatter(page, group.name, linkSource, '', context);
  for (const link of relativeLinks(content)) brokenLinks.push(`${context.version} ${group.name}/CHANGELOG.md: ${link}`);
  writeFileSync(join(outDir, 'changelog.md'), content);
  total += 1;
  return 'changelog';
}

const versions = readVersions();
const problems = versionProblems(versions);
if (problems.length > 0) {
  const message = `docs-versions.json: ${problems.join(' ')}`;
  if (releaseBuild) fail(message);
  console.warn(`sync-docs: ${message}`);
}

const repositories = Object.fromEntries(
  groups.map((group) => [
    group.name,
    partialClone(group.name, versions.map((entry) => entry[group.name]).filter(Boolean)),
  ]),
);

const docsRoot = join(siteRoot, 'content', 'docs');
rmSync(docsRoot, { recursive: true, force: true });
mkdirSync(docsRoot, { recursive: true });

const folders = [];
// The versions whose Core and Pro docs are of different minors, while Pro has not released in Core's.
const mixed = [];
for (const [index, entry] of versions.entries()) {
  const latest = index === 0;
  const base = basePath(versions, entry.version);
  const folder = latest ? '(latest)' : `v${entry.version}`;

  // Each group's docs for this version: a local preview folder for the newest, otherwise the tag's docs.
  const sources = {};
  for (const group of groups) {
    const override = latest && process.env[group.envVar];
    if (override) {
      if (releaseBuild) fail(`${group.envVar} is set; release builds publish only the pinned releases.`);
      const dir = resolve(override);
      sources[group.name] = existsSync(dir)
        ? { dir, ref: 'master', minor: entry.version }
        : { problem: `${dir} does not exist` };
      continue;
    }
    const tag = entry[group.name];
    const repository = repositories[group.name];
    const problem = tagProblem(repository, group.name, tag);
    sources[group.name] = problem
      ? { problem }
      : { dir: docsAt(repository, tag), ref: tag, minor: minorOf(tag), date: tagDate(repository, tag) };
  }

  const missing = groups
    .filter((group) => sources[group.name].problem)
    .map((group) => `${group.name}: ${sources[group.name].problem}`);
  if (missing.length > 0) {
    const message = `no docs for ${entry.version} (${missing.join('; ')}).`;
    if (releaseBuild) fail(`${message} A build without these docs would publish none.`);
    console.warn(`sync-docs: ${message} Skipping.`);
    continue;
  }

  // Every type in both API references, so a guide's first mention of a type links to its page, across groups too.
  // A name defined twice (ServiceCollectionExtensions in two namespaces) is ambiguous and stays unlinked.
  const apiTypes = new Map();
  const ambiguous = new Set();
  for (const group of groups) {
    const apiSource = join(sources[group.name].dir, 'api');
    if (!existsSync(apiSource)) continue;
    for (const file of readdirSync(apiSource).filter((f) => f.endsWith('.md') && f !== 'README.md')) {
      const name = readFileSync(join(apiSource, file), 'utf8').match(/^# `([A-Za-z_]\w*)/)?.[1];
      if (!name) continue;
      if (apiTypes.has(name)) ambiguous.add(name);
      apiTypes.set(name, `${base}/${group.name}/api/${file.replace(/\.md$/, '')}`);
    }
  }
  for (const name of ambiguous) apiTypes.delete(name);

  const minors = groups.map((group) => sources[group.name].minor);
  if (new Set(minors).size > 1) {
    mixed.push({ version: entry.version, minors: groups.map(({ name }, i) => `${name} ${minors[i]}`).join(' and ') });
  }

  const context = { apiTypes, base, version: entry.version, tags: entry };
  const versionDir = join(docsRoot, folder);

  for (const group of groups) {
    const { dir: source, ref, minor, date } = sources[group.name];
    const outDir = join(versionDir, group.name);
    const linkSource = { repository: group.repository, ref, minor, date };
    mkdirSync(outDir, { recursive: true });

    const readme = readdirSync(source).find((file) => file.toLowerCase() === 'readme.md');
    const guides = guideIndex(readme ? readFileSync(join(source, readme), 'utf8') : '');
    const slugs = syncFolder(source, outDir, group, linkSource, '', context, guides.descriptions);
    const changelog = syncChangelog(source, outDir, group, linkSource, context);
    const pages = orderPages(changelog ? [...slugs, changelog] : slugs, guides);

    // The API reference (docs/api, generated in each repository from its XML documentation comments) is its own
    // section, last in the group, with its pages grouped by namespace.
    const apiSource = join(source, 'api');
    if (existsSync(apiSource)) {
      const apiDir = join(outDir, 'api');
      mkdirSync(apiDir, { recursive: true });
      const apiSlugs = syncFolder(apiSource, apiDir, group, linkSource, 'api', context);
      writeFileSync(
        join(apiDir, 'meta.json'),
        JSON.stringify({ title: 'API reference', pages: apiPages(apiSource, apiSlugs) }, null, 2) + '\n',
      );
      pages.push('api');
    }

    writeFileSync(join(outDir, 'meta.json'), JSON.stringify({ title: group.title, pages }, null, 2) + '\n');
    console.log(
      `sync-docs: ${entry.version} ${group.name} ← ${ref === 'master' ? source : ref} (${slugs.length} pages)`,
    );
  }

  // The version's landing page, and its folder as a root folder: the sidebar shows one version at a time and
  // offers the others in its dropdown. The line about the sidebar and search is marked data-web-only, so the page's
  // Markdown copy leaves it out (source.config.ts).
  writeFileSync(
    join(versionDir, 'index.mdx'),
    `---
title: "Tenantry documentation"
description: "Guides for Tenantry Core (open source) and Tenantry Pro${latest ? '' : `, version ${entry.version}`}."
---

Tenantry adds multi-tenancy, with tenant isolation, to ASP.NET Core and EF Core applications. Its releases are
numbered 0.x until 1.0.

- [Tenantry Core](${base}/core), open source: tenant resolution, and isolation in a shared database or a database per
  tenant.
- [Tenantry Pro](${base}/pro): provisioning and offboarding, migrations across tenant databases, schema per tenant
  and mixed mode, the tenant in background jobs and messages, and audit logging.

<p data-web-only>Use the sidebar to browse, or press <kbd>⌘</kbd> <kbd>K</kbd> to search.</p>
`,
  );
  writeFileSync(
    join(versionDir, 'meta.json'),
    JSON.stringify(
      {
        title: `v${entry.version}`,
        description: latest ? 'Latest release' : `Core ${entry.core}, Pro ${entry.pro}`,
        root: true,
        pages: ['index', 'core', 'pro'],
      },
      null,
      2,
    ) + '\n',
  );
  folders.push(folder);
}

writeFileSync(join(docsRoot, 'meta.json'), JSON.stringify({ pages: folders }, null, 2) + '\n');

// Every link into the docs must reach a page this sync wrote, and a heading on it: a page renamed or removed in a
// release would otherwise ship as a 404, and docs are read at release tags, so only a new release could fix it.
const written = new Map();
const files = new Map();
for (const folder of folders) {
  const base = folder === '(latest)' ? '/docs' : `/docs/${folder}`;
  for (const file of readdirSync(join(docsRoot, folder), { recursive: true }).filter((f) => /\.mdx?$/.test(f))) {
    const path = `${base}/${file.replace(/\\/g, '/').replace(/\.mdx?$/, '')}`.replace(/\/index$/, '');
    written.set(path, readFileSync(join(docsRoot, folder, file), 'utf8'));
    files.set(path, join(docsRoot, folder, file));
  }
}
for (const { version, minors } of mixed) {
  const base = basePath(versions, version);
  const ids = new Map([...written].map(([path, markdown]) => [path, headingIds(markdown)]));
  for (const [path, file] of files) {
    const group = groups.find(({ name }) => path === `${base}/${name}` || path.startsWith(`${base}/${name}/`));
    if (!group) continue;
    const markdown = retargetLinksToOtherGroup(written.get(path), group.name, ids, base);
    if (markdown === written.get(path)) continue;
    console.warn(`sync-docs: ${path}: links the ${minors} docs do not have now go to the nearest page.`);
    written.set(path, markdown);
    writeFileSync(file, markdown);
  }
}
for (const link of brokenDocsLinks(written, '/docs')) brokenLinks.push(`${link} (no such page or heading)`);
for (const dir of scratch) rmSync(dir, { recursive: true, force: true });

if (folders.length === 0) {
  if (releaseBuild) fail('no docs version could be synced.');
  console.warn('sync-docs: no docs version could be synced; /docs will be empty.');
}

if (brokenLinks.length > 0) {
  const message = `sync-docs: links that would 404, or miss their heading, on the site:\n  ${brokenLinks.join('\n  ')}`;
  if (releaseBuild) {
    console.error(message);
    process.exit(1);
  }
  console.warn(message);
}

console.log(`sync-docs: wrote ${total} files + nav to content/docs/ (${folders.join(', ')})`);
