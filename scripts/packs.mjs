// Checks and publishes the packs that a change touches. The workflows in .github/workflows run it; it runs on a laptop too.
//   node scripts/packs.mjs check <base>     each changed pack: its name, a new version for new code, its verified.json entry, then
//                                           `steerio check-pack` (the pack rules, its example through the full checker, each block's cost)
//   node scripts/packs.mjs publish <base>   on main after a merge, only if an admin merged or approved the pull request: stages each
//                                           new version on npm, where an admin approves it with 2FA before it goes live
// STEERIO_STUDIO overrides the studio command (default: npx --yes @steeriohq/studio@latest), e.g. to check against a local checkout.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';

const [mode, base] = process.argv.slice(2);
if (!['check', 'publish'].includes(mode) || !base) { console.error('usage: node scripts/packs.mjs check|publish <base ref>'); process.exit(2); }
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const at = (ref, file) => { try { return execFileSync('git', ['show', `${ref}:${file}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
const sha = text => crypto.createHash('sha256').update(text).digest('hex');
const studio = (process.env.STEERIO_STUDIO || 'npx --yes @steeriohq/studio@latest').split(' ');
const errors = [], fail = m => errors.push(m);

// A pull request compares with where it branched off main; a push to main compares with main before the push.
const range = mode === 'check' ? `${base}...HEAD` : `${base}..HEAD`;
const files = git('diff', '--name-only', range).split('\n').filter(Boolean);
const packs = [...new Set(files.filter(f => f.startsWith('packs/')).map(f => f.split('/')[1]))].filter(p => fs.existsSync(path.join('packs', p, 'package.json')));
const verified = JSON.parse(fs.readFileSync('verified.json', 'utf8'));

// An entry, once on main, never changes: the studio trusts a version by its code hash.
for (const old of JSON.parse(at(base, 'verified.json') ?? '[]')) {
  const now = verified.find(v => v.name === old.name && v.version === old.version);
  if (now && now.sha256 !== old.sha256) fail(`verified.json: the entry for ${old.name}@${old.version} changed its sha256. Publish a new version instead.`);
}

const ready = [];
for (const p of packs) {
  const dir = path.join('packs', p), json = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const entry = path.join(dir, json.steerio?.entry ?? 'index.js'), code = fs.existsSync(entry) ? fs.readFileSync(entry) : '';
  const id = { name: json.name, version: json.version, sha256: sha(code) };
  if (!/^block-[a-z0-9-]+$/.test(p) || json.name !== `@steeriohq/${p}`) fail(`packs/${p}: the folder must be named block-<name> and the package @steeriohq/block-<name> (here "@steeriohq/${p}"), not "${json.name}".`);
  const before = JSON.parse(at(base, `${dir}/package.json`) ?? 'null');
  const oldCode = before && at(base, `${dir}/${before.steerio?.entry ?? 'index.js'}`);
  if (before && before.name === json.name && oldCode !== null && sha(oldCode) !== id.sha256 && before.version === json.version)
    fail(`packs/${p}: the code changed but the version is still ${json.version}. Every change to the code is a new version: raise "version" in package.json.`);
  if (!verified.some(v => v.name === id.name && v.version === id.version && v.sha256 === id.sha256))
    fail(`verified.json has no entry for this code. Add it in this pull request:\n  ${JSON.stringify({ ...id, description: json.description ?? '' })}`);
  const r = spawnSync(studio[0], [...studio.slice(1), 'check-pack', dir], { stdio: 'inherit' });
  if (r.status !== 0) fail(`packs/${p}: steerio check-pack failed (its findings are above).`);
  ready.push({ dir, ...id });
}

if (mode === 'publish' && !errors.length && ready.length) {
  const admins = JSON.parse(fs.readFileSync('admins.json', 'utf8')).map(a => a.toLowerCase());
  const gh = async u => { const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/${u}`, { headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json' } }); if (!r.ok) throw new Error(`GitHub API ${u}: ${r.status}`); return r.json(); };
  const prs = (await gh(`commits/${process.env.GITHUB_SHA}/pulls`)).filter(x => x.merged_at);
  let ok = false;
  for (const { number } of prs) {
    const pr = await gh(`pulls/${number}`), reviews = await gh(`pulls/${number}/reviews?per_page=100`);
    if (admins.includes(pr.merged_by?.login?.toLowerCase()) || reviews.some(v => v.state === 'APPROVED' && admins.includes(v.user?.login?.toLowerCase()))) ok = true;
  }
  if (!ok) fail(`Nothing staged: ${process.env.GITHUB_SHA} didn't come from a pull request that an admin (admins.json) merged or approved.`);
  else for (const p of ready) {
    const npm = (...a) => spawnSync('npm', a, { cwd: p.dir, encoding: 'utf8' });
    if (npm('view', `${p.name}@${p.version}`, 'version').stdout.trim() === p.version) { console.log(`${p.name}@${p.version} is already on npm.`); continue; }
    if (npm('view', p.name, 'name').status !== 0) { fail(`${p.name} isn't on npm yet. An admin publishes its first version by hand (npm doesn't let a workflow publish a new package), then trusts this workflow for staging only:\n  cd ${p.dir} && npm publish --access public\n  npm trust github ${p.name} --repo ${process.env.GITHUB_REPOSITORY} --file publish.yml --env npm --allow-stage-publish`); continue; }
    // npm refuses a provenance publish whose package.json repository doesn't name the repo the workflow ran in
    npm('pkg', 'set', 'repository.type=git', `repository.url=git+https://github.com/${process.env.GITHUB_REPOSITORY}.git`, `repository.directory=${p.dir}`);
    const r = npm('stage', 'publish', '--access', 'public', '--provenance');
    process.stdout.write(r.stdout + r.stderr);
    if (r.status !== 0) fail(`${p.name}@${p.version}: npm stage publish failed (above).`);
    else console.log(`Staged ${p.name}@${p.version}. An admin approves it with 2FA: npm stage list ${p.name}, then npm stage approve <stage-id> (or on npmjs.com).`);
  }
}

for (const e of errors) console.error(`✗ ${e}`);
console.log(errors.length ? `\nFAIL: ${errors.length} problem(s).` : `\nOK: ${packs.length ? packs.join(', ') : 'no packs changed'}.`);
process.exit(errors.length ? 1 : 0);
