import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { THEME_COLOR } from '../lib/site';

const SRC = join(import.meta.dirname, '..');
const TOKENS = join(SRC, 'styles', 'tokens.css');
/** tokens.css defines the colours. site.ts repeats one for a meta tag, which the test below checks. */
const ALLOWED = new Set([TOKENS, join(SRC, 'lib', 'site.ts')]);
/** A hex colour. The look-behind skips issue numbers such as `ravenskeep#721`. */
const HEX = /(?<![\w/])#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b/gi;

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(path);
    return /\.(astro|css|ts|md|mdx)$/.test(e.name) && !e.name.endsWith('.test.ts') ? [path] : [];
  });

describe('colours', () => {
  it('come only from tokens.css', () => {
    const found = sourceFiles(SRC)
      .filter((file) => !ALLOWED.has(file))
      .flatMap((file) =>
        [...readFileSync(file, 'utf8').matchAll(HEX)].map((m) => `${relative(SRC, file).split(sep).join('/')}: ${m[0]}`),
      );
    expect(found).toEqual([]);
  });

  it('give the browser toolbar the page background', () => {
    const bg = readFileSync(TOKENS, 'utf8').match(/--rk-bg:\s*(#[0-9a-f]+)/i)?.[1];
    expect(THEME_COLOR.toLowerCase()).toBe(bg?.toLowerCase());
  });
});
