// Finds changes that make the gates weaker instead of the code better. Deterministic: it only reads git.
// Usage: node scripts/integrity.mjs <base> [allowed globs, comma separated]
// Compares <base> with HEAD and prints one finding per line: "<hard|soft>\t<kind>\t<file>\t<detail>".
//   soft  needs a reason under "## Integrity exceptions" in criteria.md (shown in the PR)
//   hard  a protected file changed and the ticket doesn't allow it: only the user can accept that
// Kinds: skip, lint-off, type-off, any, deleted-test, fewer-tests, fewer-asserts, gate-script, gate-file.
// Used by `tracker.sh proof` and `review-level`; .claude/hooks/protect-gates.mjs shares the path rules.
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const show = (ref, file) => {
  try { return git('show', `${ref}:${file}`); } catch { return null; }
};

const toRegExp = (glob) => new RegExp(`^${glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`);
export const matches = (file, globs) => globs.some((g) => toRegExp(g).test(file));
export const splitGlobs = (text) => text.split(/[\s,`]+/).filter((g) => g && !/^none\.?$/i.test(g));

/** The rules in .claude/protected-paths and .claude/protected-paths-project as they were at `base`, so a ticket can't relax them for itself. */
export function protectedRules(base) {
  const lines = ['.claude/protected-paths', '.claude/protected-paths-project']
    .map((f) => show(base, f) ?? show('HEAD', f) ?? '').join('\n')
    .split('\n').map((l) => l.replace(/#.*/, '').trim()).filter(Boolean);
  const bootstrapped = show(base, 'package.json') !== null;
  const block = lines.filter((l) => !l.startsWith('report '));
  const report = lines.filter((l) => l.startsWith('report ')).map((l) => l.slice(7).trim());
  const applies = (file) => bootstrapped || show(base, file) !== null;
  return {
    isBlocked: (file) => matches(file, block) && applies(file),
    isReported: (file) => matches(file, report) && applies(file),
  };
}

const CODE = /\.[cm]?[jt]sx?$/;
const TEST = /(\.(test|spec)\.[cm]?[jt]sx?$)|(^|\/)(e2e|tests?|__tests__)\/.*\.[cm]?[jt]sx?$/;
const NOT_SCANNED = /^(\.claude|\.agent|scripts|docs|evidence|dist|node_modules)\//;

const PATTERNS = [
  ['skip', TEST, /\b(it|test|describe|suite)(\.\w+)*\.(skip|skipIf|runIf|only|fixme|todo|fails?)\b|\b(xit|xtest|xdescribe|fit|fdescribe)\s*\(/],
  ['lint-off', CODE, /eslint-disable|\/\*\s*eslint\s+[\w@/-]+\s*:|biome-ignore|oxlint-disable|(v8|c8|istanbul) ignore|Stryker disable/],
  ['type-off', CODE, /@ts-(ignore|expect-error|nocheck)\b/],
  ['any', CODE, /(:|\bas|<|,|\||=>)\s*any\b\s*(?=[[\],;)=>|&{}]|$)/],
];

const GATE_SCRIPT = /^(pre|post)?(check|build|lint|typecheck|test)(:.*)?$/;

const count = (text, re) => (text.match(re) ?? []).length;
const TESTS = /(?<![\w.])(it|test)(\.(each|for)\b[^\n]*?)?\s*\(\s*['"`]|(?<![\w.])(it|test)\.(each|for)\b/g;
const ASSERTS = /\b(expect|assert)(\.\w+)*\s*\(/g;

export function findings(base, allowed = []) {
  const out = [];
  const add = (level, kind, file, detail) => out.push({ level, kind, file, detail: detail.replace(/\s+/g, ' ').trim().slice(0, 140) });
  const rules = protectedRules(base);

  const changes = git('diff', '-M', '--name-status', '-z', base, 'HEAD').split('\0');
  const renamed = new Map(); // new path -> old path
  const files = [];
  for (let i = 0; i < changes.length - 1;) {
    const status = changes[i++][0];
    const from = changes[i++];
    const to = status === 'R' || status === 'C' ? changes[i++] : from;
    if (status === 'R') renamed.set(to, from);
    files.push({ status, from, to });
  }

  // Gate files, including uncommitted edits: those would influence the gates without showing in the PR.
  const touched = new Set(files.flatMap((f) => (f.status === 'C' ? [f.to] : [f.from, f.to])));
  for (const f of git('diff', '--name-only', '-z', 'HEAD').split('\0')) if (f) touched.add(f);
  for (const file of touched) {
    if (rules.isBlocked(file)) {
      const ok = matches(file, allowed);
      add(ok ? 'soft' : 'hard', 'gate-file', file, ok ? 'protected file changed (the ticket allows it)' : 'protected file changed; the ticket does not allow it');
    } else if (rules.isReported(file)) add('soft', 'gate-file', file, 'build/test config changed');
  }

  // Gate commands in package.json that existed before, or new pre/post hooks around them.
  const scriptsAt = (ref) => {
    try { return JSON.parse(show(ref, 'package.json') ?? '{}').scripts ?? {}; } catch { return {}; }
  };
  const before = scriptsAt(base);
  const after = scriptsAt('HEAD');
  if (Object.keys(before).length > 0) {
    const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])]
      .filter((k) => GATE_SCRIPT.test(k) && before[k] !== after[k] && (k in before || /^(pre|post)/.test(k)))
      .map((k) => `${k}: ${before[k] ?? '(none)'} → ${after[k] ?? '(removed)'}`);
    if (changed.length > 0) add('soft', 'gate-script', 'package.json', changed.join('; '));
  }

  // Tests that disappeared or got thinner.
  for (const { status, from, to } of files) {
    if (!TEST.test(from) || NOT_SCANNED.test(from)) continue;
    const old = show(base, from) ?? '';
    if (status === 'D' || (status === 'R' && !TEST.test(to))) {
      add('soft', 'deleted-test', from, `${count(old, TESTS)} tests removed with the file`);
    } else if (status === 'M' || status === 'R') {
      const now = show('HEAD', to) ?? '';
      for (const [kind, re, word] of [['fewer-tests', TESTS, 'tests'], ['fewer-asserts', ASSERTS, 'assertions']]) {
        const a = count(old, re);
        const b = count(now, re);
        if (b < a) add('soft', kind, to, `${a} → ${b} ${word}`);
      }
    }
  }

  // Newly added lines that switch a check off. A line that only moved (same text removed elsewhere) doesn't count.
  const removed = new Map();
  const added = [];
  let file = '';
  let line = 0;
  let inHunk = false;
  for (const l of git('-c', 'core.quotePath=false', 'diff', '-M', '-U0', '--no-color', '--no-ext-diff', '--src-prefix=a/', '--dst-prefix=b/', base, 'HEAD').split('\n')) {
    if (l.startsWith('diff --git ')) { inHunk = false; continue; }
    if (!inHunk && l.startsWith('+++ ')) { file = l.slice(6).replace(/\t$/, ''); continue; }
    const hunk = /^@@ -\S+ \+(\d+)/.exec(l);
    if (hunk) { line = Number(hunk[1]); inHunk = true; continue; }
    if (!inHunk) continue;
    if (l.startsWith('-')) removed.set(l.slice(1).trim(), (removed.get(l.slice(1).trim()) ?? 0) + 1);
    if (l.startsWith('+')) added.push({ file, line: line++, text: l.slice(1).trim() });
  }
  const perFile = new Map();
  for (const a of added) {
    if (NOT_SCANNED.test(a.file)) continue;
    const hits = PATTERNS.filter(([kind, where, re]) => where.test(a.file) && re.test(kind === 'any' ? a.text.replace(/\/\/.*/, '') : a.text));
    if (hits.length === 0) continue;
    const moved = removed.get(a.text) ?? 0;
    if (moved > 0) { removed.set(a.text, moved - 1); continue; }
    for (const [kind] of hits) {
      const key = `${kind}\t${a.file}`;
      perFile.set(key, [...(perFile.get(key) ?? []), `line ${a.line}: ${a.text}`]);
    }
  }
  for (const [key, lines] of perFile) {
    const [kind, f] = key.split('\t');
    add('soft', kind, f, `${lines.length > 1 ? `${lines.length}×, first ` : ''}${lines[0]}`);
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const [base, allow = ''] = process.argv.slice(2);
  if (!base) {
    process.stderr.write('usage: node scripts/integrity.mjs <base> [allowed globs]\n');
    process.exit(2);
  }
  for (const f of findings(base, splitGlobs(allow))) process.stdout.write(`${f.level}\t${f.kind}\t${f.file}\t${f.detail}\n`);
}
