#!/usr/bin/env node
/**
 * Wait for CI checks on a GitHub Pull Request and squash-merge automatically
 * once all checks pass.
 *
 * Usage:
 *   # Watch & merge an existing PR in the current repository
 *   node scripts/pr-auto-merge.mjs --pr 60
 *
 *   # Watch & merge a PR in another repository
 *   node scripts/pr-auto-merge.mjs --repo aegisfleet/tool-survey-report --pr 2720
 *
 *   # Create PR from current branch, wait for CI, and squash-merge automatically
 *   node scripts/pr-auto-merge.mjs --create --title "feat(...): ..." --body "..."
 */

import {spawnSync} from 'node:child_process';

function parseArgs(argv) {
  const args = {
    repo: '',
    pr: '',
    create: false,
    title: '',
    body: '',
    base: 'main',
    head: '',
    mergeMethod: 'squash',
    keepBranch: false,
    waitRegisterSec: 15,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) {
        throw new Error(`Missing value for ${a}`);
      }
      return argv[++i];
    };
    switch (a) {
      case '--repo':
        args.repo = next();
        break;
      case '--pr':
        args.pr = next();
        break;
      case '--create':
        args.create = true;
        break;
      case '--title':
        args.title = next();
        break;
      case '--body':
        args.body = next();
        break;
      case '--base':
        args.base = next();
        break;
      case '--head':
        args.head = next();
        break;
      case '--merge-method':
        args.mergeMethod = next();
        break;
      case '--keep-branch':
        args.keepBranch = true;
        break;
      case '--wait-register-sec':
        args.waitRegisterSec = Number(next());
        break;
      case '--help':
      case '-h':
        args.help = true;
        break;
      default:
        throw new Error(`Unknown argument: ${a}`);
    }
  }
  return args;
}

function runGh(ghArgs, {allowFail = false, inheritStdio = false} = {}) {
  const res = spawnSync('gh', ghArgs, {
    encoding: 'utf8',
    stdio: inheritStdio ? 'inherit' : ['ignore', 'pipe', 'pipe'],
  });
  if (res.status !== 0 && !allowFail) {
    throw new Error(
      `gh ${ghArgs.join(' ')} failed (exit ${res.status}): ${(res.stderr || res.stdout || '').trim()}`,
    );
  }
  return res;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getPrState(prRef, repoFlags) {
  const res = runGh([
    'pr',
    'view',
    prRef,
    ...repoFlags,
    '--json',
    'state,url,number,statusCheckRollup',
  ]);
  return JSON.parse(res.stdout);
}

async function waitAndMerge({prRef, repoFlags, mergeMethod, keepBranch, waitRegisterSec}) {
  // Give GitHub Actions a moment to register check runs on newly created PRs
  const deadline = Date.now() + waitRegisterSec * 1000;
  let meta = getPrState(prRef, repoFlags);
  while (
    meta.state === 'OPEN' &&
    (!meta.statusCheckRollup || meta.statusCheckRollup.length === 0) &&
    Date.now() < deadline
  ) {
    await sleep(3000);
    meta = getPrState(prRef, repoFlags);
  }

  if (meta.state === 'MERGED') {
    console.log(`[pr-auto-merge] PR #${meta.number} is already merged: ${meta.url}`);
    return meta;
  }
  if (meta.state !== 'OPEN') {
    throw new Error(`PR #${meta.number} is ${meta.state}, cannot merge.`);
  }

  if (meta.statusCheckRollup && meta.statusCheckRollup.length > 0) {
    console.log(`[pr-auto-merge] Watching CI checks for PR #${meta.number} (${meta.url})...`);
    const watchRes = runGh(['pr', 'checks', prRef, ...repoFlags, '--watch', '--interval', '10'], {
      allowFail: true,
      inheritStdio: true,
    });
    // Re-check state in case a repo workflow already auto-merged it
    meta = getPrState(prRef, repoFlags);
    if (meta.state === 'MERGED') {
      console.log(
        `[pr-auto-merge] PR #${meta.number} was automatically merged by repository workflow: ${meta.url}`,
      );
      return meta;
    }
    if (watchRes.status !== 0) {
      throw new Error(
        `CI checks did not pass for PR #${meta.number} (${meta.url}). Aborting merge.`,
      );
    }
  } else {
    console.log(
      `[pr-auto-merge] No CI checks registered for PR #${meta.number}; proceeding to merge.`,
    );
  }

  const mergeFlag =
    mergeMethod === 'merge' ? '--merge' : mergeMethod === 'rebase' ? '--rebase' : '--squash';
  const mergeArgs = ['pr', 'merge', prRef, ...repoFlags, mergeFlag];
  if (!keepBranch) {
    mergeArgs.push('--delete-branch');
  }

  console.log(`[pr-auto-merge] Merging PR #${meta.number} (${mergeFlag})...`);
  const mergeRes = runGh(mergeArgs, {allowFail: true});
  if (mergeRes.status !== 0) {
    const after = getPrState(prRef, repoFlags);
    if (after.state === 'MERGED') {
      console.log(`[pr-auto-merge] PR #${after.number} is already merged: ${after.url}`);
      return after;
    }
    throw new Error(
      `Failed to merge PR #${meta.number}: ${(mergeRes.stderr || mergeRes.stdout || '').trim()}`,
    );
  }
  console.log(`[pr-auto-merge] Merged PR #${meta.number} successfully: ${meta.url}`);
  return meta;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(`Usage:
  node scripts/pr-auto-merge.mjs --pr <number|url> [--repo <owner/repo>] [--merge-method squash|merge|rebase] [--keep-branch]
  node scripts/pr-auto-merge.mjs --create --title <str> [--body <str>] [--base main] [--head <branch>] [--repo <owner/repo>]`);
    return;
  }

  const repoFlags = args.repo ? ['--repo', args.repo] : [];
  let prRef = args.pr;

  if (args.create) {
    if (!args.title) {
      throw new Error('--create requires --title.');
    }
    const createArgs = [
      'pr',
      'create',
      ...repoFlags,
      '--base',
      args.base,
      '--title',
      args.title,
      '--body',
      args.body || '',
    ];
    if (args.head) {
      createArgs.push('--head', args.head);
    }
    const created = runGh(createArgs);
    prRef = created.stdout.trim().split('\n').pop().trim();
    console.log(`[pr-auto-merge] Created PR: ${prRef}`);
  }

  if (!prRef) {
    throw new Error('Specify --pr <number|url> or --create.');
  }

  await waitAndMerge({
    prRef,
    repoFlags,
    mergeMethod: args.mergeMethod,
    keepBranch: args.keepBranch,
    waitRegisterSec: args.waitRegisterSec,
  });
}

main().catch((err) => {
  console.error(`[pr-auto-merge ERROR] ${err.message}`);
  process.exit(1);
});
