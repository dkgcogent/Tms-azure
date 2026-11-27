// Post-build guard: the shell must never load a module chunk eagerly.
// Fails the build if index.html preloads, or the entry/app/vendor chunks statically import, any mod-* chunk.
// (Rollup can silently hoist shared code into a module chunk; this happened twice while building phases 1-2.)
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve(import.meta.dirname, '../dist');
const assets = path.join(dist, 'assets');
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const problems = [];

for (const m of html.matchAll(/(?:src|href)="\/assets\/(mod-[^"]+)"/g)) problems.push(`index.html preloads ${m[1]}`);

const eager = fs.readdirSync(assets).filter((f) => /^(index|app|vendor)-.*\.js$/.test(f));
for (const file of eager) {
  const code = fs.readFileSync(path.join(assets, file), 'utf8');
  for (const m of code.matchAll(/(?:from|import)\s*"\.\/(mod-[^"]+\.js)"/g)) problems.push(`${file} statically imports ${m[1]}`);
}

if (problems.length) {
  console.error('\n✗ Module chunks are loaded eagerly by the shell:\n  ' + problems.join('\n  '));
  console.error('  Fix vite.config.ts manualChunks (APP_CHUNK / SHELL_VENDOR) so shared code is not hoisted into a module chunk.\n');
  process.exit(1);
}
console.log(`✓ chunk guard: shell loads only ${eager.join(', ')}; module chunks stay lazy`);
