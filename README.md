# KineConTacto · Frontend

Frontend de KineConTacto (SaaS de seguimiento de rehabilitación kinesiológica). Contiene **dos aplicaciones en un mismo proyecto**:

| Aplicación | Ruta base | Pensada para |
| --- | --- | --- |
| Portal del kinesiólogo | `/kinesiologo` | Escritorio, tablet y móvil |
| PWA del paciente | `/paciente` | Teléfono móvil |

El panel de administrador de la plataforma es un software aparte y **no** forma parte de este proyecto.

**Madurez objetivo: TRL 6–7** (prototipo validado en entorno relevante). Por eso la interfaz no incluye atajos ni textos de desarrollo: el acceso se hace como en producción. Los datos siguen siendo simulados hasta que exista el backend; la capa de servicios está lista para cambiarlos por la API REST.

## Ejecutar

```bash
npm install
cp .env.example .env     # opcional: los valores por defecto ya usan datos simulados
npm run dev              # http://localhost:5173
```

`npm install` también prepara el seguimiento de movimiento por cámara: copia los archivos WASM de MediaPipe a `public/mediapipe/wasm` y descarga **una vez** el modelo de pose (~6 MB) a `public/mediapipe/models` (ver `scripts/setup-vision-assets.mjs`). Si no hay red durante la instalación, no falla: reintenta con `npm run setup:vision`. Esos archivos no se suben a git.

Otros comandos: `npm run typecheck`, `npm run build`, `npm run preview`, `npm run setup:vision`.

## Estado: Fase 3 (en curso) · Portal del kinesiólogo

Hecho hasta ahora: **ficha clínica del paciente**, **revisión de videos**, **plan terapéutico con catálogo de ejercicios**, **alertas** y **chat seguro con el paciente** (ver abajo). Siguen: informes, soporte y suscripción.

### Ficha clínica del paciente (`/kinesiologo/pacientes/:id`)

Se abre con el botón **Abrir ficha** de cada paciente en la lista. Cubre lo que pide RF-K03 y se organiza en tres pestañas (la pestaña queda en la dirección, `?tab=`):

- **Resumen**: riesgo de abandono *con los factores que lo originan*, estado terapéutico, adherencia semanal, avance del plan, último dolor (NRS) y su tendencia, días de inactividad y videos pendientes; antecedentes y diagnóstico (motivo de derivación, hombro afectado, contacto), plan vigente, precauciones y objetivos terapéuticos.
- **Evolución**: gráfico del dolor (NRS 0–10, con umbral de dolor intenso), adherencia por semana e historial de sesiones (estado, dolor, dificultad, observaciones).
- **Videos y comentarios**: videos de ejecución con su estado de revisión (cada uno abre su pantalla de revisión) y comentarios e indicaciones del profesional.

En el encabezado está el botón **Plan terapéutico** (`…/plan`). El **catálogo de ejercicios** se abrirá desde dentro del plan, así que ya no tiene botón ni ruta propios. Ni el plan ni el catálogo están en el menú lateral.

### Plan terapéutico y catálogo (`/kinesiologo/pacientes/:id/plan`)

Se abre con el botón **Plan terapéutico** de la ficha. Dos columnas (en el celular, una bajo la otra):

