/**
 * Writes the hashes of the inline scripts of the built index.html to dist/script-hashes.txt: the
 * server lets only these run (Content-Security-Policy, crates/wf-api/src/security.rs).
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const dist = resolve(import.meta.dirname, '../dist');
const html = readFileSync(resolve(dist, 'index.html'), 'utf8');
const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, text]) => text);
if (inline.length === 0) throw new Error('index.html has no inline script: is the pattern still right?');
const hashes = inline.map((text) => `sha256-${createHash('sha256').update(text).digest('base64')}`);
writeFileSync(resolve(dist, 'script-hashes.txt'), `${hashes.join('\n')}\n`);
