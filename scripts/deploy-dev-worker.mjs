import { readFile, unlink, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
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

let child;
let interrupted = false;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    interrupted = true;
    child?.kill(signal);
  });
}
try {
  const template = await readFile(join(root, 'wrangler.toml'), 'utf8');
  if (template.split(placeholder).length !== 2) throw new Error('Expected exactly one VPC service ID placeholder.');
  await writeFile(generatedPath, template.replace(placeholder, id), { mode: 0o600, flag: 'wx' });
  if (checkOnly) {
    console.log('DEV Worker configuration generated successfully.');
  } else {
    // Never expose the protected ID in command arguments or the child environment.
    const childEnv = { ...process.env };
    delete childEnv.DEV_GATEWAY_SERVICE_ID;
    const result = await new Promise((resolve, reject) => {
      child = spawn('npx', ['--yes', 'wrangler@4.169.0', 'deploy', '--config', generatedName], {
        cwd: root, env: childEnv, stdio: ['ignore', 'pipe', 'pipe'],
      });
      const chunks = [];
      child.stdout.on('data', (chunk) => chunks.push(chunk));
      child.stderr.on('data', (chunk) => chunks.push(chunk));
      child.on('error', reject);
      child.on('close', (code, signal) => resolve({ code, signal, output: Buffer.concat(chunks).toString() }));
    });
    process.stdout.write(result.output.replaceAll(id, '[redacted]').replaceAll(id.toLowerCase(), '[redacted]').replaceAll(id.toUpperCase(), '[redacted]'));
    if (result.code !== 0 || result.signal || interrupted) process.exitCode = 1;
  }
} catch {
  console.error('DEV Worker configuration or deployment failed.');
  process.exitCode = 1;
} finally {
  await unlink(generatedPath).catch(() => {});
}
