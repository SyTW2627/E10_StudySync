# StudySync

Aplicación web de **salas virtuales de estudio** para alumnos de la Universidad de La Laguna (ULL). Se entra a una sala, se estudia en silencio y todos siguen el mismo temporizador Pomodoro, como si «quedaran en la biblioteca».

Proyecto de la asignatura **Sistemas y Tecnologías Web** (grupo E10).

> Estado: en desarrollo. Ahora mismo el proyecto está en la fase de configuración inicial y de modelado de datos.

## Equipo

| Nombre | Rol principal |
| --- | --- |
| Gabriel Martín Broock | Configuración, Supabase y lógica de cliente |
| Saray Liseth González Hernández | Interfaz y experiencia de usuario |
| Pablo Pérez Hernández | Base de datos y servicios de servidor |

## Qué hace

- Registro e inicio de sesión con correo institucional y selección de grado.
- Salas de estudio con asignatura, límite de participantes y privacidad (pública o con contraseña).
- Pomodoro sincronizado en tiempo real: lo controla quien creó la sala y todos lo ven a la vez.
- Chat en directo dentro de la sala.

Previstas después del núcleo: ficheros compartidos, historial de sesiones y logros, favoritos, profesores verificados y panel de administración, música individual, pizarra colaborativa, amigos y notificaciones, y llamada con pantalla compartida.

## Stack

| Capa | Herramienta |
| --- | --- |
| Frontend y rutas | Next.js 16 (App Router) con React 19 y TypeScript |
| Estilos y componentes | Tailwind CSS 4 y shadcn/ui (Base UI, preset Maia) |
| Base de datos, autenticación y tiempo real | Supabase (Postgres, Auth, Storage y Realtime) |
| Calidad de código | ESLint, Prettier, Husky y lint-staged |
| Despliegue | Vercel y Supabase Cloud (previsto) |

## Requisitos

- **Node.js 24** (la versión está fijada en `.nvmrc`).
- **Git**.
- Acceso al proyecto de Supabase del equipo (se pide a un miembro del grupo).

## Puesta en marcha

```bash
git clone https://github.com/SyTW2627/E10_StudySync.git
cd E10_StudySync
git checkout develop
npm install
```

### Variables de entorno

Copia la plantilla y rellena los valores reales:

```bash
cp .env.example .env.local
```

En PowerShell: `Copy-Item .env.example .env.local`.

| Variable | Qué es | Dónde se consigue |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL de la API del proyecto de Supabase | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave pública (*publishable*) | Supabase → Project Settings → API |

`.env.local` no se sube a Git. La clave secreta (`service_role` o *secret key*) no va nunca en el repositorio ni en `.env.example`.

### Arrancar la aplicación

```bash
npm run dev
```

La aplicación queda en <http://localhost:3000>.

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compilación de producción |
| `npm run start` | Sirve la compilación de producción |
| `npm run lint` | Ejecuta ESLint |
| `npm run typecheck` | Comprueba los tipos de TypeScript |

## Estructura del proyecto

```
src/
  app/               Rutas y páginas (App Router)
  components/ui/     Componentes de shadcn/ui
  lib/supabase/      Clientes de Supabase (navegador y servidor)
  lib/utils.ts       Utilidades compartidas
supabase/            Configuración de la CLI y migraciones de la base de datos
public/              Recursos estáticos
.husky/              Hooks de Git (se ejecutan antes de cada commit)
```

## Interfaz

Los componentes de shadcn/ui están en `src/components/ui/`. Los colores y la tipografía se cambian en las variables de `src/app/globals.css`, no editando cada componente. En las pantallas se usan las clases del tema (`bg-primary`, `text-muted-foreground`...) en lugar de colores escritos a mano.

Para añadir un componente nuevo:

```bash
npx shadcn@latest add <componente>
```

Se añade en la rama de la tarea que lo necesita. Si el comando pregunta si sobrescribir `globals.css`, hay que responder que no o revisar antes los cambios con `git diff`.

## Base de datos y Supabase CLI

El esquema de la base de datos se versiona en el repositorio. Los cambios de estructura (tablas, políticas RLS, triggers y funciones) se hacen con **migraciones** y no a mano desde el panel de Supabase.

Cada miembro enlaza su copia del repositorio con el proyecto una sola vez:

```bash
npx supabase login
npx supabase link --project-ref owwzzhjvvrapcytohsux
```

`link` pide la contraseña de la base de datos, que se facilita por un canal privado y nunca se escribe en el repositorio. Para crear una migración:

```bash
npx supabase migration new nombre_de_la_migracion
```

El enlace queda en `supabase/.temp/`, que Git ignora.

## Flujo de trabajo (Git Flow)

| Rama | Uso |
| --- | --- |
| `main` | Entregas. Solo recibe `release/*` y `hotfix/*` |
| `develop` | Integración del día a día. Es la rama por defecto |
| `feature/SCRUM-<n>-<descripcion>` | Una por tarea de Jira. Sale de `develop` |
| `release/iteracion-<n>` | Cierre de cada iteración |
| `hotfix/<descripcion>` | Error urgente sobre `main` |

Reglas:

- Todo entra por **pull request** hacia `develop`, con al menos una revisión.
- Las ramas `feature/*` se fusionan con *Squash and merge*.
- Las ramas `release/*` se fusionan en `main` con *Merge commit* y un tag.
- Antes de abrir un PR se trae `develop` a la rama (`git fetch` y `git merge origin/develop`) para resolver conflictos en local.
- Nadie hace `push` directo a `main` ni a `develop`.

### Commits

Se usa [Conventional Commits](https://www.conventionalcommits.org/es/): `feat:`, `fix:`, `chore:`, `docs:`, `test:`. Por ejemplo: `feat(salas): crear sala`.

Antes de cada commit, Husky ejecuta Prettier y ESLint sobre los ficheros modificados. Si el commit falla, hay que corregir lo que indique el mensaje.

## Planificación

El trabajo se organiza en las iteraciones de la asignatura y en tareas de Jira (`SCRUM-<n>`).

| Iteración | Tema | Cierre |
| --- | --- | --- |
| 0 | Inception | 6 de noviembre de 2026 |
| 1 | Modelos de datos | 13 de noviembre de 2026 |
| 2 | Control de sesión | 20 de noviembre de 2026 |
| 3 | Testing | 27 de noviembre de 2026 |
| 4 | CI/CD | 4 de diciembre de 2026 |
| 5 | Calidad de código con Sonar y Codecov | 11 de diciembre de 2026 |

## Seguridad

- No se suben claves secretas, contraseñas ni ficheros `.env.local`.
- Si una clave llega al repositorio por error, hay que regenerarla en Supabase y avisar al equipo.
- La seguridad de los datos se apoya en las políticas de Row Level Security (RLS) de Supabase, no en esconder la clave pública.