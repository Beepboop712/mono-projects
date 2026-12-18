import { describe, expect, it } from 'vitest';
import { defaultInputs } from './formulas';
import {
  STORAGE_KEY,
  buildShareUrl,
  decodeInputs,
  encodeInputs,
  loadSavedInputs,
  readShareHash,
  saveInputs,
} from './share';

const scenario = () => ({
  ...defaultInputs(),
  churnRate: 0.025,
  repriceExisting: true,
  horizonMonths: 24,
  tiers: [
    { id: 'a', name: 'Équipe 团队 🚀', price: 19.99, proposedPrice: 24.5, share: 0.7 },
    { id: 'b', name: 'Scale', price: 249, proposedPrice: 249, share: 0.3 },
  ],
});

/** A stand-in for localStorage. */
const memoryStorage = () => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
};

describe('share links', () => {
  it('round trips a scenario, including non-ASCII tier names', () => {
    expect(decodeInputs(encodeInputs(scenario()))).toEqual(scenario());
  });

  it('uses only URL-safe characters', () => {
    expect(encodeInputs(scenario())).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('puts the scenario in the fragment and replaces an existing one', () => {
    const url = buildShareUrl('http://localhost:5173/?x=1#s=old', scenario());
    expect(url.startsWith('http://localhost:5173/?x=1#s=')).toBe(true);
    expect(url.split('#')).toHaveLength(2);
    expect(readShareHash(`#${url.split('#')[1]}`)).toEqual(scenario());
  });

  it('ignores a hash that is not a scenario', () => {
    expect(readShareHash('')).toBeNull();
    expect(readShareHash('#pricing')).toBeNull();
    expect(readShareHash('#s=')).toBeNull();
    expect(readShareHash('#s=not base64!')).toBeNull();
  });

  it('rejects data that is corrupt or from another format version', () => {
    expect(decodeInputs('AAAA')).toBeNull();
    expect(decodeInputs(btoa('{"v":1,"churnRate":0.5}'))).toBeNull();
    expect(decodeInputs(btoa('[1,2,3]'))).toBeNull();
    expect(decodeInputs(btoa('null'))).toBeNull();
  });

  it('clamps hostile values instead of passing them to the model', () => {
    const decoded = decodeInputs(btoa('{"v":2,"churnRate":99,"elasticity":-1000,"tiers":"x"}'));
    expect(decoded?.churnRate).toBe(1);
    expect(decoded?.elasticity).toBe(-3);
    expect(decoded?.tiers).toEqual(defaultInputs().tiers);
  });
});

describe('saved state', () => {
  it('round trips through storage', () => {
    const storage = memoryStorage();
    expect(saveInputs(storage, scenario())).toBe(true);
    expect(loadSavedInputs(storage)).toEqual(scenario());
  });

  it('returns null when nothing is saved or the saved value is unreadable', () => {
    const storage = memoryStorage();
    expect(loadSavedInputs(storage)).toBeNull();
    storage.setItem(STORAGE_KEY, '{broken');
    expect(loadSavedInputs(storage)).toBeNull();
  });

  it('survives storage that throws', () => {
    const blocked = {
      getItem: (): string | null => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(saveInputs(blocked, scenario())).toBe(false);
    expect(loadSavedInputs(blocked)).toBeNull();
  });
});