- **Izquierda, "Datos del plan"**: nombre, objetivo general, fecha de inicio y duración (10 sesiones, estructura fija). Si el paciente tiene precauciones, aparecen a la vista. Debajo, **Ejercicios seleccionados**: cada uno con series, repeticiones, días por semana (1 a 7) y la **meta del movimiento** (° o cm, es la que usa la cámara del paciente para evaluar cada repetición), más el botón para quitarlo. Se guarda con **Guardar plan terapéutico**; cada guardado crea una versión nueva.
- **Derecha, "Catálogo de hombro"** (biblioteca integrada): arriba **Recomendados para este paciente** (hasta 3, cada uno con la razón de la sugerencia) y debajo **Otros ejercicios**. Cada tarjeta tiene su ilustración (o el video, si existe), categoría, intensidad y el botón **Agregar al plan** (pasa a "Agregado").
- **Sugerencias**: reglas simples y visibles — etapa del plan (inicial o fortalecimiento), dolor reciente (con dolor 6 o más solo intensidad baja; 4 o 5, hasta media) y qué le falta al plan (por ejemplo, control escapular). Se calculan con el plan *guardado*, así no se mueven mientras editas. Son un punto de partida: la indicación es del profesional.
- **Videos de demostración**: personas reales haciendo el ejercicio bien. Están cargados los 5 ejercicios del catálogo (`src/assets/catalogo/<ejercicio>.mp4` y su portada `.jpg`); para cambiar uno, reemplaza el archivo con el mismo nombre (guía en el `LEEME.md` de esa carpeta). Con video, la tarjeta muestra la portada, un botón **Ver demostración** y, en el diálogo, el video con las instrucciones escritas al lado. Sin video se muestra la ilustración.
- **Cambios sin guardar**: si sales (Cancelar, Volver, menú o botón Atrás) aparece "¿Salir sin guardar?".
- **Validación**: el formulario y el servidor (simulado) validan lo mismo; si algo falla, el foco va al primer campo con error.
- **Coherencia**: lo que guardas es lo que ve el paciente. La ficha (versión, ejercicios, frecuencia), la rutina del paciente de prueba (`paciente@kinecontacto.demo` es PAC-001) y su resumen salen del mismo plan. Los ejercicios del plan son los que la cámara sabe seguir; lo ya realizado sigue contando aunque cambies el orden del plan.

### Alertas (`/kinesiologo/alertas`) y chat (`/kinesiologo/chat`, `/paciente/chat`)

Diseño completo (arquitectura, modelo de datos, endpoints, flujos y puntos por confirmar con clínica, legal y seguridad): [`docs/CHAT_Y_ALERTAS.md`](docs/CHAT_Y_ALERTAS.md).

- **Alertas**: la bandeja muestra paciente, tipo de riesgo, fecha y período evaluado, con filtros por estado y tipo. En el detalle el kinesiólogo documenta (mensaje, control, derivación, nota) o cambia el estado (posponer, escalar, resolver); posponer, escalar y resolver **exigen un motivo**. Todo queda en un historial que no se borra (quién, cuándo, estado anterior y nuevo).
- **Chat**: un chat por paciente asignado, con texto y mensajes de voz (vista previa y envío explícito). Antes del primer uso se muestra un **aviso de privacidad obligatorio** (se puede releer con el ícono de escudo). El kinesiólogo ve la lista de sus pacientes con *Sin mensajes / Nuevo mensaje / Alerta de dolor / Última actividad*; no puede iniciar chats con pacientes que no tiene asignados.
- **Desde Mi progreso al chat**: lo que el paciente envía con «Reportar molestia» llega solo al chat como tarjeta «Alerta automática» (con su texto original, nivel de dolor, ejercicio y hora exacta) y crea la alerta del kinesiólogo. Un dolor alto queda pendiente hasta que el kinesiólogo abre la conversación y se conserva en el historial. Con dolor crítico o síntomas de alarma se recomienda contactar de inmediato / urgencias; **no hay respuestas médicas automáticas**.
- **Provisional**: umbrales de dolor (alto ≥ 7, crítico ≥ 9) y palabras de alarma en `src/lib/pain.ts`, número de emergencia en `src/features/chat/emergency.ts` y texto del aviso en `src/features/chat/privacy.ts` (requiere revisión legal).
- **Simulado**: el chat se actualiza por sondeo cada 6 s (con backend: WebSocket/SSE) y los mensajes, audios y alertas viven en memoria (se pierden al recargar; entra como kinesiólogo en la misma pestaña).

### Revisión de videos (`/kinesiologo/videos`)

