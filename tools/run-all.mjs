/* ==========================================================================
   run-all.mjs — one command for the whole suite.

   The suites share a port and several of them only mean anything against a
   particular server state (a hosted coach present, absent, or configured but
   refusing), so the runner owns the server: it starts one per state, runs the
   suites that belong to it, and shuts it down again. Running them by hand
   against whichever server happened to be up is how a green run stops meaning
   anything.

   The suites that share a state run side by side, each worker with a server
   and a port of its own (JOBS=1 for one at a time). One that fails beside
   others is run once more alone, and the output says so.

   Run: node tools/run-all.mjs
   ========================================================================== */
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const PORT = Number(process.env.PORT || 8777);
const JOBS = Math.max(1, Number(process.env.JOBS || Math.min(4, os.cpus().length - 1)));

/* Each group is [server mode, suites…]. '' means no hosted coach at all. */
const GROUPS = [
  ['1', ['e2e', 'e2e2', 'e2e3', 'e2e4', 'e2e5', 'e2e6', 'e2e8', 'e2e9', 'e2e11', 'e2e12', 'e2e13', 'e2e14', 'e2e15', 'e2e16', 'e2e17', 'e2e18', 'e2e19', 'e2e20', 'e2e21', 'e2e22', 'e2e23', 'e2e24', 'e2e25', 'e2e26', 'e2e27']],
  ['1', ['e2e7', 'e2e10']],
  ['', ['e2e7']],
  ['fail', ['e2e10']]
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* A server left running from an earlier session answers on this port in
   whatever mode it was started with, and every suite then silently tests the
   wrong thing — which reads as a string of real failures. Refuse to start. */
async function portIsFree(port) {
  try {
    await fetch(`http://localhost:${port}/index.html`, { signal: AbortSignal.timeout(1500) });
    return false;
  } catch {
    return true;
  }
}

async function withServer(mode, port, fn) {
  const srv = spawn('node', [path.join(ROOT, 'tools/serve.mjs'), String(port)], {
    cwd: ROOT,
    env: { ...process.env, COACH: mode },
    stdio: 'ignore'
  });
  /* Wait for it to actually answer — a fixed sleep turns a slow start into a
     mysterious first-suite failure. */
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://localhost:${port}/index.html`);
      if (res.ok) break;
    } catch { /* not up yet */ }
    await sleep(150);
  }
  try {
    return await fn();
  } finally {
    srv.kill('SIGTERM');
    await sleep(300);
  }
}

/**
 * Run a suite and return everything it printed. Collecting the streams as they
 * arrive, rather than with execFileSync, is what makes a suite that dies
 * halfway still hand back the line that says why.
 */
function run(cmd, args, mode, port = PORT) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd: ROOT, env: { ...process.env, COACH: mode, PORT: String(port) } });
    let out = '';
    const kill = setTimeout(() => child.kill('SIGKILL'), 240000);
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('error', (e) => { out += `FATAL could not start: ${e.message}`; });
    /* 'exit', not 'close': Playwright leaves a browser process holding the
       inherited stdio pipes for a moment after the suite itself is gone, and
       waiting for those to close hangs until the timeout fires — which looks
       exactly like a suite that failed. */
    child.on('exit', (code) => {
      clearTimeout(kill);
      setTimeout(() => resolve({ out, code }), 80);
    });
  });
}

const label = (suite, mode) => `${suite}${mode === '1' ? '' : mode === '' ? ' (no coach)' : ` (coach ${mode})`}`;

for (let i = 0; i < JOBS; i++) if (!(await portIsFree(PORT + i))) {
  console.error(`Something is already serving on port ${PORT + i}. Stop it first — otherwise these suites test whatever it is serving, not what they mean to.`);
  process.exit(2);
}

let failed = 0;

/* The functions' own unit checks (the coach; push reminders) need no
   browser and no server. */
for (const unit of ['fn-test', 'test-push']) {
  const { out, code } = await run('node', [path.join(ROOT, `tools/${unit}.mjs`)], '');
  const ok = code === 0;
  if (!ok) failed++;
  console.log(`${unit.padEnd(22)} ${ok ? 'PASS' : 'FAIL'}`);
  if (!ok) console.log(`  ${(out.split('\n').find((l) => /^(FAIL:|FATAL)/.test(l)) || out.slice(-200)).slice(0, 220)}`);
}

/* The older suites report by exit code and never print the word PASS, so the
   exit code — not the output — is the verdict. */
const runSuite = (suite, mode, port) => run('node', [path.join(ROOT, `tools/${suite}.mjs`)], mode, port);

for (const [mode, suites] of GROUPS) {
  const queue = [...suites];
  const again = [];
  await Promise.all(Array.from({ length: Math.min(JOBS, suites.length) }, (_, i) => withServer(mode, PORT + i, async () => {
    while (queue.length) {
      const suite = queue.shift();
      const { code } = await runSuite(suite, mode, PORT + i);
      if (code === 0) console.log(`${label(suite, mode).padEnd(22)} PASS`);
      else again.push(suite);
    }
  })));
  if (!again.length) continue;
  await withServer(mode, PORT, async () => {
    for (const suite of again) {
      const { out, code } = await runSuite(suite, mode, PORT);
      if (code === 0) { console.log(`${label(suite, mode).padEnd(22)} PASS (alone; failed beside others)`); continue; }
      failed++;
      console.log(`${label(suite, mode).padEnd(22)} FAIL`);
      const why = out.split('\n').filter((l) => /^(FAIL:|FATAL)/.test(l)).slice(0, 1);
      console.log(`  ${why[0] ? why[0].slice(0, 300) : `no diagnosis; ${out.length} bytes of output: ${out.slice(-300).trim()}`}`);
    }
  });
}

console.log(failed ? `\n${failed} run(s) failed` : '\nall suites pass');
process.exit(failed ? 1 : 0);
