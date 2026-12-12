// PreToolUse hook: while /implement works on a ticket (.agent/current exists), the agent can't edit the files that
// decide whether the ticket passes (.claude/protected-paths), nor the records only scripts may write.
// Catches Edit/Write and the usual shell writes (>, tee, sed -i, rm, mv, cp). It is a guard rail, not a sandbox:
// whatever gets past it still shows up in `tracker.sh proof`, which compares the branch with its base.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';

const root = realpathSync(process.env.CLAUDE_PROJECT_DIR ?? process.cwd());
process.chdir(root);
if (!existsSync('.agent/current')) process.exit(0);

const { matches, protectedRules, splitGlobs } = await import(path.join(root, 'scripts/integrity.mjs'));
const input = JSON.parse(readFileSync(0, 'utf8'));
const ticket = readFileSync('.agent/current', 'utf8').trim();
const tool = input.tool_input ?? {};

const relative = (p) => {
  const clean = p.replace(/^\$\{?CLAUDE_PROJECT_DIR\}?/, root);
  return path.relative(root, path.resolve(input.cwd ?? root, clean));
};

/** Paths a shell command writes to. Heredoc bodies are text, not commands. */
function shellTargets(command) {
  // Quoted text becomes a placeholder first, so a ">" or ";" in a commit message isn't read as shell syntax.
  const quoted = [];
  const code = command
    .replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g, '$3')
    .replace(/"((?:\\.|[^"\\])*)"|'([^']*)'/g, (_, double, single) => `\uE001${quoted.push(double ?? single) - 1}\uE002`);
  const unquote = (t) => t.replace(/\uE001(\d+)\uE002/g, (_, i) => quoted[Number(i)]);
  const targets = [];
  for (const m of code.matchAll(/>{1,2}\|?\s*([^\s;|&<>()]+)/g)) targets.push(unquote(m[1]));
  for (const part of code.split(/[;\n]|&&|\|\|?/)) {
    const words = (part.match(/\S+/g) ?? []).map(unquote);
    while (words.length > 0 && (/^\w+=/.test(words[0]) || /^(sudo|command|then|do|else|\(|\{)$/.test(words[0]))) words.shift();
    const name = path.basename(words[0] ?? '');
    const args = words.slice(1);
    const files = args.filter((w) => !w.startsWith('-'));
    if (/^(tee|rm|mv|truncate|unlink)$/.test(name)) targets.push(...files);
    else if (/^(cp|ln|install)$/.test(name)) targets.push(...files.slice(-1));
    else if (/^(sed|perl)$/.test(name) && args.some((w) => /^-\w*i|^--in-place/.test(w))) targets.push(...files);
  }
  return targets;
}

const deny = (message) => {
  process.stderr.write(`${message}\n`);
  process.exit(2);
};

const command = input.tool_name === 'Bash' ? (tool.command ?? '') : '';
if (new RegExp(`tracker\\.sh["']?\\s+edit\\s+["']?#?0*${ticket}\\b`).test(command)) {
  deny(`Blocked: ticket #${ticket} can't be rewritten while you implement it. Note the problem in the PR or ask the user.`);
}
const targets = (command ? shellTargets(command) : [tool.file_path ?? tool.notebook_path ?? '']).filter(Boolean).map(relative);

const record = targets.find((t) => matches(t, ['.agent/gates.txt', '.agent/*/mutations.md', '.agent/*/proof.md']));
if (record) {
  deny(`Blocked: ${record} is a record written by scripts only (gates.sh, mutate.sh, tracker.sh proof). Run the script instead.`);
}

const outside = (t) => t.startsWith('..') || path.isAbsolute(t);
const run = (cmd, ...args) => {
  try { return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; }
};
if (targets.some((t) => !outside(t))) {
  const base = run('bash', 'scripts/tracker.sh', 'integrity-base', ticket) || 'HEAD';
  const rules = protectedRules(base);
  const hits = targets.filter((t) => !outside(t) && rules.isBlocked(t));
  if (hits.length > 0) {
    const allowed = splitGlobs(run('bash', 'scripts/tracker.sh', 'gate-allow', ticket));
    const bad = hits.filter((t) => !matches(t, allowed));
    if (bad.length > 0) {
      deny(`Blocked: ${bad.join(', ')} is part of the gates (.claude/protected-paths) and ticket #${ticket} doesn't allow changing it.
Make the code pass the gate instead. If the gate itself really is wrong or has to change: leave it, finish what you can,
and say so in the PR with needs-human (or as a follow-up ticket with "**May change gates:** <file>"). Don't work around this.`);
    }
  }
}
