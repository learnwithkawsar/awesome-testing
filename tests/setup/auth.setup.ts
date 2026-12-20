import { test, ROLES } from '@fixtures/pageFixtures';
import { STORAGE_STATE } from '@fixtures/authState';
import { isRoleConfigured } from '@config/env.config';
import { Users } from '@data/index';

/*
 * Runs once per test run (project `setup`) before every browser project.
 * Logs in through the UI once per role and saves cookies + localStorage, so specs can start
 * authenticated with `test.use({ role: '<role>' })`. Roles with no user in this environment get
 * no setup test; specs that use them are skipped by the `role` fixture, with the reason.
 * Tagged with every suite tag so `--grep @smoke` etc. never filters it out.
 */
for (const role of ROLES.filter((role) => isRoleConfigured(role))) {
  test(
    `authenticate as ${role}`,
    { tag: ['@smoke', '@regression', '@auth'] },
    async ({ page, loginPage, dashboardPage }) => {
      await loginPage.goto();
      await loginPage.login(Users.forRole(role));

      // Every role lands on the same page in the demo app. If a role lands elsewhere in your
      // app, assert that role's landing page here instead.
      await dashboardPage.assertIsVisible();

      await page.context().storageState({ path: STORAGE_STATE[role] });
    },
  );
}
