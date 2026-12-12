import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import contentJson from '../content/content.json';
import type { Content } from '../content/schema';
import { newItem } from '../engine/srs';
import {
  defaultProgress,
  exportJson,
  importJson,
  loadProgress,
  migrate,
  resetProgress,
  saveProgress,
} from './progress-store';

const content = contentJson as unknown as Content;

beforeEach(async () => {
  await resetProgress();
});

describe('progress store', () => {
  it('load on empty store returns defaults with pin 1234 and level 1', async () => {
    const p = await loadProgress(content);
    expect(p).toEqual(defaultProgress(content.version));
    expect(p.parentPin).toBe('1234');
    expect(p.currentLevel).toBe(1);
  });

  it('save then load round-trips', async () => {
    const p = defaultProgress(content.version);
    p.stars = 7;
    p.companion = { kind: 'fox', name: 'Rex' };
    p.items['w:cat'] = newItem('w:cat', 'word');
    await saveProgress(p);
    expect(await loadProgress(content)).toEqual(p);
  });

  it('migrate keeps states for surviving ids and leaves orphan ids untouched; updates contentVersion', () => {
    const p = defaultProgress(1);
    const live = { ...newItem('live', 'word'), strength: 3 };
    const orphan = { ...newItem('gone-forever', 'word'), strength: 4 };
    p.items = { live, 'gone-forever': orphan };
    const m = migrate(p, content);
    expect(m.contentVersion).toBe(content.version);
    expect(m.items.live).toEqual(live);
    expect(m.items['gone-forever']).toEqual(orphan);
    expect(p.contentVersion).toBe(1);
  });

  it('migrate clamps currentLevel to the last existing level', () => {
    const maxLevel = Math.max(...content.levels.map((l) => l.level));
    const p = { ...defaultProgress(1), currentLevel: 99 };
    expect(migrate(p, content).currentLevel).toBe(maxLevel);
    expect(migrate({ ...p, currentLevel: 0 }, content).currentLevel).toBe(1);
  });

  it('migrate fills missing fields from defaults', () => {
    const old = { schema: 1, contentVersion: 1, currentLevel: 1 } as unknown as ReturnType<typeof defaultProgress>;
    const m = migrate(old, content);
    expect(m.parentPin).toBe('1234');
    expect(m.playLog).toEqual({});
    expect(m.items).toEqual({});
  });

  it('migrate fills art and costume on an old save', () => {
    const old = { schema: 1, contentVersion: 1, currentLevel: 1, unlocked: ['rug'] } as unknown as ReturnType<
      typeof defaultProgress
    >;
    const m = migrate(old, content);
    expect(m.art).toEqual({});
    expect(m.costume).toBeNull();
    expect(m.unlocked).toEqual(['rug']);
    expect(m.schema).toBe(1);
  });

  it('migrate repairs a malformed art or costume', () => {
    const bad = { ...defaultProgress(1), art: null, costume: 5 } as unknown as ReturnType<typeof defaultProgress>;
    const m = migrate(bad, content);
    expect(m.art).toEqual({});
    expect(m.costume).toBeNull();
    const arr = { ...defaultProgress(1), art: [1, 2], costume: 'bow' } as unknown as ReturnType<typeof defaultProgress>;
    expect(migrate(arr, content).art).toEqual({});
    expect(migrate(arr, content).costume).toBe('bow');
    const ok = { ...defaultProgress(1), art: { 'page-cat': { '0': '#d62828' } } };
    expect(migrate(ok, content).art).toEqual({ 'page-cat': { '0': '#d62828' } });
  });

  it('defaults have empty art and no costume', () => {
    const d = defaultProgress(1);
    expect(d.art).toEqual({});
    expect(d.costume).toBeNull();
  });

  it('importJson rejects a string without schema 1', () => {
    expect(() => importJson(JSON.stringify({ schema: 2 }), content)).toThrow('Unsupported progress file');
    expect(() => importJson('{}', content)).toThrow('Unsupported progress file');
  });

  it('exportJson then importJson round-trips', () => {
    const p = defaultProgress(content.version);
    p.stars = 3;
    expect(importJson(exportJson(p), content)).toEqual(p);
  });
});
