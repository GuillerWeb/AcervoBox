import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const read = (file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
const vercel = JSON.parse(read('vercel.json'));
const csp = vercel.headers
  .flatMap((rule) => rule.headers)
  .find((header) => header.key === 'Content-Security-Policy').value;
const directive = (name) =>
  csp
    .split(';')
    .map((part) => part.trim().split(/\s+/))
    .find(([key]) => key === name)
    ?.slice(1) ?? [];

test('o CSP libera cada script embutido no index.html pelo hash', () => {
  // O Git guarda o arquivo com LF e a Vercel publica a partir dele; no Windows,
  // com core.autocrlf, a cópia local vem com CRLF e mudaria o hash.
  const html = read('src/index.html').replace(/\r\n/g, '\n');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0);
  for (const [, body] of scripts) {
    const hash = `'sha256-${createHash('sha256').update(body).digest('base64')}'`;
    assert.ok(
      directive('script-src').includes(hash),
      `Script do index.html mudou: troque o hash no vercel.json por ${hash}`,
    );
  }
  assert.ok(!directive('script-src').includes("'unsafe-inline'"));
});

test('o CSP aponta para o mesmo Supabase do environment.ts', () => {
  const url = read('src/environments/environment.ts').match(/supabaseUrl: '([^']+)'/)[1];
  assert.ok(directive('connect-src').includes(url));
});

test('o CSS crítico não é embutido, pois o script que o ativa seria barrado pelo CSP', () => {
  const angular = JSON.parse(read('angular.json'));
  const production = angular.projects.acervobox.architect.build.configurations.production;
  assert.equal(production.optimization.styles.inlineCritical, false);
});
