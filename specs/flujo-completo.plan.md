# StudySync — plan de tests E2E del flujo completo

## Visión general

StudySync es una webapp de salas de estudio para la ULL. El flujo principal es: el estudiante
inicia sesión, crea (o encuentra) una sala, entra y estudia con el temporizador Pomodoro, el chat,
la pizarra y los ficheros compartidos, sale viendo el resumen de la sesión (XP, tiempo) y consulta
su historial, sus logros y su perfil. Hay además ajustes locales, amistades y un panel de admin.

Todos los escenarios parten del **seed** `e2e/seed.spec.ts`: usuario de pruebas con sesión
(storageState de `global-setup.ts`) en la página principal. Los specs de acceso parten sin sesión.

Restricciones del entorno que marcan el diseño:

- Hay **un único usuario de pruebas** y en local los tests van contra el Supabase real del
  proyecto. Las salas que se crean se cierran solas al salir el último participante, y los
  ficheros subidos se borran en el propio test.
- Todo lo que entra en salas va en un mismo fichero en serie (`sala-*.spec.ts` en modo `default`)
  para que el mismo usuario no esté en dos salas a la vez.
- El registro necesita el código OTP que llega por correo, así que solo se prueba la validación
  del paso 1 (no se envía el formulario: crearía cuentas reales y mandaría correos).
- Voz (LiveKit) y música (Jamendo) dependen de servicios externos que el CI no tiene: no se prueban.
- En CI el usuario es nuevo (sin rol admin): el test del panel de admin se salta si no hay enlace.

## Escenarios

### 1. Acceso (ya cubiertos)

**Seed:** sin sesión — `e2e/login.spec.ts`, `e2e/cerrar-sesion.spec.ts`

Formulario de login, validaciones, credenciales incorrectas, rutas protegidas, cierre de sesión.

### 2. Registro y recuperación

**Seed:** sin sesión — **File:** `e2e/registro.spec.ts`

#### 2.1. el-registro-valida-los-campos-del-paso-1
  1. Abrir /login y pulsar «Crear cuenta»
    - expect: heading «Crea tu cuenta»
  2. Escribir un correo que no es de la ULL y una contraseña corta
    - expect: se muestran los errores de cada campo y no se puede continuar

#### 2.2. la-recuperacion-de-contrasena-se-abre-y-vuelve
  1. Pulsar «¿Olvidaste tu contraseña?»
    - expect: formulario de recuperación con el campo de correo
  2. Volver al inicio de sesión
    - expect: heading «Bienvenido de nuevo»

### 3. Ciclo de vida de una sala (flujo principal)

**Seed:** `e2e/seed.spec.ts` — **File:** `e2e/sala-flujo.spec.ts` (en serie)

#### 3.1. crear-sala-valida-el-formulario
  1. Pulsar «Crear sala» y enviar el formulario vacío
    - expect: «El nombre necesita al menos 3 caracteres.» y «Elige una asignatura.»
    - expect: la asignatura está desactivada hasta elegir grado
  2. Elegir un grado
    - expect: la asignatura se habilita con las asignaturas del grado
  3. Pulsar el preset «Intenso (50/10/20)»
    - expect: Estudio 50, Desc. corto 10, Desc. largo 20

#### 3.2. flujo-completo-de-una-sesion-de-estudio
  1. Crear una sala pública con nombre único (Ingeniería Informática / Álgebra)
    - expect: se entra en /sala/<id> con el nombre como heading y «1/10» participantes
  2. Escribir un mensaje en el chat y pulsar Enter
    - expect: aparece en «Mensajes del chat» como «Tú»
  3. Iniciar el Pomodoro
    - expect: aparece «Pausar» y el tiempo baja de 25:00
  4. Pausar y «Saltar fase»
    - expect: fase «Descanso corto» con 05:00
  5. Subir un .txt
    - expect: alerta «Formato no permitido…»
  6. Subir un PNG
    - expect: «1 archivo» y el fichero en la lista
  7. Eliminar el fichero
    - expect: «0 archivos»
  8. Pulsar «Salir»
    - expect: modal «¡Buena sesión, …!» con «Has salido de <sala>» y XP
  9. Pulsar «Ver historial»
    - expect: /history con «Historial de estudio»

#### 3.3. sala-publica-aparece-en-explorar-y-en-el-inicio
  1. Crear una sala pública y, en otra pestaña, abrir /explore-rooms
    - expect: buscar su nombre la muestra como «Pública»
  2. Buscar un texto que no existe
    - expect: «No hay salas disponibles»
  3. Salir de la sala
    - expect: la sala ya no aparece en Explorar

#### 3.4. sala-privada-con-codigo-de-acceso
  1. Crear una sala privada con contraseña
    - expect: el creador ve el «Código:» de 7 caracteres
  2. En otra pestaña, «Unirse con código» con un código erróneo
    - expect: «Código inválido o sala no disponible»
  3. Unirse con el código correcto
    - expect: se entra en la misma sala
  4. Buscarla en Explorar
    - expect: no aparece (Explorar solo lista salas públicas)

### 4. Estadísticas: historial, logros y perfil

**Seed:** `e2e/seed.spec.ts` — **File:** `e2e/estadisticas.spec.ts`

#### 4.1. el-inicio-muestra-las-estadisticas
  - expect: «Horas esta semana», «Racha de estudio», «Pomodoros completados», «Ver todas →» lleva a Explorar
#### 4.2. el-historial-cambia-de-periodo
  - expect: Semana / Mes / Cuatrimestre y periodo anterior/siguiente; «Sesiones recientes»
#### 4.3. los-logros-se-filtran-por-estado
  - expect: los filtros «Todos / Desbloqueados / En progreso / Bloqueados» cuadran con su contador
#### 4.4. el-perfil-muestra-al-usuario
  - expect: heading con el nombre, «@usuario», «Actividad de estudio», «Editar perfil»

### 5. Social

**Seed:** `e2e/seed.spec.ts` — **File:** `e2e/social.spec.ts`

#### 5.1. invitar-a-un-usuario-que-no-existe
  1. Menú de usuario → «Invitar a amigos»
    - expect: diálogo «Añadir amigo» con «Enviar solicitud» desactivado
  2. Escribir un usuario inexistente y enviar
    - expect: «No existe ningún usuario con el nombre "@…"»
#### 5.2. no-se-puede-invitar-a-uno-mismo
  - expect: «No puedes enviarte una solicitud de amistad a ti mismo.»
#### 5.3. el-menu-lleva-al-perfil-y-a-ajustes

### 6. Ajustes

**Seed:** `e2e/seed.spec.ts` — **File:** `e2e/ajustes.spec.ts`

#### 6.1. la-barra-lateral-navega-por-las-secciones
#### 6.2. los-interruptores-se-guardan-al-recargar
  1. Cambiar «Modo concentración» y recargar
    - expect: conserva el valor
#### 6.3. el-tema-oscuro-se-aplica-y-se-conserva
#### 6.4. guardar-cambios-solo-se-activa-al-editar-el-nombre

### 7. Administración

**Seed:** `e2e/seed.spec.ts` — **File:** `e2e/admin.spec.ts`

#### 7.1. el-panel-de-admin-filtra-solicitudes (solo si el usuario es admin)
