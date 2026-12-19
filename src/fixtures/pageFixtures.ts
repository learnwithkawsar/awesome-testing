import { test as base } from '@playwright/test';
import {
  env,
  isRoleConfigured,
  missingRoleMessage,
  type EnvConfig,
  type Role,
} from '@config/env.config';
import { DashboardPage } from '@pages/dashboard.page';
import { HomePage } from '@pages/home.page';
import { LoginPage } from '@pages/login.page';
import { ApiHelper } from '@utils/apiHelper';
import { STORAGE_STATE } from './authState';

/** Everything a spec can request by name. Register every new Page Object here. */
export type Fixtures = {
  env: EnvConfig;
  homePage: HomePage;
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
  apiHelper: ApiHelper;
};

/** Per-file or per-describe options, set with `test.use({ ... })`. */
export type Options = {
  /**
   * Start logged in as this role, using the session saved by the `setup` project.
   * Skips the test when the current environment has no user for the role.
   */
  role: Role | undefined;
};

export const test = base.extend<Fixtures & Options>({
  role: [undefined, { option: true }],
  storageState: async ({ role, storageState }, use, testInfo) => {
    if (!role) {
      await use(storageState);
      return;
    }
    testInfo.skip(!isRoleConfigured(role), missingRoleMessage(role));
    await use(STORAGE_STATE[role]);
  },
  // eslint-disable-next-line no-empty-pattern
  env: async ({}, use) => {
    await use(env);
  },
  homePage: async ({ page }, use) => {
    await use(new HomePage(page));
  },
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  dashboardPage: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },
  apiHelper: async ({ request }, use) => {
    await use(new ApiHelper(request, env.API_URL ?? env.BASE_URL));
  },
});

export { expect } from '@playwright/test';
export { STORAGE_STATE } from './authState';
export { ROLES, type Role } from '@config/env.config';