- **Cola** (`/kinesiologo/videos`, opción "Videos por revisar" del menú): tarjetas con portada, ejercicio, paciente y estado, en dos pestañas: *Pendientes* (el que lleva más tiempo esperando, primero) e *Historial*.
- **Pantalla de revisión** (`/kinesiologo/videos/:videoId`), pensada como un reproductor de YouTube: el video arriba con velocidad normal y lenta (0,25×, 0,5×, 1,5×); debajo, el nombre del ejercicio, el paciente (con enlace a su ficha), su estado y la nota que dejó el paciente; luego tu decisión (**Marcar como revisado** o **Pedir nueva grabación**, que exige explicar qué corregir) y los **comentarios**. Cada comentario puede apuntar a un segundo del video ("Añadir el momento actual"); al pulsar la marca de tiempo el video salta a ese punto. En la columna derecha, los otros videos del mismo paciente. Al terminar una revisión aparece el acceso al siguiente video pendiente.
- Desde la ficha (pestaña *Videos y comentarios*) cada video abre esta pantalla y el enlace "Volver" regresa a la ficha.
- Revisar un video actualiza todo lo que lo muestra: la cola, la ficha del paciente (videos pendientes y riesgo) y su propio estado.
- **Videos de prueba**: los videos de muestra de los pacientes simulados reutilizan los videos de demostración del catálogo (el del ejercicio que corresponde) y su análisis automático se reparte a lo largo de la duración de cada video. Son solo de prueba.
- **Video grabado por el paciente**: si el paciente graba un ejercicio y elige enviar el video, el kinesiólogo lo ve en su cola y en la ficha, con la miniatura y el análisis del dispositivo. En esta versión de prueba los datos viven en la memoria de la pestaña: hay que entrar como kinesiólogo **en la misma pestaña** (cerrando sesión y entrando de nuevo), y al recargar la página (F5) se pierde. Con la API real el video se guarda en el servidor y se ve desde cualquier dispositivo.
- **Datos simulados**: todos los videos usan un clip de ejemplo (`public/mock/ejecucion.mp4` y `ejecucion.jpg`) en lugar de la grabación real del paciente. Las revisiones y comentarios nuevos viven en memoria y se pierden al recargar la página.

Los datos simulados salen de las sesiones registradas (adherencia, inactividad, dolor y riesgo se calculan, no se escriben a mano) y el inicio del paciente `paciente@kinecontacto.demo` se construye con **la misma ficha** que ve el kinesiólogo, así que ambos siempre coinciden.

## Seguimiento de ejercicios por cámara (paciente) y análisis automático (kinesiólogo)

**Paciente** (`/paciente/rutina` → **Comenzar ejercicio** → `/paciente/rutina/:id`). Al entrar al siguiente ejercicio de su plan, la cámara es **obligatoria** (no hay opción de continuar sin ella):

1. **Introducción**: cómo se hace el ejercicio, cómo ubicar el teléfono y por qué se usa la cámara. El permiso del navegador solo se pide al pulsar **Activar la cámara y comenzar**. Si se bloquea o no hay cámara, la pantalla explica cómo activarla y permite reintentar.
2. **Preparación**: el cuerpo debe verse completo y la persona quedarse quieta en la posición de partida (se mide su referencia personal). Mensajes en vivo si falta algo ("Acércate un poco", "Baja el brazo a tu costado para empezar").
3. **Cuenta 3-2-1** y comienzo de la grabación (solo video, sin audio).
4. **Ejercicio**: esqueleto sobre la imagen, barra de avance hacia el objetivo, serie y repeticiones, y correcciones en tiempo real (tronco inclinado, hombro elevado, codo flexionado o despegado, plano incorrecto, movimiento muy rápido). Descanso automático entre series.
5. **Resumen**: resultado, dolor al terminar (NRS 0–10, obligatorio), dificultad, nota opcional y el video. El paciente decide **Guardar y enviar el video** o **Guardar sin enviar el video**.

