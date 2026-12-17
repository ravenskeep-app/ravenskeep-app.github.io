import { describe, expect, it, vi } from 'vitest';
import { isCI, readOrFallback } from './github';

describe('isCI', () => {
  it.each([
    [{}, false],
    [{ CI: '' }, false],
    [{ CI: 'false' }, false],
    [{ CI: 'False' }, false],
    [{ CI: 'FALSE' }, false],
    [{ CI: '0' }, false],
    [{ CI: '0', GITHUB_ACTIONS: 'false' }, false],
    [{ CI: 'true' }, true],
    [{ CI: '1' }, true],
    [{ GITHUB_ACTIONS: 'true' }, true],
  ])('%o is %s', (env, expected) => {
    expect(isCI(env)).toBe(expected);
  });
});

describe('readOrFallback', () => {
  const fallback = { what: 'the thing', instead: 'Showing nothing.', value: 'fallback' };
  const fails = async () => {
    throw new Error('down');
  };

  it('returns what it read', async () => {
    expect(await readOrFallback(async () => 'read', fallback, { env: { CI: 'true' } })).toBe('read');
  });

  it('throws in CI, naming what it couldn’t read', async () => {
    await expect(readOrFallback(fails, fallback, { env: { CI: 'true' } })).rejects.toThrow("Couldn't read the thing: down");
  });

  it('warns and falls back elsewhere', async () => {
    const warn = vi.fn();
    expect(await readOrFallback(fails, fallback, { env: {}, warn })).toBe('fallback');
    expect(warn).toHaveBeenCalledWith("[github] Couldn't read the thing (down). Showing nothing.");
  });
});
