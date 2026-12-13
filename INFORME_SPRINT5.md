## 1. Análisis de calidad de código

### 1.1 SonarCloud

La calidad del código de StudySync se analiza con SonarCloud, la versión en la nube de SonarQube. Está conectado al repositorio `SyTW2627/E10_StudySync` mediante la aplicación de GitHub de SonarCloud y usa el **análisis automático**: SonarCloud analiza el repositorio cada vez que hay un *push* o una *pull request*, sin necesidad de instalar ni ejecutar ningún escáner.

La configuración del análisis está en el fichero `.sonarcloud.properties`, en la raíz del repositorio:

```properties
sonar.sources=src
sonar.tests=tests
sonar.cpd.exclusions=tests/**
```

- `sonar.sources=src`: solo se analiza como código de la aplicación la carpeta `src/` (rutas de Next.js, componentes, Server Actions y librerías). Las migraciones, la configuración y los ficheros generados no cuentan.
- `sonar.tests=tests`: la carpeta `tests/` se marca como código de pruebas. Así SonarCloud no aplica a los tests las mismas reglas que al código de producción.
- `sonar.cpd.exclusions=tests/**`: los tests no cuentan para la detección de código duplicado. Los tests repiten a propósito mucha estructura, como los *mocks* de Supabase y la preparación de cada caso, y si contaran inflarían el porcentaje de duplicación sin que eso indique un problema real.

En cada análisis SonarCloud informa de:

- **Bugs**: errores que pueden hacer que el código falle.
- **Vulnerabilidades** y **Security Hotspots**: código sensible para la seguridad que hay que revisar.
- **Code smells**: problemas de mantenibilidad.
- **Duplicación** de código.

Con todo ello aplica una *Quality Gate* que indica si el código cumple los mínimos de calidad. Los resultados se ven en el panel del proyecto en SonarCloud y en cada *pull request*, donde aparece el resultado de la *Quality Gate* sobre el código nuevo.

> [Completar con los datos del panel de SonarCloud: estado de la Quality Gate y número de bugs, vulnerabilidades, code smells y % de duplicación del último análisis de `develop`.]

### 1.2 Integración con GitHub Actions

La integración continua está en el workflow `.github/workflows/ci.yml`. Se ejecuta en cada *pull request* y en cada *push* a las ramas `develop` y `main`, y también se puede lanzar a mano (`workflow_dispatch`). Si llega un *push* nuevo a la misma rama, se cancela la ejecución anterior para no gastar tiempo en código que ya no es el último. El workflow tiene tres *jobs*:

| Job | Qué hace | ¿Bloquea? |
| --- | --- | --- |
| **Tests y cobertura** | Instala las dependencias con `npm ci`, ejecuta `npm run test:coverage` (Vitest con cobertura V8), envía el informe `lcov.info` a Coveralls y guarda la carpeta `coverage/` como artefacto durante 14 días | Sí |
| **Lint, tipos y build** | Ejecuta ESLint, `tsc --noEmit` y `next build` | No, de momento solo informa (`continue-on-error`) |
| **E2E (Playwright)** | Levanta un Supabase local en el propio *runner* con todas las migraciones y el *seed*, crea un usuario de pruebas y ejecuta los tests de extremo a extremo con Playwright. Guarda el informe de Playwright como artefacto | Sí |

El job de tests es el que garantiza la calidad mínima. Los umbrales de cobertura están en `vitest.config.mts`: un **90 %** de sentencias, ramas, funciones y líneas. Si la cobertura baja de ese valor, `npm run test:coverage` termina con error y el CI se pone en rojo, así que no se puede integrar código que reduzca la cobertura por debajo del mínimo. Para que la cifra sea honesta, la cobertura se mide sobre **todos** los ficheros de `src/`, también los que ningún test importa (cuentan con un 0 %). Solo se excluyen:

- los tipos generados por la CLI de Supabase;
- los componentes de shadcn/ui, que son código de terceros;
- las páginas y *layouts* de Next.js, que se cubren con los tests de Playwright.