**Kinesiólogo**: en la revisión de cada video aparece **Análisis automático** (repeticiones detectadas frente a indicadas, cuántas llegaron al objetivo, máximo y promedio, gráfico del movimiento con la línea del objetivo, lista de momentos a revisar que saltan al segundo del video y detalle por repetición). La cola y la ficha muestran una insignia con el resultado. Siempre se indica que es un apoyo y no reemplaza el criterio clínico.

**Cómo funciona** (`src/features/vision/`):

- `poseEngine.ts`: MediaPipe `PoseLandmarker` (`@mediapipe/tasks-vision`), basado en `pose_mediapipe.py` del prototipo. GPU con respaldo en CPU. WASM y modelo se sirven desde el propio sitio.
- `exercises.ts`: reglas de cada ejercicio (rotación externa, elevación lateral, elevación frontal, péndulo de Codman, retracción escapular): qué se mide, objetivo por defecto y compensaciones.
- `analyzer.ts`: lógica **pura** (sin MediaPipe ni navegador): calibración de la postura de partida, suavizado, máquina de estados por repetición, compensaciones con tiempo mínimo de persistencia y resultado final. Es probable con esqueletos sintéticos.
- `recorder.ts` / `drawing.ts` y `useCamera` (en `features/paciente/hooks`): grabación (MediaRecorder; las pausas no quedan en el archivo) y dibujo.

**Privacidad**: el seguimiento se calcula **en el dispositivo del paciente**; los cuadros de la cámara no salen de él. Solo se envía el video si el paciente lo decide, junto con el análisis calculado.

**Requisitos y límites importantes**

- La cámara solo funciona en **HTTPS o `localhost`**. En producción, la cabecera `Permissions-Policy` debe permitirla: `camera=(self)`.
- Los **umbrales son provisionales y no están validados clínicamente** (ver comentarios en `exercises.ts`). Con una sola cámara frontal la profundidad (adelante/atrás) es poco fiable: elevación frontal y rotaciones tienen precisión media, y la **retracción escapular** baja (se avisa al paciente).
- El análisis del cliente es **apoyo a la decisión**: el servidor no debe tratarlo como un dato clínico verificado ni usarlo para decidir alertas sin revisión.
- Este módulo se probó con esqueletos sintéticos y con el compilador de TypeScript; el flujo con cámara real debe probarse en un dispositivo.

**Datos simulados**: un video enviado por el paciente de prueba aparece de inmediato en la cola y en la ficha del kinesiólogo (con su análisis); la sesión suma al avance del plan y al registro de dolor. Los demás videos usan el clip de ejemplo con un análisis simulado coherente con él. Todo vive en memoria.

## Fase 2 · Autenticación y navegación (completada)

Incluye (además de la base de la Fase 1):

- **Inicio de sesión** sin botones de prueba, con bloqueo temporal en pantalla tras 5 intentos fallidos.
- **Recuperar contraseña** (`/recuperar-contrasena`) y **crear contraseña nueva** (`/restablecer-contrasena?token=…`) con validación y lista de requisitos.
- **Rutas protegidas por rol**: sin sesión → login (y al entrar vuelves donde ibas); rol incorrecto → "Acceso denegado".
- **Cierre de sesión** que vacía la caché de datos.
- **Sesión expirada**: cualquier respuesta 401 cierra la sesión y avisa en el login.
- **Cierre por inactividad**: aviso 1 minuto antes (diálogo accesible con "Continuar sesión") y cierre automático (`VITE_IDLE_TIMEOUT_MINUTES`, 15 por defecto).
- **Restauración de sesión** al recargar (F5), sin parpadeos hacia el login.
- **Inicio del kinesiólogo = lista de pacientes** con buscador (nombre o RUT), botón **Filtros** que despliega los filtros por estado (activo, inactivo, dado de alta), sexo, rango de edad y rango de fechas de última o próxima cita; orden por nombre A–Z/Z–A, edad y fecha de cita.
- **Inicio del paciente = métricas de su tratamiento**: avance del plan (anillo %), cumplimiento semanal, último dolor (NRS), próxima revisión y metas. **Sin chat en el inicio**: el chat vive en su propia sección (hoy "En construcción").

