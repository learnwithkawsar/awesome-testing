import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

export const ENVIRONMENTS = ['local', 'dev', 'staging', 'prod'] as const;
export type Environment = (typeof ENVIRONMENTS)[number];

/**
 * Test users, one per role. Admin is required; the others are optional per environment.
 * A role without credentials is skipped: its setup test and every spec that uses it.
 * To add a role: add it here, to ROLE_VARIABLES and the schema below, then to env.d.ts,
 * config/.env.example and the CI workflows (see CLAUDE.md).
 */
export const ROLES = ['admin', 'manager', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

/** The variables holding each role's username and password. */
export const ROLE_VARIABLES = {
  admin: ['ADMIN_USERNAME', 'ADMIN_PASSWORD'],
  manager: ['MANAGER_USERNAME', 'MANAGER_PASSWORD'],
  viewer: ['VIEWER_USERNAME', 'VIEWER_PASSWORD'],
} as const satisfies Record<Role, readonly [string, string]>;

/** An empty value (e.g. `MANAGER_USERNAME=` in a .env file) counts as not set. */
const optionalValue = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().optional(),
);

const baseSchema = z.object({
  ENV: z.enum(ENVIRONMENTS),
  BASE_URL: z.string().url({ message: 'BASE_URL must be a valid URL' }),
  API_URL: z.string().url({ message: 'API_URL must be a valid URL' }).optional(),
  ADMIN_USERNAME: z.string().min(1, 'ADMIN_USERNAME is required'),
  ADMIN_PASSWORD: z.string().min(1, 'ADMIN_PASSWORD is required'),
  MANAGER_USERNAME: optionalValue,
  MANAGER_PASSWORD: optionalValue,
  VIEWER_USERNAME: optionalValue,
  VIEWER_PASSWORD: optionalValue,
});

/** A half-configured role is almost always a typo, so it fails fast instead of being skipped. */
const envSchema = baseSchema.superRefine((config, ctx) => {
  for (const [usernameKey, passwordKey] of Object.values(ROLE_VARIABLES)) {
    const hasUsername = !!config[usernameKey];
    const hasPassword = !!config[passwordKey];
    if (hasUsername !== hasPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [hasUsername ? passwordKey : usernameKey],
        message: `set both ${usernameKey} and ${passwordKey}, or leave both empty`,
      });
    }
  }
});

export type EnvConfig = z.infer<typeof envSchema>;

/** Drops empty values so blank CI variables never shadow values from the .env file. */
function nonEmpty(source: NodeJS.ProcessEnv): Record<string, string> {
  return Object.fromEntries(
    Object.entries(source).filter((entry): entry is [string, string] => !!entry[1]),
  );
}

function loadEnv(): EnvConfig {
  const envName = process.env.ENV || 'staging';
  const envFile = path.resolve(__dirname, `.env.${envName}`);

  const fileValues = fs.existsSync(envFile) ? dotenv.parse(fs.readFileSync(envFile)) : {};

  // Real process env (e.g. CI secrets) always wins over the file.
  const merged = { ...fileValues, ...nonEmpty(process.env), ENV: envName };

  const result = envSchema.safeParse(merged);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'ENV'}: ${issue.message}`)
      .join('\n');
    const fileHint = fs.existsSync(envFile)
      ? `Loaded from: ${envFile}`
      : `File not found: ${envFile} (copy config/.env.example to create it)`;
    throw new Error(
      `Invalid environment configuration for ENV="${envName}".\n${issues}\n${fileHint}`,
    );
  }

  return result.data;
}

export const env: EnvConfig = loadEnv();

export type Credentials = { username: string; password: string };

/** The configured username and password for a role, or `undefined` if this environment has none. */
export function credentialsFor(role: Role, config: EnvConfig = env): Credentials | undefined {
  const [usernameKey, passwordKey] = ROLE_VARIABLES[role];
  const username = config[usernameKey];
  const password = config[passwordKey];
  return username && password ? { username, password } : undefined;
}

export function isRoleConfigured(role: Role, config: EnvConfig = env): boolean {
  return credentialsFor(role, config) !== undefined;
}

/** Why a role is unavailable, for skip and error messages. */
export function missingRoleMessage(role: Role, config: EnvConfig = env): string {
  const [usernameKey, passwordKey] = ROLE_VARIABLES[role];
  return `No ${role} user for ENV=${config.ENV}: set ${usernameKey} and ${passwordKey} in config/.env.${config.ENV} (or as CI secrets).`;
}
