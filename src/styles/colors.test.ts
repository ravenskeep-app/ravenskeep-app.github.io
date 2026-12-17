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
/** A colour function. */
const FUNCTION = /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/gi;
/**
 * A named orange, amber, gold or yellow, such as `darkorange` or `goldenrod`, but not a variable
 * such as `--sl-color-orange`. Checked only in styles, so prose can still say "gold".
 */
const WARM_NAME = /(?<![\w-])[a-z]*(?:orange|amber|gold|yellow)[a-z]*(?![\w-])/gi;

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(path);
    return /\.(astro|css|ts|md|mdx)$/.test(e.name) && !e.name.endsWith('.test.ts') ? [path] : [];
  });

/** The CSS in a file: all of a .css file, and the <style> blocks and style attributes elsewhere. */
const stylesIn = (file: string, text: string): string =>
  file.endsWith('.css')
    ? text
    : [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>|style="([^"]*)"/g)].map((m) => m[1] ?? m[2]).join('\n');

/** Every colour written in `files` (name → text), as "file: match". */
function strayColours(files: Map<string, string>): string[] {
  return [...files].flatMap(([file, text]) =>
    [...text.matchAll(HEX), ...text.matchAll(FUNCTION), ...stylesIn(file, text).matchAll(WARM_NAME)].map(
      (m) => `${file}: ${m[0]}`,
    ),
  );
}

describe('colours', () => {
  it('come only from tokens.css', () => {
    const files = new Map(
      sourceFiles(SRC)
        .filter((file) => !ALLOWED.has(file))
        .map((file) => [relative(SRC, file).split(sep).join('/'), readFileSync(file, 'utf8')] as const),
    );
    expect(strayColours(files)).toEqual([]);
  });

  it('are caught as hex, colour functions and warm names', () => {
    const found = strayColours(
      new Map([
        ['a.css', 'a { color: #8fb3ff; background: rgba(0, 0, 0, 0.5); border-color: hsl(30 80% 50%); }'],
        ['b.css', 'b { color: darkorange; outline-color: Gold; --sl-color-orange: var(--rk-now); }'],
        ['c.astro', '<p>Gold coins</p><style>p { color: goldenrod; }</style><a style="color: yellow">x</a>'],
        ['d.ts', '// ravenskeep#721'],
      ]),
    );
    expect(found).toEqual([
      'a.css: #8fb3ff',
      'a.css: rgba(',
      'a.css: hsl(',
      'b.css: darkorange',
      'b.css: Gold',
      'c.astro: goldenrod',
      'c.astro: yellow',
    ]);
  });

  it('give the browser toolbar the page background', () => {
    const bg = readFileSync(TOKENS, 'utf8').match(/--rk-bg:\s*(#[0-9a-f]+)/i)?.[1];
    expect(THEME_COLOR.toLowerCase()).toBe(bg?.toLowerCase());
  });
});