Las demás pantallas muestran un marcador "En construcción · Fase N" (incluido el **chat kinesiólogo ↔ paciente**, presente en la navegación de ambos roles).

### Cuentas simuladas (datos ficticios; solo con `VITE_USE_MOCKS=true`)

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Kinesiólogo/a | `kinesiologo@kinecontacto.demo` | `Demo123!` |
| Paciente | `paciente@kinecontacto.demo` | `Demo123!` |

Con la API real estas cuentas no existen ni se cargan.

### Cómo probar

1. Entra como paciente → `/paciente`: anillo de avance (4 de 10 sesiones = 40 %), cumplimiento semanal, último dolor, próxima revisión y metas. No hay chat en el inicio.
2. Cierra sesión (☰ → Cerrar sesión): vuelves al login con el aviso "Cerraste sesión".
3. Entra como kinesiólogo/a → `/kinesiologo`: lista de 14 pacientes. Prueba:
   - buscar `josefina`, `maria` (ignora tildes) o un RUT como `18.234.567` (con o sin puntos);
   - estado "Dado de alta", sexo, edad 30–40, "Próxima cita" con un rango de fechas;
   - cambiar el orden; "Limpiar filtros"; un rango inválido (edad mín. 50, máx. 20) muestra el error y conserva el último resultado;
   - junto al buscador está el botón **Filtros**: al pulsarlo se despliegan estado, sexo, edad y fechas (el botón muestra cuántos filtros hay activos); en pantalla angosta la tabla pasa a tarjetas.
4. Recarga la página (F5): la sesión se conserva.
5. Con sesión de paciente abre `/kinesiologo` (y al revés) → **Acceso denegado**.
6. Sin sesión abre `/kinesiologo/alertas` → login; al ingresar vuelves a esa ruta.
7. Prueba 5 contraseñas incorrectas → bloqueo temporal de 30 s.
8. Recuperar contraseña: "¿Olvidaste tu contraseña?" → cualquier correo válido muestra la misma confirmación (no revela si existe). En modo simulado no se envía correo: abre `/restablecer-contrasena?token=demo` para crear la contraseña, y `/restablecer-contrasena?token=expirado` (o sin token) para ver el enlace vencido.
9. Inactividad: con `VITE_IDLE_TIMEOUT_MINUTES=1` en `.env` (reinicia `npm run dev`), espera sin tocar nada: a los 30 s aparece el aviso con cuenta regresiva y luego se cierra la sesión.
10. Sesión expirada: con la sesión iniciada, borra la clave `kc.mock.session` en DevTools → Application → Session Storage y luego cambia un filtro de la lista (o recarga los datos) → vuelves al login con "Tu sesión expiró".
11. Navega solo con teclado: Tab, "Saltar al contenido", Esc cierra menú y diálogos.
12. Ficha: en la lista pulsa **Abrir ficha** (por ejemplo, en Diego Fuentes: riesgo alto con sus dos factores; en Rodrigo Henríquez: inactivo hace 42 días; en Marcela Opazo: dada de alta, el riesgo "no aplica"). Recorre las pestañas con el ratón y con las flechas del teclado; pasa el ratón o el foco por los puntos del gráfico de dolor; prueba el botón Plan terapéutico y el regreso a la ficha; abre `/kinesiologo/pacientes/PAC-999` → "No encontramos a este paciente".
13. Videos: abre **Videos por revisar** y entra a uno pendiente (el de Diego Fuentes lleva más tiempo). Prueba el video a velocidad lenta; escribe un comentario con "Añadir el momento actual" y pulsa su marca de tiempo; marca un video como revisado y comprueba que baja el contador de pendientes y cambia en la ficha del paciente; en otro, pide una nueva grabación (el mensaje es obligatorio). Abre un video desde la ficha y usa "Volver a la ficha". Abre `/kinesiologo/videos/VID-X` → "No encontramos este video".
14. Ejercicio por cámara (paciente): entra con `paciente@kinecontacto.demo` → **Ir a mi rutina de hoy** → **Comenzar ejercicio** → **Activar la cámara y comenzar** (prueba también bloquear el permiso: debe mostrar cómo activarlo y dejarte reintentar) → colócate de frente, con el cuerpo completo → cuenta 3-2-1 → haz las repeticiones → resumen: elige el dolor y la dificultad y envía el video. Luego entra como kinesiólogo → **Videos por revisar**: aparece tu video con su **Análisis automático**; pulsa un momento de la lista o el gráfico para saltar a ese segundo. Requiere cámara y `localhost` o HTTPS.
15. Chat y alertas: entra como paciente → **Chat** → acepta el aviso y escribe (también prueba un mensaje de voz: grabar, escuchar, enviar o cancelar). Ve a **Mi progreso** → **Reportar molestia** con dolor 8 y un texto: aparece en el chat como «Alerta automática»; con dolor 9 o más, o escribiendo «dolor en el pecho», se muestra la recomendación de contacto inmediato. Sin cerrar la pestaña, cierra sesión y entra como kinesiólogo → **Chat** (acepta el aviso): el paciente aparece arriba con «Alerta de dolor»; al abrirlo la alerta pasa a *Revisada*. En **Alertas** abre una y prueba resolver/posponer/escalar sin motivo (error) y con motivo (queda en el historial).
16. Biblioteca de componentes en `http://localhost:5173/dev/componentes` (solo desarrollo).

