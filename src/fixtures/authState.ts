import path from 'node:path';
import { env, ROLES, type Role } from '@config/env.config';

/**
 * Saved browser sessions produced by `tests/setup/auth.setup.ts` (the `setup` project), one per role.
 * Every browser project depends on `setup`, so these files exist before any spec runs.
 * The path includes the environment, so a staging session is never reused against dev:
 *   playwright/.auth/<env>/<role>.json   (git-ignored)
 *
 * Opt a spec into a logged-in session with the `role` fixture, which also skips the spec
 * when this environment has no user for that role:
 *   test.use({ role: 'manager' });
 * Specs without it start logged out (the default).
 */
export const AUTH_DIR = path.resolve(__dirname, '../../playwright/.auth', env.ENV);

export const STORAGE_STATE = Object.fromEntries(
  ROLES.map((role) => [role, path.join(AUTH_DIR, `${role}.json`)]),
) as Record<Role, string>;
