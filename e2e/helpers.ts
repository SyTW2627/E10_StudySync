import { expect, type Page } from '@playwright/test';

// Abre /login y espera a que React haya hidratado el formulario. Si se rellenan los campos
// antes, el estado de React sigue vacío y el botón se queda desactivado.
export async function irALogin(page: Page, base = '') {
  await page.goto(`${base}/login`);
  await page.waitForFunction(() => {
    const campo = document.querySelector('#login-email');
    return !!campo && Object.keys(campo).some((k) => k.startsWith('__reactProps$'));
  });
}

export async function iniciarSesion(page: Page, correo: string, password: string, base = '') {
  await irALogin(page, base);
  await page.getByLabel('Correo institucional').fill(correo);
  await page.getByLabel('Contraseña').fill(password);
  const entrar = page.getByRole('button', { name: /iniciar sesión →/i });
  await expect(entrar).toBeEnabled();
  await entrar.click();
}