## Estructura

```
src/
├─ app/            App.tsx (proveedores), queryClient.ts
├─ components/
│  ├─ ui/          Button, ButtonLink, Badge, Alert, Card, MetricCard, TextField, TextArea, PasswordField, SelectField,
│  │               Dialog, Tabs, StateViews, Progress, Avatar, Logo, EmergencyNotice
│  ├─ clinical/    GoalList (metas con su avance, compartida por paciente y kinesiólogo)
│  └─ layout/      Drawer, NavList, SidebarContent
├─ features/
│  ├─ auth/        LoginPage, ForgotPasswordPage, ResetPasswordPage, authStore (Zustand), session,
│  │               SessionBootstrap, SessionManager, useIdleTimeout, useLogout, validation
│  ├─ kinesiologo/ pages/ (PacientesPage, FichaPacientePage, FichaSeccionPage, VideosPorRevisarPage, RevisionVideoPage, ChatsPage, AlertasPage, AlertaDetallePage), components/ (filtros, lista, ficha/…, video/…), alerts/ (formulario, historial, validación), hooks/usePatientFilters
│  ├─ paciente/    pages/ (InicioPage, RutinaPage, EjercicioPage), components/ (PainScale, exercise/…), hooks/useCamera
│  ├─ chat/        privacy, emergency, hooks, useVoiceRecorder, components/ (ConversationView, MessageList, Composer, AudioPlayer, PrivacyNotice, EmergencyButton)
│  ├─ vision/      poseEngine, analyzer, exercises, geometry, landmarks, drawing, recorder (seguimiento de movimiento)
│  └─ shared/      pages/ (AccessDenied, NotFound, ComingSoon, ComponentShowcase)
├─ hooks/          useDocumentTitle, useDebouncedValue, useModalBehavior
├─ layouts/        AuthLayout, KinesiologoLayout, PacienteLayout
├─ lib/            cn, env, format, rut, pain
├─ routes/         paths, navigation, RequireRole, RootRedirect, index (router)
├─ services/       http, authService, patientService, treatmentService, videoService, routineService, mock/ (datos simulados, incl. patientRecords)
├─ styles/         index.css (tokens de diseño)
└─ types/          index, patient, treatment, clinical
```

## Capa de servicios y paso a la API real

