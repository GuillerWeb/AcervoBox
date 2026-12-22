// `npm start`: sobe a /api e o Angular juntos e encerra os dois juntos.
import { spawn } from 'node:child_process';

const run = (...args) => spawn(process.execPath, args, { stdio: 'inherit' });

const children = [
  run(
    '--watch',
    '--watch-preserve-output',
    '--env-file-if-exists=.env.local',
    '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON',
    '--import=./scripts/ts-imports.mjs',
    'scripts/api-dev.mjs',
  ),
  run('node_modules/@angular/cli/bin/ng.js', 'serve', ...process.argv.slice(2)),
];

const stop = () => children.forEach((child) => child.kill());
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, stop);
for (const child of children) {
  child.on('exit', (code) => {
    process.exitCode ||= code ?? 0;
    stop();
  });
}
