// Navegador de los tests (lo comparten playwright.config.ts y global-setup.ts):
//  - En CI (GitHub Actions, Linux): el Chromium que instala Playwright.
//  - En local: el Google Chrome instalado. En Windows 11 el Chromium que descarga Playwright puede
//    estar bloqueado por Smart App Control, y así todo el equipo prueba con el mismo navegador.
//  - Si alguien no tiene Chrome, puede cambiarlo en su .env.test.local con PW_CHANNEL=msedge
//    (o PW_CHANNEL=chromium para usar el de Playwright).
export const canal = process.env.PW_CHANNEL || (process.env.CI ? undefined : 'chrome');
