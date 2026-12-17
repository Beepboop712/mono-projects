// Loads the pieces the CLI shares with the device page: the test catalog, the
// evaluation core and the profiles. They live under suite/ so that folder stays a
// self-contained static site that can be hosted anywhere.
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SUITE_DIR = join(ROOT, 'suite');
export const core = require('../suite/shared/core.js');
export const catalog = require('../suite/shared/catalog.js');
export const KIT_VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;

const PROFILE_ID = /^[a-z0-9-]+$/;

export function isProfileId(id) {
  return typeof id === 'string' && PROFILE_ID.test(id);
}

export function listProfiles() {
  return readdirSync(join(SUITE_DIR, 'profiles'))
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.slice(0, -'.json'.length))
    .sort();
}

/** Reads and validates a profile. Throws a message a user can act on. */
export function loadProfile(id) {
  if (!isProfileId(id)) {
    throw new Error(`Invalid profile id "${id}". Use lowercase letters, digits and hyphens.`);
  }
  let text;
  try {
    text = readFileSync(join(SUITE_DIR, 'profiles', `${id}.json`), 'utf8');
  } catch {
    throw new Error(`Unknown profile "${id}". Available: ${listProfiles().join(', ')}.`);
  }
  const profile = JSON.parse(text);
  const problems = core.validateProfile(profile, catalog);
  if (problems.length) {
    throw new Error(`Profile "${id}" is invalid: ${problems.join('; ')}`);
  }
  return profile;
}

export function evaluate(report, profile) {
  return core.evaluate(report, profile, catalog);
}

export function randomId() {
  return [...crypto.getRandomValues(new Uint8Array(6))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
