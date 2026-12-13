import { chromium } from '@playwright/test';
import { canal } from './channel';
import { iniciarSesion } from './helpers';

// Inicia sesión UNA vez con el usuario de pruebas y guarda las cookies en e2e/.auth/user.json.
// Todos los specs (salvo los que piden estar sin sesión) arrancan ya logueados con ese fichero.
export default async function globalSetup() {
  const { TEST_EMAIL, TEST_PASSWORD } = process.env;
  if (!TEST_EMAIL || !TEST_PASSWORD) {
    throw new Error('Faltan TEST_EMAIL y TEST_PASSWORD (en .env.test.local o en los secrets del CI)');
  }

  const browser = await chromium.launch({ channel: canal });
  const page = await browser.newPage();

  await iniciarSesion(page, TEST_EMAIL, TEST_PASSWORD, 'http://localhost:3000');
  await page.waitForURL('http://localhost:3000/');

  await page.context().storageState({ path: 'e2e/.auth/user.json' });
  await browser.close();
}