El job de lint, tipos y build se dejó como informativo mientras se corregían los errores de lint que ya existían. Cada paso se marca en rojo en el resumen, pero no hace fallar el workflow. Cuando estén en verde se quitará `continue-on-error` para que también sean bloqueantes.

SonarCloud no se ejecuta dentro de GitHub Actions: funciona con el análisis automático descrito en el apartado anterior, que se lanza a la vez que el workflow en cada *push* y *pull request*. El job de tests guarda el informe `lcov.info` como artefacto para poder enviarlo más adelante a otras herramientas de análisis.

### 1.3 Coveralls

La cobertura de los tests se publica en Coveralls, que guarda el histórico de cada build y muestra cómo cambia la cobertura en cada *pull request*. El README del repositorio incluye la insignia de Coveralls de la rama `develop`, junto a la del CI, para que el porcentaje actual se vea de un vistazo.

El envío se hace desde el job de **Tests y cobertura**, con la acción oficial `coverallsapp/github-action@v2`, justo después de `npm run test:coverage`:

```yaml
- name: Subir cobertura a Coveralls
  if: always() && hashFiles('coverage/lcov.info') != ''
  continue-on-error: true
  uses: coverallsapp/github-action@v2
  with:
    file: coverage/lcov.info
    github-token: ${{ secrets.COVERALLS_REPO_TOKEN }}
```

- **Formato del informe:** Vitest genera la cobertura en formato `lcov` (configurado en `reporter: ['text', 'html', 'lcov']` de `vitest.config.mts`), que es el que lee Coveralls.
- **Token:** el *repo token* de Coveralls se guarda como secreto del repositorio (`COVERALLS_REPO_TOKEN`) y nunca aparece en el código. La acción lo recibe por `github-token`.
- **`if: always()`:** el informe se sube también cuando la cobertura no llega al 90 %, porque justo entonces interesa ver en Coveralls qué ficheros han bajado. La condición `hashFiles(...)` evita intentarlo si los tests ni siquiera llegaron a ejecutarse.
- **`continue-on-error: true`:** un fallo del servicio de Coveralls no debe poner en rojo el CI. Lo que decide si el código es válido son los tests y el umbral de Vitest, no el servicio externo.

En el momento de redactar este informe la suite tiene 82 ficheros de test y 832 tests, con una cobertura del 98,2 % de sentencias, 94,6 % de ramas, 98,8 % de funciones y 99,3 % de líneas.

## 2. Sprint Backlog

A continuación se documenta cada tarea del Sprint 5:

### SCRUM-70 Configurar SonarCloud

Por un lado, se dio de alta el proyecto en SonarCloud dentro de la organización del repositorio y se activó el análisis automático a través de la aplicación de GitHub de SonarCloud. Por otro, se añadió al repositorio el fichero `.sonarcloud.properties`, que delimita qué se analiza:

- el código fuente (`src/`);
- el código de pruebas (`tests/`);
- la exclusión de los tests en la detección de duplicados.

Con esto cada *push* y cada *pull request* reciben un análisis de calidad (bugs, vulnerabilidades, *code smells* y duplicación) y el resultado de la *Quality Gate*. Ese resultado sirve de referencia al revisar las *pull requests* antes de integrarlas en `develop`.

### SCRUM-135 Integrar Coveralls

Se integró Coveralls en el workflow de integración continua:

1. Se dio de alta el repositorio en Coveralls.
2. Se guardó su *repo token* como secreto `COVERALLS_REPO_TOKEN` en GitHub.
3. Se añadió al job de **Tests y cobertura** el paso que envía `coverage/lcov.info` con `coverallsapp/github-action@v2`.

El paso se ejecuta aunque la cobertura no llegue al umbral, para poder ver qué ha bajado. No bloquea el CI si el servicio falla.

Además, se añadió al README la insignia de Coveralls de la rama `develop` y una explicación de cómo consultar la cobertura y de dónde se guarda el token. La cobertura sigue estando protegida por el umbral del 90 % de Vitest, que sí bloquea el CI.

### SCRUM-136 Creación de perfiles para la presentación