Las pantallas nunca llaman a `fetch` ni a los datos simulados: usan `authService`, `patientService`, `planService` y `treatmentService`. Con `VITE_USE_MOCKS=false` esos servicios llaman a la API REST definida en `VITE_API_BASE_URL`. Contrato esperado por el frontend:

| Método y ruta | Uso |
| --- | --- |
| `POST /auth/login` · `POST /auth/logout` · `GET /auth/me` · `POST /auth/refresh` | Sesión por cookie HttpOnly. `GET /auth/me` responde 401 si no hay sesión. |
| `POST /auth/password-reset` · `POST /auth/password-reset/confirm` | Recuperación. La confirmación responde 410 si el enlace venció. |
| `GET /patients?search&status&sex&age_min&age_max&date_field&date_from&date_to&sort` | Solo pacientes del kinesiólogo autenticado → `{ items, total }`. |
| `GET /videos` | Videos de todos los pacientes del kinesiólogo → `{ items: VideoSummary[], pendingCount }`. |
| `GET /videos/:id` | Video con su paciente, comentarios, otros videos del paciente y el siguiente pendiente → `VideoDetail` (ver `src/types/video.ts`). 404 si no existe o no es de sus pacientes. |
| `POST /videos/:id/comments` | `{ text, timestampSeconds? }` → comentario creado (el autor lo fija el servidor). |
| `POST /videos/:id/review` | `{ decision: 'revisado' \| 'nueva-grabacion', comment? }`; el comentario es obligatorio al pedir nueva grabación. 409 si el video ya no está pendiente. |
| `GET /patients/:id` | Ficha clínica completa → `PatientRecord` (ver `src/types/clinical.ts`). Responde 404 si el paciente no existe **o no es del kinesiólogo** (sin distinguir los casos). |
| `GET /patients/:id/plan` | Plan vigente y contexto para editarlo → `PlanEditorData` (ver `src/types/plan.ts`): `plan` es `null` si aún no existe. Mismo 404 que la ficha. |
| `GET /patients/:id/exercise-catalog` | Catálogo de ejercicios → `{ exercises: CatalogExercise[] }`. Los sugeridos para ese paciente traen `recommendation` (`rank` y `reasons`); `demoVideo` trae la dirección del video (firmada y con vencimiento) si existe. |
| `PUT /patients/:id/plan` | `SavePlanInput` (`name`, `objective`, `startDate`, `items[]` con series, repeticiones, días por semana y meta). El servidor **vuelve a validar todo**, asigna la versión nueva (+1) y responde `PlanDetail`. 422 si algo no es válido. El paciente ve el cambio en `GET /me/routine`. |
| `GET /me/treatment-summary` | Resumen del tratamiento del paciente autenticado (solo el suyo). |
| `GET /me/routine` | Rutina del paciente autenticado → `Routine` (ver `src/types/routine.ts`): ejercicios con series, repeticiones y objetivo, y cuál sigue. |
| `POST /me/exercise-sessions` | `multipart/form-data`: parte `session` (JSON: ejercicio, repeticiones, series, dolor NRS, dificultad, nota, `sendVideo`, `analysis?`) y, solo si el paciente decidió enviarlo, la parte `video`. Responde `{ sessionId, videoId? }`. El servidor debe validar el tamaño y el tipo del video. |
| `GET /me/chat/privacy-notice` · `POST /me/chat/privacy-notice/accept` | Aviso de privacidad del chat (versión y aceptación). Mientras no esté aceptado, el chat responde `428`. |
| `GET /me/chat` · `GET /chats` · `GET /chats/:chatId` · `POST /chats/:chatId/messages` · `POST /chats/:chatId/messages/audio` · `POST /chats/:chatId/read` · `GET /chats/unread-summary` | Chat paciente ↔ kinesiólogo (ver `docs/CHAT_Y_ALERTAS.md`). El audio se guarda en almacenamiento privado y se entrega con dirección firmada de corta vigencia. |
| `GET /alerts` · `GET /alerts/summary` · `GET /alerts/:id` · `POST /alerts/:id/open` · `POST /alerts/:id/actions` | Alertas del kinesiólogo y su registro de acciones. `actions` exige motivo en posponer/escalar/resolver y responde `409` si la alerta ya está resuelta. |
| `POST /me/consultations` | Consulta desde Mi progreso: además de guardarla, crea el mensaje automático en el chat, la alerta y la auditoría en una transacción → `{ id, chatId, urgent }`. |
| `VideoDetail.analysis` | En `GET /videos/:id`: `VideoAnalysis` (ver `src/types/vision.ts`) o `null` si el video no tiene análisis. |

