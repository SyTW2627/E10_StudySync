import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Transforma el JSX/TSX de los componentes (React 19)
  plugins: [react()],

  // El mismo alias que tsconfig.json: '@/lib/...' -> 'src/lib/...'
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },

  test: {
    // Los tests viven en tests/unit/, con la misma estructura de carpetas que src/
    // (los de extremo a extremo, con Playwright, están en e2e/).
    // Dos proyectos, según lo que se prueba:
    //  - unit: lógica sin pantalla (esquemas, Server Actions, funciones, store). Corre en Node.
    //  - components: componentes React. Corren en jsdom, con Testing Library.
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'node',
          include: ['tests/unit/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'components',
          environment: 'jsdom',
          include: ['tests/unit/**/*.test.tsx'],
          setupFiles: ['./vitest.setup.ts'],
        },
      },
    ],

    // Cobertura. Se mide con V8 (sin instrumentar el código) y se exige un mínimo del 90 %:
    // si baja, `npm run test:coverage` falla, y por tanto también el CI.
    coverage: {
      provider: 'v8',
      // text: tabla en la terminal | html: informe navegable | lcov: lo lee SonarQube (iteración 5)
      reporter: ['text', 'html', 'lcov'],
      reportsDirectory: './coverage',
      // Se cuentan TODOS los ficheros de src, también los que ningún test importa (salen al 0 %)
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.d.ts',
        'src/types/**', // tipos: sin código ejecutable (database.ts lo genera la CLI de Supabase)
        'src/components/ui/**', // shadcn/ui: código de terceros
        // Páginas y diseños de Next: no tienen lógica propia que probar con Vitest y las cubre
        // Playwright (extremo a extremo)
        'src/app/**/{layout,page,loading,error,not-found,template,default}.tsx',
      ],
      thresholds: {
        statements: 90,
        branches: 90,
        functions: 90,
        lines: 90,
      },
    },
  },
});
