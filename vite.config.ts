import { defineConfig, Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Stamps sw.js with the exact list of built files, so the installed app works offline after one visit. */
const precache = (): Plugin => ({
  name: 'precache', apply: 'build',
  closeBundle() {
    const walk = (d: string): string[] => readdirSync(d).flatMap(f => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
    const files = walk('dist').filter(f => !/sw\.js$|og\.jpg$|_headers$/.test(f)).sort(), h = createHash('sha1');
    files.forEach(f => h.update(f).update(readFileSync(f)));
    const urls = files.map(f => '/' + relative('dist', f)).map(u => (u === '/index.html' ? '/' : u));
    writeFileSync('dist/sw.js', readFileSync('public/sw.js', 'utf8').replace('__VERSION__', h.digest('hex').slice(0, 10)).replace('[/*FILES*/]', JSON.stringify(urls)));
  },
});
export default defineConfig({ plugins: [precache()], build: { target: 'es2020', chunkSizeWarningLimit: 900 } });
