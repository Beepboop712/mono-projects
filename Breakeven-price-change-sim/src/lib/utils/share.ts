/**
 * Saving and sharing a scenario.
 *
 * A share link carries the inputs in the URL fragment (after the #), which the
 * browser never sends to a server. Anything read back from a link or from
 * storage goes through `sanitizeInputs`, so a bad or hostile value cannot
 * reach the model.
 */
import { sanitizeInputs } from './formulas';
import type { PricingInputs } from './formulas';

/** Bump when the shape of PricingInputs changes in a way old data cannot survive. */
const FORMAT_VERSION = 2;
export const STORAGE_KEY = 'breakeven-price-change-sim:inputs';
const HASH_PATTERN = /^#?s=([A-Za-z0-9_-]+)$/;

const toBase64Url = (text: string): string => {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (encoded: string): string => {
  const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
};

const serialize = (inputs: PricingInputs): string =>
  JSON.stringify({ v: FORMAT_VERSION, ...inputs });

const deserialize = (json: string): PricingInputs | null => {
  try {
    const parsed: unknown = JSON.parse(json);
    if (typeof parsed !== 'object' || parsed === null) return null;
    if ((parsed as { v?: unknown }).v !== FORMAT_VERSION) return null;
    return sanitizeInputs(parsed);
  } catch {
    return null;
  }
};

export const encodeInputs = (inputs: PricingInputs): string => toBase64Url(serialize(inputs));

/** Returns null for anything that is not a scenario this version wrote. */
export const decodeInputs = (encoded: string): PricingInputs | null => {
  try {
    return deserialize(fromBase64Url(encoded));
  } catch {
    return null;
  }
};

/** `pageUrl` is the address of the app. Any fragment already on it is replaced. */
export const buildShareUrl = (pageUrl: string, inputs: PricingInputs): string =>
  `${pageUrl.split('#')[0]}#s=${encodeInputs(inputs)}`;

/** Reads a scenario from `location.hash`. Null when the hash holds none. */
export const readShareHash = (hash: string): PricingInputs | null => {
  const match = HASH_PATTERN.exec(hash);
  return match ? decodeInputs(match[1]) : null;
};

type ReadableStorage = Pick<Storage, 'getItem'>;
type WritableStorage = Pick<Storage, 'setItem'>;

/** Storage can throw (private mode, quota), and saving is never worth breaking the app for. */
export const saveInputs = (storage: WritableStorage, inputs: PricingInputs): boolean => {
  try {
    storage.setItem(STORAGE_KEY, serialize(inputs));
    return true;
  } catch {
    return false;
  }
};

export const loadSavedInputs = (storage: ReadableStorage): PricingInputs | null => {
  try {
    const saved = storage.getItem(STORAGE_KEY);
    return saved === null ? null : deserialize(saved);
  } catch {
    return null;
  }
};