## Diseño

- **Layout y UX**: tomados del prototipo de referencia `frontend-kine-contacto` (menú lateral + encabezado, tarjetas, chat, flujo de video, editor de plan).
- **Paleta**: la del documento de requerimientos (verdes y verdes azulados). Todos los colores son tokens en `src/styles/index.css`; cambiar la identidad visual es editar ese bloque `@theme`.
- Objetivos táctiles ≥ 44 px, foco visible, contraste AA, estados con ícono + texto (no solo color), `prefers-reduced-motion`.

## Seguridad (frontend)

- Sin tokens, contraseñas ni datos clínicos en `localStorage`. La sesión vive **en memoria**; con la API real se restaura con la cookie HttpOnly (`GET /auth/me`).
- Solo en modo simulado se guarda en `sessionStorage` (clave `kc.mock.session`) el id del usuario ficticio y su vencimiento, para imitar la cookie del servidor y que F5 no cierre la sesión. Se borra al cerrar la pestaña y no se usa con la API real.
- Cliente HTTP con `credentials: 'include'`, listo para cookies **HttpOnly + Secure + SameSite=Strict** emitidas por el backend.
- Al cerrar sesión (voluntaria, 401 o inactividad) se vacía la caché de TanStack Query: los datos clínicos no quedan en memoria para el siguiente usuario.
- Mensajes de error amigables, sin detalles técnicos. Login y recuperación con mensajes genéricos (no revelan si el correo existe ni cuál credencial falló).
- Validación de formularios en cliente **solo como ayuda de usabilidad**: el backend debe validar todo. El bloqueo tras 5 intentos fallidos también es solo de interfaz: el backend debe aplicar su propia protección contra fuerza bruta.
- Control de acceso por rol en el enrutamiento; es protección de interfaz, el backend debe aplicarlo en cada petición (por ejemplo, que `GET /patients` devuelva solo los pacientes del profesional).
- Limitaciones conocidas de esta fase: el cierre por inactividad es por pestaña (no se sincroniza entre pestañas) y el token de recuperación viaja en la URL; el backend debe hacerlo de un solo uso y de corta duración.
- Pendiente de despliegue (cabeceras que configura el servidor, no el frontend): `Content-Security-Policy`, `X-Frame-Options`/`frame-ancestors` (clickjacking), `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`.

## Pendiente

- Fase 3 (resto): informes (con la información registrada del tratamiento y de las alertas), soporte/tickets y suscripción. Chat y alertas: falta tiempo real con backend, notificaciones push, pantalla de auditoría y revisión clínica/legal de umbrales y texto del aviso.
- Plan: pausar y finalizar el plan, historial de versiones, reordenar ejercicios, ejercicios sin seguimiento por cámara (requieren un flujo propio en el paciente) y videos de demostración reales.
- Visión por computador: re-análisis en el servidor (Python) para contrastar el del dispositivo; análisis de videos subidos desde la galería (decodificando el archivo); validación clínica de los umbrales; que el kinesiólogo configure también los demás parámetros de cada ejercicio (tolerancias, tiempos) desde el plan; hoy solo configura series, repeticiones, días y meta.
- Fase 4: manifest, Service Worker, íconos adaptativos, progreso, riesgo (la rutina, el dolor NRS y el video ya están).
- Fase 5: pruebas y checklists (ISO/IEC 25010, 29119, OWASP ASVS).
