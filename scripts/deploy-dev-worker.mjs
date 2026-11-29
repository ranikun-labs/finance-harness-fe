import { mkdtemp, open, readFile, rm, unlink } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const id = process.env.DEV_GATEWAY_SERVICE_ID ?? '';
const placeholder = '<DEV_GATEWAY_SERVICE_ID>';
const generatedName = `.wrangler.dev.generated-${process.pid}.toml`;
const generatedPath = join(root, generatedName);
const checkOnly = process.argv.length === 3 && process.argv[2] === '--check';
if ((!checkOnly && process.argv.length !== 2) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
  console.error('Expected a valid DEV_GATEWAY_SERVICE_ID and no arguments (or --check).');
  process.exit(1);
}
if (!checkOnly && (process.env.WORKERS_CI !== '1' || process.env.WORKERS_CI_BRANCH !== 'dev')) {
  console.error('Deployment requires a Cloudflare Workers Build for the dev branch.');
  process.exit(1);
}

let child;
let interrupted = false;
let ownsConfig = false;
let logDir;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    interrupted = true;
    if (child?.pid && process.platform !== 'win32') {
      try { process.kill(-child.pid, signal); } catch (error) {
        if (error.code !== 'ESRCH') process.exitCode = 1;
      }
    } else {
      child?.kill(signal);
    }
  });
}
try {
  const template = await readFile(join(root, 'wrangler.toml'), 'utf8');
  if (template.split(placeholder).length !== 2) throw new Error('Invalid template.');
  const file = await open(generatedPath, 'wx', 0o600);
  ownsConfig = true;
  try {
    await file.writeFile(template.replace(placeholder, id));
  } finally {
    await file.close();
  }
  if (interrupted) throw new Error('Interrupted.');
  if (checkOnly) {
    console.log('DEV Worker configuration generated successfully.');
  } else {
    logDir = await mkdtemp(join(tmpdir(), 'finance-wrangler-'));
    if (interrupted) throw new Error('Interrupted.');
    const childEnv = { ...process.env, WRANGLER_LOG_PATH: logDir, WRANGLER_LOG_SANITIZE: 'true', WRANGLER_WRITE_LOGS: 'false', WRANGLER_SEND_ERROR_REPORTS: 'false' };
    delete childEnv.DEV_GATEWAY_SERVICE_ID;
    delete childEnv.WRANGLER_OUTPUT_FILE_PATH;
    delete childEnv.WRANGLER_OUTPUT_FILE_DIRECTORY;
    const result = await new Promise((resolve, reject) => {
      child = spawn('npx', ['--yes', 'wrangler@4.169.0', 'deploy', '--config', generatedName], {
        cwd: root, env: childEnv, stdio: ['ignore', 'pipe', 'pipe'],
        // On POSIX npx and its descendants share a separate group for signal forwarding.
        detached: process.platform !== 'win32',
      });
      const chunks = [];
      child.stdout.on('data', (chunk) => chunks.push(chunk));
      child.stderr.on('data', (chunk) => chunks.push(chunk));
      child.on('error', reject);
      child.on('close', (code, signal) => resolve({ code, signal, output: Buffer.concat(chunks).toString() }));
    });
    process.stdout.write(result.output.replace(new RegExp(id, 'gi'), '[redacted]'));
    if (result.code !== 0 || result.signal || interrupted) process.exitCode = 1;
  }
} catch {
  console.error('DEV Worker configuration or deployment failed.');
  process.exitCode = 1;
} finally {
  if (ownsConfig) {
    try { await unlink(generatedPath); } catch { console.error('Failed to remove generated DEV Worker configuration.'); process.exitCode = 1; }
  }
  if (logDir) {
    try { await rm(logDir, { recursive: true }); } catch { console.error('Failed to remove private Wrangler logs.'); process.exitCode = 1; }
  }
}
