import fs from 'node:fs';
import path from 'node:path';

const repoRoot = process.cwd();
const ignoredDirs = new Set(['.git', 'dist', 'node_modules', 'storybook-static']);
const ignoredRelativeDirs = new Set(['.agents/skills']);
// Target is either `<...>` (CommonMark angle form; may hold spaces and parens) or a bare run.
const markdownLinkPattern = /(?<!!)\[[^\]]*]\((?:<([^>\n]+)>|([^)\s]+))(?:\s+"[^"]*")?\)/g;
const inlinePathPattern = /(?<![\w./-])(?:src|docs|\.agents)\/[A-Za-z0-9_./*-]+/g;
const generatedCitationSpanTargetPattern = /^(?:start|end)\\?_span$/;
const markdownFiles = [];
const failures = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignoredDirs.has(entry.name)) continue;
    visit(path.join(dir, entry.name), entry);
  }
}

const isIgnoredDir = (fullPath) => ignoredRelativeDirs.has(path.relative(repoRoot, fullPath).split(path.sep).join('/'));
const isMarkdown = (entry) => entry.isFile() && entry.name.endsWith('.md');

/** A folder is walked (unless ignored); a markdown file is collected. */
function visit(fullPath, entry) {
  if (entry.isDirectory()) {
    if (!isIgnoredDir(fullPath)) walk(fullPath);
    return;
  }
  if (isMarkdown(entry)) markdownFiles.push(fullPath);
}

function stripFragment(target) {
  const hashIndex = target.indexOf('#');
  return hashIndex === -1 ? target : target.slice(0, hashIndex);
}

function shouldSkipTarget(target) {
  return (
    target === '' ||
    target.startsWith('#') ||
    generatedCitationSpanTargetPattern.test(target) ||
    /^[a-z][a-z0-9+.-]*:/i.test(target)
  );
}

function normalizeRelativeTarget(filePath, target) {
  const withoutFragment = stripFragment(decodeURI(target));
  if (shouldSkipTarget(withoutFragment)) return null;
  if (withoutFragment.startsWith('/')) {
    return path.join(repoRoot, withoutFragment);
  }
  return path.resolve(path.dirname(filePath), withoutFragment);
}

function pathExists(targetPath) {
  return fs.existsSync(targetPath);
}

function locationFor(content, index) {
  const before = content.slice(0, index);
  const line = before.split('\n').length;
  return line;
}

function report(filePath, line, message) {
  failures.push(`${path.relative(repoRoot, filePath)}:${line} ${message}`);
}

const trimTrailingPunctuation = (target) => target.replace(/[.,;:!?]+$/, '');

/** A link pointing at a local path that isn't there (anchors, URLs and generated spans don't count). */
function isBrokenLink(filePath, rawTarget) {
  if (shouldSkipTarget(rawTarget)) return false;
  const targetPath = normalizeRelativeTarget(filePath, rawTarget);
  return Boolean(targetPath) && !pathExists(targetPath);
}

function validateMarkdownLinks(filePath, content) {
  for (const match of content.matchAll(markdownLinkPattern)) {
    const rawTarget = trimTrailingPunctuation(match[1] ?? match[2]);
    if (!isBrokenLink(filePath, rawTarget)) continue;
    report(filePath, locationFor(content, match.index), `broken markdown link target "${rawTarget}"`);
  }
}

/** An inline repo path that isn't there; globs are left alone. */
const isMissingInlinePath = (rawTarget) => !rawTarget.includes('*') && !pathExists(path.resolve(repoRoot, rawTarget));

function validateInlinePaths(filePath, content) {
  for (const match of content.matchAll(inlinePathPattern)) {
    const rawTarget = trimTrailingPunctuation(match[0]);
    if (!isMissingInlinePath(rawTarget)) continue;
    report(filePath, locationFor(content, match.index), `missing inline path "${rawTarget}"`);
  }
}

walk(repoRoot);

for (const filePath of markdownFiles) {
  const content = fs.readFileSync(filePath, 'utf8');
  validateMarkdownLinks(filePath, content);
  validateInlinePaths(filePath, content);
}

if (failures.length > 0) {
  console.error('Documentation reference check failed:');
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log(`Documentation reference check passed for ${markdownFiles.length} markdown files.`);