Se prepararon cuentas de usuario de demostración para enseñar la aplicación en la presentación final sin depender de cuentas personales ni de datos vacíos. Cada perfil cubre uno de los papeles que existen en StudySync, para poder mostrar en directo todas las partes de la aplicación:

- **Alumno:** cuenta con su grado, curso y asignaturas, historial de sesiones de estudio, experiencia (XP), logros desbloqueados y amigos. Con ella se enseñan el inicio con las estadísticas, el historial con la gráfica de horas, los logros, el perfil y los ajustes.
- **Profesor:** cuenta con la verificación de profesor aprobada, para mostrar que sus salas aparecen como verificadas.
- **Administrador:** cuenta con rol `admin`, para enseñar el panel de administración y la aprobación o el rechazo de las solicitudes de profesor.
- **Varios alumnos más:** sirven para entrar a la vez en una misma sala y mostrar las funciones en tiempo real: el Pomodoro sincronizado, el chat, la pizarra colaborativa, los ficheros compartidos, la llamada de voz y las notificaciones de amistad y de "amigo estudiando".

Los perfiles se crearon con el flujo normal de registro, en tres pasos con correo institucional. Después se les dio la actividad necesaria (salas, sesiones, amistades y solicitudes) para que las pantallas tuvieran datos realistas. Las contraseñas no se guardan en el repositorio.

> [Completar: cuántas cuentas se crearon, sus nombres de usuario y en qué entorno (Supabase Cloud de producción o local). Si alguna se creó de otra forma (por ejemplo, dando el rol de administrador desde el panel de Supabase), indicarlo aquí.]

### SCRUM-137 Repaso del responsive

Se revisaron todas las pantallas de la aplicación en tamaños de móvil, tableta y escritorio, y se corrigieron las que se rompían o desbordaban en pantallas estrechas. El trabajo se integró en `develop` con la *pull request* #93 (rama `chore/responsive`): 19 ficheros modificados. Un commit posterior ajustó la cabecera y sus tests. Los cambios usan los puntos de corte de Tailwind (`sm`, `md`, `lg`) siguiendo el enfoque *mobile first*: el diseño base es el de móvil y se amplía en pantallas mayores.

Cambios principales:

- **Cabecera:** en móvil se añadió una segunda barra de navegación (`Navegación móvil`) con desplazamiento horizontal, porque la barra de escritorio se oculta por debajo de `md`. Se ajustaron los márgenes y se oculta en pantallas pequeñas la información secundaria del usuario.
- **Sala de estudio:**
  - Antes ocupaba siempre toda la pantalla en dos columnas. Ahora en móvil se apila en una sola columna: cabecera, pizarra, ficheros y, debajo, Pomodoro, música y chat. Las dos columnas solo se mantienen a partir de `lg`.
  - Se usa `min-h-dvh` para que la altura sea correcta en los navegadores móviles.
  - La pizarra tiene una altura mínima para seguir siendo usable.
  - Los botones de la cabecera reducen su texto en pantallas pequeñas.
- **Ajustes:** el menú lateral pasa a ser una fila de pestañas con desplazamiento horizontal en móvil y tableta, y el contenido ocupa todo el ancho. El menú lateral fijo solo se mantiene en escritorio.
- **Historial:**
  - La gráfica de horas se desplaza horizontalmente en móvil en lugar de aplastarse.
  - Las tarjetas de resumen pasan de una fila a una cuadrícula de una o tres columnas.
  - Los filtros se apilan en vertical.
- **Perfil, inicio, explorar salas y logros:** márgenes más pequeños en móvil, columnas que se apilan (`flex-col` → `lg:flex-row`) y cuadrículas adaptables (`grid-cols-1 sm:grid-cols-2`).
- **Diálogos:** los modales (componente `dialog` de shadcn/ui) tienen ahora una altura máxima con desplazamiento interno, para que no se salgan de la pantalla en móviles.

Además se usaron `min-w-0`, `truncate` y `whitespace-nowrap` para evitar que los textos largos (nombres de salas, asignaturas o etiquetas) desborden sus contenedores. Se actualizaron los tests de la cabecera para comprobar que cada barra de navegación solo se muestra en su tamaño de pantalla.
