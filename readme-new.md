# StudySync

[![CI](https://github.com/SyTW2627/E10_StudySync/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/SyTW2627/E10_StudySync/actions/workflows/ci.yml)
[![Coverage Status](https://coveralls.io/repos/github/SyTW2627/E10_StudySync/badge.svg?branch=develop)](https://coveralls.io/github/SyTW2627/E10_StudySync?branch=develop)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=SyTW2627_E10_StudySync&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=SyTW2627_E10_StudySync)
![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%C2%B7%20Auth%20%C2%B7%20Realtime-3FCF8E?logo=supabase&logoColor=white)

Aplicación web de **salas virtuales de estudio** para el alumnado de la Universidad de La Laguna (ULL). Entras en una sala de tu asignatura, estudias con tus compañeros y todos seguís el mismo temporizador Pomodoro, como si quedarais en la biblioteca: con chat, llamada de voz en los descansos, pizarra compartida, ficheros y música para concentrarte.

Proyecto de la asignatura **Sistemas y Tecnologías Web** (grupo E10), curso 2026-2027.

## Índice

- [Funcionalidades](#funcionalidades)
- [Stack](#stack)
- [Arquitectura](#arquitectura)
- [Puesta en marcha](#puesta-en-marcha)
- [Scripts](#scripts)
- [Tests](#tests)
- [Integración continua y calidad](#integración-continua-y-calidad)
- [Base de datos y Supabase CLI](#base-de-datos-y-supabase-cli)
- [Despliegue](#despliegue)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Flujo de trabajo](#flujo-de-trabajo)
- [Planificación](#planificación)
- [Seguridad](#seguridad)

## Funcionalidades

**Cuenta y perfil**
- Registro en tres pasos con correo institucional, grado y asignaturas, e inicio de sesión y recuperación de contraseña con Supabase Auth.
- Perfil con estadísticas de estudio, amigos y ajustes: cuenta, apariencia (modo claro u oscuro), notificaciones, privacidad y preferencias de estudio.
- Solicitud para verificarse como profesor y panel de administración para aprobar o rechazar las solicitudes. Las salas de un profesor verificado aparecen como verificadas.
- **Amigos:** solicitudes de amistad, lista de amigos en el perfil y cuántos de ellos están estudiando ahora mismo.
- **Notificaciones** en tiempo real: solicitudes de amistad, amistades aceptadas, logros desbloqueados, invitaciones a salas y avisos de que un amigo ha empezado a estudiar.

**Salas de estudio**
- Crear, editar, eliminar y explorar salas por asignatura, con límite de participantes y privacidad (pública o con contraseña).
- Entrar en una sala privada con su contraseña o con un **código de acceso** que comparte quien la administra.
- Asignaturas favoritas.
- **Pomodoro sincronizado** en tiempo real: lo controla quien administra la sala y todos ven el mismo tiempo. La duración de cada fase es configurable.
- **Chat en directo** (Supabase Realtime Broadcast) con contador de personas conectadas (Presence).
- **Llamada de voz** con LiveKit. El micrófono solo se puede activar en los descansos del Pomodoro, y lo impone el servidor.
- **Pizarra colaborativa** con tldraw, que muestra los cursores de los demás participantes.
- **Ficheros compartidos** de la sesión (Supabase Storage).
- **Música para estudiar**: reproductor personal con buscador de canciones con licencia Creative Commons de [Jamendo](https://www.jamendo.com).

**Progreso**
- Registro de las sesiones de estudio, historial con gráfica de horas, experiencia (XP) y logros.
- Resumen de la sesión al salir de una sala.

## Stack

| Capa | Herramienta |
| --- | --- |
| Frontend y rutas | Next.js 16 (App Router, Turbopack) con React 19 y TypeScript |
| Estilos y componentes | Tailwind CSS 4, shadcn/ui (Base UI) y lucide-react |
| Base de datos, autenticación y tiempo real | Supabase: Postgres con RLS, Auth, Storage y Realtime |
| Validación | Zod |
| Pizarra | tldraw |
| Llamada de voz | LiveKit (`livekit-client`, `@livekit/components-react` y `livekit-server-sdk`) |
| Música | API de Jamendo (v3.0) |
| Tests | Vitest y Testing Library (unitarios y de componentes) y Playwright (extremo a extremo) |
| CI y cobertura | GitHub Actions y Coveralls |
| Calidad de código | SonarCloud, ESLint y Prettier |
| Despliegue | Vercel y Supabase Cloud |

## Arquitectura

```
Navegador ──► Next.js (Vercel)
               ├─ proxy.ts ............ refresca y verifica la sesión en cada petición
               ├─ Server Components ... leen datos de Supabase en el servidor
               ├─ Server Actions ...... escrituras (crear sala, Pomodoro, sesiones...)
               └─ Route handlers (/api)
                    ├─ musica/buscar ............... consulta Jamendo (la clave no sale del servidor)
                    ├─ salas/[id]/voz/token ........ token de LiveKit para la llamada de la sala
                    ├─ salas/[id]/voz/sincronizar .. aplica en LiveKit los permisos de la fase
                    ├─ salas/[id]/abandonar ........ salir de la sala al cerrar la pestaña
                    ├─ sesiones/[id]/finalizar ..... cerrar la sesión de estudio al salir de la página
                    └─ cron/limpiar-ficheros ....... cron diario de Vercel (protegido con CRON_SECRET)
Navegador ◄──► Supabase Realtime ...... Pomodoro, ficheros y notificaciones (cambios en Postgres),
                                        chat y pizarra (Broadcast)
Navegador ◄──► LiveKit ................ audio de la llamada de voz
Supabase Postgres: RLS en todas las tablas, funciones RPC para las operaciones con reglas de negocio
                   y pg_cron para la limpieza de sesiones inactivas
```

- **Seguridad de datos:** cada tabla tiene políticas de Row Level Security, y las operaciones con varias reglas (unirse a una sala, avanzar el Pomodoro, cerrar una sesión y repartir XP) son funciones de Postgres.
- **Sesión:** `src/proxy.ts`, el middleware de Next 16, comprueba el JWT con `getClaims()` y redirige a `/login` las rutas privadas. Las rutas `/api/` responden con su propio 401.
- **Tiempo real:** el Pomodoro escucha los cambios de su tabla (`postgres_changes`). El chat y la pizarra usan canales Broadcast por sala, sin pasar por la base de datos.
- **Sesiones de estudio:** se abren, mantienen (latido cada minuto) y cierran solo con funciones de Postgres; nadie puede escribir en `sesiones` directamente. Cada usuario tiene como mucho una sesión abierta. Al cerrar la pestaña la sesión se cierra con `/api/sesiones/[id]/finalizar`, y un trabajo de **pg_cron** (`limpiar-sesiones-inactivas`, cada minuto) saca de la sala a quien lleva 5 minutos sin latido.
- **Llamada de voz:** el micrófono solo se puede usar en los descansos y lo aplica LiveKit, no solo el cliente: el token no deja publicar audio en la fase de estudio, y al cambiar de fase el servidor actualiza los permisos de toda la llamada (`src/lib/voice/voice-permissions.ts`).

## Puesta en marcha

### Requisitos

- **Node.js 24** y npm.
- **Git**.
- Acceso al proyecto de Supabase del equipo (se pide a un miembro del grupo) o Docker para levantar Supabase en local.

### Instalación

```bash
git clone https://github.com/SyTW2627/E10_StudySync.git
cd E10_StudySync
git checkout develop
npm ci
```

Usa `npm ci` y no `npm install`: instala exactamente lo que dice `package-lock.json` y no lo modifica. Si se instala con `npm install` en Windows, npm puede quitar del lock dependencias que hacen falta en Linux y romper el CI.

### Variables de entorno

```bash
cp .env.example .env.local          # PowerShell: Copy-Item .env.example .env.local
```

| Variable | Qué es | Dónde se consigue |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL de la API del proyecto de Supabase | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave pública (*publishable*) | Supabase → Project Settings → API |
| `JAMENDO_CLIENT_ID` | Client ID de la API de Jamendo. Solo se usa en el servidor | Gratis en <https://devportal.jamendo.com> |
| `NEXT_PUBLIC_LIVEKIT_URL` | URL del proyecto de LiveKit (`wss://...`) | LiveKit Cloud → Settings |
| `LIVEKIT_API_KEY` | API key de LiveKit. Solo se usa en el servidor | LiveKit Cloud → Settings → Keys |
| `LIVEKIT_API_SECRET` | API secret de LiveKit. Solo se usa en el servidor | LiveKit Cloud → Settings → Keys |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave secreta (*service role*) de Supabase. Solo se usa en el servidor para borrar ficheros de Storage | Supabase → Project Settings → API |
| `CRON_SECRET` | Cadena aleatoria larga que protege la ruta del cron | Se genera, por ejemplo, con `openssl rand -hex 32` |

Las variables opcionales no impiden arrancar la aplicación:

- Sin `JAMENDO_CLIENT_ID`, el buscador de música responde que no está configurado.
- Sin las de LiveKit, la llamada de voz responde que no está configurada.
- Sin `SUPABASE_SERVICE_ROLE_KEY`, los ficheros de las salas vacías no se borran al momento, solo con el cron.

Para los tests E2E hace falta además un `.env.test.local` con un usuario de pruebas:

| Variable | Qué es |
| --- | --- |
| `TEST_EMAIL` | Correo completo de un usuario existente (con `@`) |
| `TEST_PASSWORD` | Su contraseña |

Ningún fichero `.env*.local` se sube a Git.

### Arrancar

```bash
npm run dev
```

La aplicación queda en <http://localhost:3000>.

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compilación de producción (incluye la comprobación de tipos) |
| `npm run start` | Sirve la compilación de producción |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Comprueba los tipos de TypeScript |
| `npm test` | Tests unitarios y de componentes (Vitest) |
| `npm run test:watch` | Vitest en modo vigilancia |
| `npm run test:coverage` | Tests con informe de cobertura |
| `npm run test:e2e` | Tests extremo a extremo (Playwright) |
| `npm run test:e2e:ui` | Playwright con su interfaz gráfica |
| `npm run e2e:codegen` | Graba un test navegando por la aplicación (Playwright codegen) |

## Tests

### Unitarios y de componentes (Vitest)

Viven en `tests/unit/`, con la misma estructura de carpetas que `src/`. Hay dos proyectos de Vitest:

- **unit** (`*.test.ts`, entorno Node): esquemas de Zod, Server Actions, route handlers, el proxy y la lógica pura.
- **components** (`*.test.tsx`, entorno jsdom): componentes de React con Testing Library.

Supabase, Next y las APIs externas se sustituyen por mocks, así que los tests no necesitan red ni base de datos.

```bash
npm run test:coverage
```

La cobertura se mide con V8 sobre todo `src/` (salvo los componentes de shadcn/ui, los tipos y las páginas de Next, que cubre Playwright). Hay un **mínimo del 90 %** en sentencias, ramas, funciones y líneas: si baja, el comando falla y el CI también. El informe HTML queda en `coverage/index.html`.

### Extremo a extremo (Playwright)

Viven en `e2e/` y prueban la aplicación real en el navegador: inicio de sesión, rutas protegidas, navegación, exploración de salas y cierre de sesión.

```bash
npx playwright install chromium     # solo la primera vez
npm run test:e2e
```

- Playwright arranca `npm run dev` por su cuenta.
- `e2e/global-setup.ts` inicia sesión una vez con `TEST_EMAIL` y `TEST_PASSWORD` y guarda la sesión en `e2e/.auth/` para los demás tests.
- El test de cerrar sesión se ejecuta el último: Supabase cierra todas las sesiones del usuario, y si fuera antes invalidaría la sesión guardada que usan los demás.
- El informe se abre con `npx playwright show-report`.

## Integración continua y calidad

El workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) se ejecuta en cada pull request y cada push a `develop` y `main`. Tiene tres jobs:

| Job | Qué hace | ¿Bloquea? |
| --- | --- | --- |
| **Tests y cobertura** | `npm run test:coverage` (umbral del 90 %), envía `lcov.info` a Coveralls y guarda el informe como artefacto | Sí |
| **Lint, tipos y build** | ESLint, `tsc --noEmit` y `next build` | Solo informativo, hasta que no quede ningún error de lint |
| **E2E (Playwright)** | Levanta Supabase local en el runner con las migraciones y el seed, crea un usuario de pruebas y ejecuta Playwright | Sí |

La cobertura de cada build se puede consultar en [Coveralls](https://coveralls.io/github/SyTW2627/E10_StudySync?branch=develop). El token se guarda en el secreto `COVERALLS_REPO_TOKEN` del repositorio. En su valor va solo el token, sin el nombre de la variable.

### SonarCloud

[SonarCloud](https://sonarcloud.io/summary/new_code?id=SyTW2627_E10_StudySync) analiza cada push y cada pull request con su **análisis automático**: no forma parte del workflow, lo lanza la aplicación de GitHub de SonarCloud. Informa de bugs, vulnerabilidades, *security hotspots*, *code smells* y duplicación, y comprueba la *Quality Gate* sobre el código nuevo. Si no se cumple, la PR aparece con el check en rojo y hay que corregirlo antes de fusionarla.

La configuración está en [`.sonarcloud.properties`](.sonarcloud.properties):

- `src/` es el código que se analiza.
- `tests/` se marca como código de pruebas.
- Los tests se excluyen de la detección de duplicados.

## Base de datos y Supabase CLI

El esquema se versiona en `supabase/migrations/`. Los cambios de estructura (tablas, políticas RLS, triggers, funciones y buckets de Storage) se hacen siempre con **migraciones**, nunca a mano desde el panel de Supabase. `supabase/seed.sql` carga los grados y las asignaturas de la ULL.

Cada miembro enlaza su copia del repositorio con el proyecto una sola vez:

```bash
npx supabase login
npx supabase link --project-ref owwzzhjvvrapcytohsux
```

`link` pide la contraseña de la base de datos, que se facilita por un canal privado y nunca se escribe en el repositorio. Uso habitual:

```bash
npx supabase migration new nombre_de_la_migracion    # crear una migración
npx supabase db push                                  # aplicarla al proyecto remoto
npx supabase start                                    # Supabase local (requiere Docker)
```

Tras cambiar el esquema hay que regenerar los tipos de TypeScript (en PowerShell, para que el fichero se guarde en UTF-8):

```bash
npx supabase gen types typescript --linked > src/types/database.ts
# PowerShell:
npx supabase gen types typescript --linked | Out-File -Encoding utf8 src/types/database.ts
```

## Despliegue

- **Aplicación:** Vercel, conectado al repositorio. Cada push a `main` despliega a producción, y cada pull request genera una *preview*.
- **Variables en Vercel** (Settings → Environment Variables): todas las de la tabla de [variables de entorno](#variables-de-entorno).
- **Cron de Vercel:** [`vercel.json`](vercel.json) llama cada día a las 04:00 (UTC) a `/api/cron/limpiar-ficheros`. Esa ruta borra de Storage los ficheros de las salas desactivadas. Vercel manda `CRON_SECRET` en la cabecera `Authorization`, y sin ella la ruta responde 401.
- **Base de datos:** Supabase Cloud. Las migraciones se aplican con `npx supabase db push` antes de desplegar el código que las necesita. Una de ellas activa **pg_cron** y programa `limpiar-sesiones-inactivas` cada minuto. Ese trabajo cierra las sesiones sin latido y saca de la sala a quien lleva 5 minutos sin actividad.
- **Auth:** en Supabase, en Authentication → URL Configuration, hay que añadir el dominio de Vercel a *Site URL* y a *Redirect URLs*.

## Estructura del proyecto

```
src/
  app/                 Rutas (App Router)
    _components/       Formularios de acceso: login, registro y recuperación
    api/               Route handlers: música, voz, salida de sala, cierre de sesión y cron
    sala/[id]/         Sala de estudio
    admin/ explore-rooms/ history/ logros/ profile/ settings/
  components/
    rooms/             Sala: Pomodoro, chat, pizarra, ficheros, música, formularios
    dashboard/ history/ profile/ settings/ admin/
    ui/                Componentes de shadcn/ui
  lib/                 Lógica: Server Actions, esquemas Zod y clientes de Supabase
    auth/ rooms/ music/ files/ settings/ admin/ supabase/
    voice/             Permisos de la llamada de voz según la fase del Pomodoro
    dates.ts           Fechas y rachas en hora de Madrid
  types/               Tipos de la base de datos (generados) y del dominio
  proxy.ts             Middleware de sesión
supabase/              Configuración de la CLI, migraciones y seed
tests/unit/            Tests de Vitest (misma estructura que src/)
e2e/                   Tests de Playwright
.github/workflows/     Integración continua
vercel.json            Cron diario de Vercel
.sonarcloud.properties Configuración de SonarCloud
```

### Interfaz

Los componentes de shadcn/ui están en `src/components/ui/`. Los colores y la tipografía se cambian en las variables de `src/app/globals.css`, no en cada componente, y en las pantallas se usan las clases del tema (`bg-primary`, `text-muted-foreground`...). Para añadir un componente:

```bash
npx shadcn@latest add <componente>
```

Si pregunta si sobrescribir `globals.css`, responde que no o revisa los cambios con `git diff`.

## Flujo de trabajo

Se sigue **Git Flow** con tareas de Jira (`SCRUM-<n>`):

| Rama | Uso |
| --- | --- |
| `main` | Entregas. Solo recibe `release/*` y `hotfix/*` |
| `develop` | Integración del día a día. Es la rama por defecto |
| `feature/SCRUM-<n>-<descripcion>` | Una por tarea. Sale de `develop` |
| `release/iteracion-<n>` | Cierre de cada iteración |
| `hotfix/<descripcion>` | Error urgente sobre `main` |

- Todo entra por **pull request** hacia `develop`, con al menos una revisión y el CI en verde.
- Las ramas `feature/*` se fusionan con *Squash and merge*, y las `release/*` en `main` con *Merge commit* y un tag.
- Antes de abrir un PR se trae `develop` a la rama (`git fetch` y `git merge origin/develop`) para resolver los conflictos en local.
- Nadie hace `push` directo a `main` ni a `develop`.
- Los mensajes de commit siguen [Conventional Commits](https://www.conventionalcommits.org/es/): `feat:`, `fix:`, `chore:`, `docs:` o `test:`. Por ejemplo: `feat(salas): chat en tiempo real`.

## Planificación

| Iteración | Tema | Cierre |
| --- | --- | --- |
| 0 | Inception | 6 de noviembre de 2026 |
| 1 | Modelos de datos | 13 de noviembre de 2026 |
| 2 | Control de sesión | 20 de noviembre de 2026 |
| 3 | Testing | 27 de noviembre de 2026 |
| 4 | CI/CD | 4 de diciembre de 2026 |
| 5 | Calidad de código con SonarCloud y Coveralls | 11 de diciembre de 2026 |

## Seguridad

- No se suben claves secretas, contraseñas ni ficheros `.env*.local`. La clave `service_role` (*secret key*) de Supabase solo se usa en el servidor, para borrar ficheros de Storage que el usuario ya no puede ver (el cron diario y la limpieza al vaciar o borrar una sala). Nunca llega al navegador.
- Las claves de servicios externos, como la de Jamendo o el secreto de LiveKit, solo se leen en el servidor y no llevan el prefijo `NEXT_PUBLIC_`.
- La protección de los datos se apoya en las políticas de **Row Level Security** de Supabase, no en esconder la clave pública.
- El rol de un usuario no se puede cambiar desde el cliente: aprobar o rechazar una solicitud de profesor lo hacen las funciones `aprobar_solicitud_profesor` y `rechazar_solicitud_profesor`, que comprueban que quien llama es administrador.
- Si una clave llega al repositorio por error, hay que regenerarla en el servicio correspondiente y avisar al equipo.

---

Proyecto académico de la asignatura Sistemas y Tecnologías Web, Universidad de La Laguna.
