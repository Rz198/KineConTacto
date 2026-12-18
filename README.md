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

Hecho hasta ahora: **ficha clínica del paciente**, **revisión de videos**, **plan terapéutico con catálogo de ejercicios**, **alertas**, **chat seguro con el paciente** y **soporte** (ver abajo). No habrá módulo de informes: el avance del paciente se ve en el resumen de seguimiento de su ficha.

### Ficha clínica del paciente (`/kinesiologo/pacientes/:id`)

Se abre con el botón **Abrir ficha** de cada paciente en la lista. Cubre lo que pide RF-K03 y se organiza en tres pestañas (la pestaña queda en la dirección, `?tab=`):

- **Resumen**: riesgo de abandono *con los factores que lo originan*, estado terapéutico, adherencia semanal, avance del plan, último dolor (EVA) y su tendencia, días de inactividad y videos pendientes; antecedentes y diagnóstico (motivo de derivación, hombro afectado, contacto), plan vigente, precauciones y objetivos terapéuticos.
- **Evolución**: gráfico del dolor (EVA 0–10, con umbral de dolor intenso), adherencia por semana e historial de sesiones (estado, dolor, dificultad, observaciones).
- **Videos y comentarios**: videos de ejecución con su estado de revisión (cada uno abre su pantalla de revisión) y comentarios e indicaciones del profesional.

#### Edición de la ficha (solo kinesiólogo)

En **Resumen**, cada una de las cuatro cards tiene su botón **Editar** (modo de edición por sección, con **Guardar cambios** y **Cancelar**; sin recargar la página). El paciente nunca ve esos botones y el servidor rechaza al paciente con 403.

- **Ficha clínica**: diagnóstico, motivo de derivación, derivado por, hombro afectado (derecho, izquierdo o bilateral; en bilateral la cámara del paciente parte con el derecho), inicio de los síntomas, antecedentes (agregar, editar, quitar), correo (formato validado) y teléfono. El diagnóstico nuevo también se ve en la lista de pacientes.
- **Tratamiento vigente**: título o fase, estado, inicio, duración (semanas) y frecuencia (sesiones por semana; ajusta los días por semana de todos los ejercicios). **Versión, ejercicios y responsable son de solo lectura.** Guardar exige una **justificación del cambio** (RF-K04): el servidor sube la versión (+1), guarda la anterior como *reemplazada* con su motivo, quién y cuándo (se ve en «Versiones anteriores») y el paciente ve el plan nuevo.
- **Seguridad**: lista de precauciones y criterios de suspensión (agregar, editar, quitar), con el ícono de advertencia.
- **Objetivos terapéuticos**: agregar, editar y quitar metas (descripción, fecha meta, estado, avance 0–100 con control deslizante y número). El contador «X de Y metas cumplidas» se recalcula solo. Coherencia: 100 % ⇒ *Cumplida*; *Cumplida* ⇒ 100 %; *Pendiente* ⇒ 0 %.

Cada guardado muestra «Cambios guardados correctamente»; si algo no es válido, los campos muestran su error, el foco va al primero y **lo escrito no se pierde**. Cada sección muestra su **última modificación** (fecha y profesional, fijados por el servidor) y queda un evento `record_updated` en la auditoría. Las reglas de validación viven en `src/lib/recordValidation.ts` y las usan el formulario y el servidor simulado. Archivos: `components/ficha/edit/*`, `ClinicalBackground.tsx`, `PlanCard.tsx`, `GoalsCard.tsx`, `services/recordEditService.ts`, `services/mock/recordEdits.ts`.

En el encabezado está el botón **Plan terapéutico** (`…/plan`). El **catálogo de ejercicios** se abrirá desde dentro del plan, así que ya no tiene botón ni ruta propios. Ni el plan ni el catálogo están en el menú lateral.

### Plan terapéutico y catálogo (`/kinesiologo/pacientes/:id/plan`)

Se abre con el botón **Plan terapéutico** de la ficha. Dos columnas (en el celular, una bajo la otra):

- **Izquierda, "Datos del plan"**: nombre, objetivo general, fecha de inicio y duración (10 sesiones, estructura fija). Si el paciente tiene precauciones, aparecen a la vista. Debajo, **Ejercicios seleccionados**: cada uno con series, repeticiones, días por semana (1 a 7) y la **meta del movimiento** (° o cm, es la que usa la cámara del paciente para evaluar cada repetición), más el botón para quitarlo. Se guarda con **Guardar plan terapéutico**; cada guardado crea una versión nueva.
- **Derecha, "Catálogo de ejercicios"** (biblioteca integrada, con las pestañas **Catálogo** y **Videos de kinesiólogo**): arriba **Recomendados para este paciente** (hasta 3, cada uno con la razón de la sugerencia) y debajo **Otros ejercicios**. Cada tarjeta tiene su ilustración (o el video, si existe), categoría, intensidad y el botón **Agregar al plan** (pasa a "Agregado").
- **Sugerencias**: reglas simples y visibles — etapa del plan (inicial o fortalecimiento), dolor reciente (con dolor 6 o más solo intensidad baja; 4 o 5, hasta media) y qué le falta al plan (por ejemplo, control escapular). Se calculan con el plan *guardado*, así no se mueven mientras editas. Son un punto de partida: la indicación es del profesional.
- **Videos de demostración**: personas reales haciendo el ejercicio bien. Están cargados los 5 ejercicios del catálogo (`src/assets/catalogo/<ejercicio>.mp4` y su portada `.jpg`); para cambiar uno, reemplaza el archivo con el mismo nombre (guía en el `LEEME.md` de esa carpeta). Con video, la tarjeta muestra la portada, un botón **Ver demostración** y, en el diálogo, el video con las instrucciones escritas al lado. Sin video se muestra la ilustración.
- **Cambios sin guardar**: si sales (Cancelar, Volver, menú o botón Atrás) aparece "¿Salir sin guardar?".
- **Validación**: el formulario y el servidor (simulado) validan lo mismo; si algo falla, el foco va al primer campo con error.
- **Coherencia**: lo que guardas es lo que ve el paciente. La ficha (versión, ejercicios, frecuencia), la rutina del paciente de prueba (Antonia Muñóz, `paciente@kinecontacto.demo`, es PAC-001) y su resumen salen del mismo plan. Los ejercicios del plan son los que la cámara sabe seguir; lo ya realizado sigue contando aunque cambies el orden del plan.

### Alertas (`/kinesiologo/alertas`) y chat (`/kinesiologo/chat`, `/paciente/chat`)

Diseño completo (arquitectura, modelo de datos, endpoints, flujos y puntos por confirmar con clínica, legal y seguridad): [`docs/CHAT_Y_ALERTAS.md`](docs/CHAT_Y_ALERTAS.md).

- **Alertas en dos bandejas** (menos ruido para el kinesiólogo; ver `src/lib/followUp.ts`):
  - **Clínicas**: lo que el paciente escribe o reporta. Lo **urgente es solo el dolor alto (7 o más)**: va arriba, en rojo y con la insignia «Urgente: dolor alto». Un dolor 7+ marcado antes de la rutina (o al terminar un ejercicio) crea la alerta solo; si ya había una abierta, la **actualiza** en vez de duplicarla, y si el kinesiólogo ya la había revisado o pospuesto vuelve a *Pendiente*. Con 10 la alerta avisa que la rutina de hoy quedó bloqueada. El indicador del menú cuenta solo estas.
  - **Seguimiento** (inactividad y riesgo de abandono): es un resumen, sin indicador en el menú. El sistema **actúa primero con el paciente**: a los 3 días (72 h) sin actividad le envía un recordatorio (aviso en «Mi rutina» y correo) y otro a los 5. El kinesiólogo no recibe nada por eso; solo ve la lista de recordatorios enviados y si el paciente respondió. Si a los **7 días** sigue sin actividad, o hay **3 sesiones omitidas seguidas**, se abre **un solo caso por paciente**; a los 14 días el mismo caso pasa de «falta de adherencia» a «riesgo de abandono». El caso se actualiza solo cada día (sin llenar el historial) y **se cierra solo cuando el paciente retoma su actividad** (una sesión o marcar su dolor), dejando el registro «Cerrado automáticamente».
  - Umbrales **provisorios**: el informe fija la alerta a las 72 h; mover ese aviso al paciente y escalar a los 7 días debe validarse con la especialista. Más adelante cada kinesiólogo podrá ajustarlos.
- **Alertas (detalle)**: la bandeja muestra paciente, tipo de riesgo, fecha y período evaluado, con filtros por estado y tipo. En el detalle el kinesiólogo documenta (mensaje, control, derivación, nota) o cambia el estado (posponer, escalar, resolver); posponer, escalar y resolver **exigen un motivo**. Todo queda en un historial que no se borra (quién, cuándo, estado anterior y nuevo).
- **Chat**: un chat por paciente asignado, con texto y mensajes de voz (vista previa y envío explícito). Antes del primer uso se muestra un **aviso de privacidad obligatorio** (se puede releer con el ícono de escudo). El kinesiólogo ve la lista de sus pacientes con *Sin mensajes / Nuevo mensaje / Alerta de dolor / Última actividad*; no puede iniciar chats con pacientes que no tiene asignados.
- **Desde Mi progreso al chat**: lo que el paciente envía con «Reportar molestia» llega solo al chat como tarjeta «Alerta automática» (con su texto original, nivel de dolor, ejercicio y hora exacta) y crea la alerta del kinesiólogo. Un dolor alto queda pendiente hasta que el kinesiólogo abre la conversación y se conserva en el historial. Con dolor crítico o síntomas de alarma se recomienda contactar de inmediato / urgencias; **no hay respuestas médicas automáticas**.
- **Provisional**: umbrales de dolor (alto ≥ 7, crítico ≥ 9) y palabras de alarma en `src/lib/pain.ts`, número de emergencia en `src/features/chat/emergency.ts` y texto del aviso en `src/features/chat/privacy.ts` (requiere revisión legal).
- **Simulado**: el chat se actualiza por sondeo cada 6 s (con backend: WebSocket/SSE) y los mensajes, audios y alertas viven en memoria (se pierden al recargar; entra como kinesiólogo en la misma pestaña).

### Soporte (`/kinesiologo/soporte`, `/paciente/soporte`)

Las mismas pantallas sirven a los dos roles; cada persona ve y escribe **solo sus tickets**. Detalle del contrato y las reglas: [`docs/SOPORTE.md`](docs/SOPORTE.md).

- **Ticket**: solicitante, categoría, prioridad, descripción (más un resumen corto), estado (*Abierto → En proceso → Cerrado*), responsable (o «Sin asignar») y fecha, con un historial que no se borra.
- **Reportar**: formulario con categoría, prioridad explicada en lenguaje simple, resumen y descripción; avisa que no se deben escribir contraseñas ni datos clínicos. Desde el ejercicio por cámara, «¿Necesitas ayuda?» abre el formulario con la categoría *Cámara* ya elegida.
- **Seguimiento**: lista con filtros por estado y categoría, indicador «Novedad de soporte» (y número en el menú) cuando el equipo hizo algo que aún no viste, y en el detalle un avance en tres pasos, el historial y un cuadro para agregar información mientras siga abierto.
- **Cierre**: lo hace el **administrador** desde el panel de la plataforma (software aparte, no está en este proyecto) y **exige una resolución**; un ticket cerrado no admite cambios, y si el problema continúa se escribe un reporte nuevo. Aquí la resolución aparece destacada.
- **Simulado**: los tickets viven en memoria (se pierden al recargar). Para probar el lado del administrador, con `npm run dev` abre la consola del navegador (después de entrar a Soporte) y usa `kcMockAdmin.assign('TCK-0003', 'Matías Cortés')`, `kcMockAdmin.comment('TCK-0003', 'Estamos revisando')` o `kcMockAdmin.close('TCK-0003', 'Se corrigió el problema.')`. Solo existe en desarrollo y no es parte de ninguna pantalla.

### Revisión de videos (`/kinesiologo/videos`)

- **Cola** (`/kinesiologo/videos`, opción "Videos por revisar" del menú): tarjetas con portada, ejercicio, paciente y estado, en dos pestañas: *Pendientes* (el que lleva más tiempo esperando, primero) e *Historial*.
- **Pantalla de revisión** (`/kinesiologo/videos/:videoId`), pensada como un reproductor de YouTube: el video arriba con velocidad normal y lenta (0,25×, 0,5×, 1,5×); debajo, el nombre del ejercicio, el paciente (con enlace a su ficha), su estado y la nota que dejó el paciente; luego tu decisión (**Marcar como revisado** o **Pedir nueva grabación**, que exige explicar qué corregir) y los **comentarios**. Cada comentario puede apuntar a un segundo del video ("Añadir el momento actual"); al pulsar la marca de tiempo el video salta a ese punto. En la columna derecha, los otros videos del mismo paciente. Al terminar una revisión aparece el acceso al siguiente video pendiente.
- Desde la ficha (pestaña *Videos y comentarios*) cada video abre esta pantalla y el enlace "Volver" regresa a la ficha.
- Revisar un video actualiza todo lo que lo muestra: la cola, la ficha del paciente (videos pendientes y riesgo) y su propio estado.
- **Videos de prueba**: los videos de muestra de los pacientes simulados reutilizan los videos de demostración del catálogo (el del ejercicio que corresponde) y su análisis automático se reparte a lo largo de la duración de cada video. Son solo de prueba.
- **Video grabado por el paciente**: si el paciente graba un ejercicio y elige enviar el video, el kinesiólogo lo ve en su cola y en la ficha, con la miniatura y el análisis del dispositivo. En esta versión de prueba los datos viven en la memoria de la pestaña: hay que entrar como kinesiólogo **en la misma pestaña** (cerrando sesión y entrando de nuevo), y al recargar la página (F5) se pierde. Con la API real el video se guarda en el servidor y se ve desde cualquier dispositivo.
- **Datos simulados**: todos los videos usan un clip de ejemplo (`public/mock/ejecucion.mp4` y `ejecucion.jpg`) en lugar de la grabación real del paciente. Las revisiones y comentarios nuevos viven en memoria y se pierden al recargar la página.

Los datos simulados salen de las sesiones registradas (adherencia, inactividad, dolor y riesgo se calculan, no se escriben a mano) y el inicio del paciente de prueba (`paciente@kinecontacto.demo`) se construye con **la misma ficha** que ve el kinesiólogo, así que ambos siempre coinciden.

## Seguimiento de ejercicios por cámara (paciente) y análisis automático (kinesiólogo)

**Paciente** (`/paciente/rutina` → **Dolor de hoy** → **Comenzar ejercicio** → `/paciente/rutina/:id`).

**0. Dolor antes de empezar (una vez al día).** En «Mi rutina de hoy», antes del primer ejercicio, el paciente marca su dolor en la escala EVA 0–10 y pulsa **Guardar y continuar**. Queda registrado con fecha y hora (no se puede cambiar ni se vuelve a preguntar ese día). Mientras no lo marque, **Comenzar ejercicio** está bloqueado, y si abre la dirección de un ejercicio a mano vuelve a «Mi rutina». Con 7 o más aparece un aviso (no bloquea) para escribir a su kinesiólogo/a, y con 9 o más, el teléfono de emergencia. **Con 10 los ejercicios de hoy quedan bloqueados** (`BLOCK_ROUTINE_FROM` en `src/lib/pain.ts`): no aparece «Comenzar ejercicio», la dirección de un ejercicio vuelve a «Mi rutina» y se avisa de escribir al kinesiólogo/a; mañana se pregunta de nuevo. El dato se ve en la ficha del kinesiólogo → **Evolución**: gráfico de dos series (*Antes de la rutina* y *Al terminar la sesión*), vista en tabla y la columna **Dolor antes** del historial de sesiones.

Al entrar al siguiente ejercicio de su plan, la cámara es **obligatoria** (no hay opción de continuar sin ella):

1. **Introducción**: cómo se hace el ejercicio, cómo ubicar el teléfono y por qué se usa la cámara. El permiso del navegador solo se pide al pulsar **Activar la cámara y comenzar**. Si se bloquea o no hay cámara, la pantalla explica cómo activarla y permite reintentar.
2. **Preparación**: el cuerpo debe verse completo y la persona quedarse quieta en la posición de partida (se mide su referencia personal). Mensajes en vivo si falta algo ("Acércate un poco", "Baja el brazo a tu costado para empezar").
3. **Cuenta 3-2-1** y comienzo de la grabación (solo video, sin audio).
4. **Ejercicio**: esqueleto sobre la imagen, barra de avance hacia el objetivo, serie y repeticiones, y correcciones en tiempo real (tronco inclinado, hombro elevado, codo flexionado o despegado, plano incorrecto, movimiento muy rápido). Descanso automático entre series.
5. **Resumen**: resultado, dolor al terminar (EVA 0–10, obligatorio), dificultad, nota opcional y el video. El paciente decide **Guardar y enviar el video** o **Guardar sin enviar el video**.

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
- **Inicio del kinesiólogo = lista de pacientes** con buscador (nombre o RUT), botón **Filtros** que despliega los filtros por estado (activo, inactivo, dado de alta), sexo, rango de edad y rango de fechas de última o próxima cita; orden por nombre A–Z/Z–A, edad y fecha de cita. La lista muestra paciente, RUT, edad, sexo y estado: ya no tiene las columnas «Última cita» y «Próxima cita» (los filtros y el orden por fecha de cita siguen disponibles).
- **Inicio del paciente = métricas de su tratamiento**: **fase vigente** (nombre y semana en curso, ver «Fases del tratamiento»), cumplimiento semanal, último dolor (EVA) y metas. **Sin chat en el inicio**: el chat vive en su propia sección (hoy "En construcción").

Las demás pantallas muestran un marcador "En construcción · Fase N" (incluido el **chat kinesiólogo ↔ paciente**, presente en la navegación de ambos roles).

### Cuentas simuladas (datos ficticios; solo con `VITE_USE_MOCKS=true`)

| Rol | Se identifica con | Contraseña |
| --- | --- | --- |
| Kinesiólogo/a | Correo `kinesiologo@kinecontacto.demo` | `Demo123!` |
| Paciente (Antonia Muñóz) | Correo `paciente@kinecontacto.demo` | `Demo123!` |

- **Paciente y kinesiólogo ingresan con correo + contraseña** (el RUT del paciente sigue en su ficha y en el buscador de pacientes, pero ya no se pide al iniciar sesión).
- **Acceso de demostración**: con datos simulados, **al tocar el perfil (Paciente o Kinesiólogo) se rellenan solos el correo y la contraseña de su cuenta de prueba**; solo queda presionar **Iniciar sesión**. Si se borran ambos campos y se envía vacío, también entra con la cuenta de prueba; si se escribe solo uno, se valida normalmente. Con la API real (`VITE_USE_MOCKS=false`) este atajo no existe y siempre se piden credenciales.

Con la API real estas cuentas no existen ni se cargan.

### Cómo probar

1. Entra como paciente → `/paciente`: tarjeta «Tu fase actual» (Fase inicial · semana 3 de 5 · 4 de 20 rutinas de la fase), cumplimiento semanal, último dolor y metas. No hay chat en el inicio.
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
14. Ejercicio por cámara (paciente): entra como paciente (`paciente@kinecontacto.demo`) → **Ir a mi rutina de hoy** → **Comenzar ejercicio** → **Activar la cámara y comenzar** (prueba también bloquear el permiso: debe mostrar cómo activarlo y dejarte reintentar) → colócate de frente, con el cuerpo completo → cuenta 3-2-1 → haz las repeticiones → resumen: elige el dolor y la dificultad y envía el video. Luego entra como kinesiólogo → **Videos por revisar**: aparece tu video con su **Análisis automático**; pulsa un momento de la lista o el gráfico para saltar a ese segundo. Requiere cámara y `localhost` o HTTPS.
15. Chat y alertas: entra como paciente → **Chat** → acepta el aviso y escribe (también prueba un mensaje de voz: grabar, escuchar, enviar o cancelar). Ve a **Mi progreso** → **Reportar molestia** con dolor 8 y un texto: aparece en el chat como «Alerta automática»; con dolor 9 o más, o escribiendo «dolor en el pecho», se muestra la recomendación de contacto inmediato. Sin cerrar la pestaña, cierra sesión y entra como kinesiólogo → **Chat** (acepta el aviso): el paciente aparece arriba con «Alerta de dolor»; al abrirlo la alerta pasa a *Revisada*. En **Alertas** abre una y prueba resolver/posponer/escalar sin motivo (error) y con motivo (queda en el historial).
16. Soporte: entra como paciente → menú → **Soporte** (hay un reporte con «Novedad de soporte»). Abre uno cerrado para ver su **resolución**, y uno en proceso para ver el avance y el historial; agrega un comentario. Pulsa **Nuevo reporte**: envíalo vacío (errores por campo) y luego completo; queda «Abierto» y «Sin asignar». Con `npm run dev`, abre la consola y ejecuta `kcMockAdmin.close('TCK-0007', 'Se corrigió el problema.')`; vuelve a Soporte y verás la novedad y la resolución. En el ejercicio por cámara, «¿Necesitas ayuda?» abre el reporte con la categoría ya elegida. Entra como kinesiólogo para ver que solo aparecen sus propios tickets.
17. Biblioteca de componentes en `http://localhost:5173/dev/componentes` (solo desarrollo).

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
│  ├─ soporte/     validation, hooks, supportPaths, TicketBadges, TicketProgress, TicketTimeline, pages/ (SoportePage, NuevoTicketPage, TicketDetallePage)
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

#### Videos de kinesiólogo: subir un ejercicio nuevo desde un video

El botón **+ Subir nuevo ejercicio** (arriba del catálogo) abre un formulario para sumar un ejercicio propio. La pestaña **Videos de kinesiólogo** lista lo que subió el kinesiólogo (borradores y aprobados) y permite **aprobar**, **volver a borrador**, **ver el video**, **agregar al plan** y **eliminar**.

- **Formulario**: video MP4 o WebM de hasta 80 MB, nombre, región anatómica, "Cómo se hace" (un paso por línea) y precauciones/criterios de suspensión. Siempre parte **sin análisis automático** (`supportsAiTracking = false`): el paciente ve el video y se graba como respaldo, pero no se miden los 33 puntos ni hay reglas biomecánicas.
- **Visibilidad obligatoria**: **Solo para este paciente** (exige consentimiento informado digital vigente del paciente; sin él la opción queda bloqueada y el servidor responde 409) o **Guardar en mi biblioteca** (privada del kinesiólogo, reutilizable; solo se habilita al marcar que grabó el video o tiene autorización/licencia).
- **Aviso clínico obligatorio** antes de confirmar: "se requiere precaución y profesionalismo" al grabar, clasificar y almacenar material audiovisual (Ley N° 20.584), con una casilla de aceptación.
- **Estados**: **Guardar como borrador** o **Guardar y aprobar** (autoaprobación). Solo un ejercicio **aprobado** se puede asignar a un paciente. No se puede volver a borrador ni eliminar un ejercicio que está en el plan vigente de algún paciente (409).
- **Catálogo dinámico**: `GET /patients/:id/exercise-catalog` entrega (1) el catálogo base del sistema, (2) los ejercicios **aprobados** de la biblioteca del kinesiólogo autenticado y (3) sus ejercicios aprobados "solo para este paciente" de ese paciente. Los videos propios no se "recomiendan" ni tienen intensidad; en el plan no piden meta de movimiento.
- **Aislamiento**: cada ejercicio guarda `kinesiologistId` y `tenantId`. Otro kinesiólogo, **aunque sea de la misma institución**, no lo ve, no lo lista y no lo puede asignar: recibe 404 (igual que un ejercicio inexistente) y el intento queda en la auditoría. El paciente solo ve los que están en su propio plan; uno "solo para este paciente" no se entrega a nadie más.
- **Paciente**: en "Mi rutina" el ejercicio aparece como cualquier otro; al abrirlo ve el video (dirección temporal firmada), los pasos y las precauciones; después **se graba con la cámara como respaldo** (`RecordOnlySession`: sin MediaPipe, sin análisis ni conteo de repeticiones; cuenta regresiva, cronómetro y tope de 30 min como en los demás). Al terminar ve su video, registra si lo completó, el dolor (EVA) y la dificultad, y **decide si envía el video** igual que en los otros ejercicios. El kinesiólogo lo revisa en «Revisión de video» con el aviso «Sin análisis automático» (`VideoItem.withoutAnalysis`; `POST /me/exercise-sessions` va sin `analysis` y con `videoSeconds`).
- **Almacenamiento (API real)**: el video viaja como `multipart/form-data` y queda en almacenamiento privado cifrado (AES-256); solo se entrega con direcciones firmadas de corta vigencia (en la simulación es una dirección local que no vence).
- **Auditoría**: subida, cambio de estado, baja y accesos denegados se registran sin guardar nombres ni contenido clínico.

## Fases del tratamiento (lo que ve el paciente)

El kinesiólogo indica la fase en «Tratamiento vigente» con tres campos que **ya existían**: **Título o fase**, **Inicio** y **Duración (semanas)**. El paciente ve esa misma información: nombre de la fase, semanas totales y semana en curso. Se calcula en el servidor (`services/mock/planPhase.ts` simula la regla) a partir de la versión vigente del plan, así que no hay nada que sincronizar.

- **Nombre**: si el título usa « · » (p. ej. `Rehabilitación de hombro · Fase inicial`), lo anterior es el tratamiento y lo posterior es la fase. Sin « · » no se inventa una fase: el paciente ve solo el tratamiento.
- **Semana en curso** = días desde el inicio ÷ 7, entre 1 y las semanas indicadas. Fin de la fase = inicio + semanas − 1 día.
- **Estados** (`PhaseState`): `programada` (inicio futuro), `en-curso`, `por-revisar` (ya pasaron las semanas), `pausada` y `finalizada` (según el estado del plan).
- **No avanza sola a otra fase**: al cumplirse las semanas queda `por-revisar` y el paciente ve «Tu kinesiólogo revisará tu fase». El kinesiólogo **extiende** la fase subiendo las semanas, o la **adelanta** cambiando título, inicio y semanas; ambas cosas crean una versión nueva del plan (con justificación), que queda como historial de fases.
- **Rutinas de la fase** = días con rutina completada desde el inicio de la fase; meta = frecuencia semanal × semanas. Las semanas miden el tiempo de la fase; las rutinas, la constancia.
- Se quitó la cuadrícula de «Sesiones del plan» (10 sesiones presenciales), el «Avance general» 40/60 y «Próxima sesión»: el sistema no maneja citas presenciales, así que no tenían un dato real detrás.
- **Base de datos**: no se agrega ninguna tabla ni columna. Todo sale de la versión vigente del plan (`name`, `start_date`, `duration_weeks`, `frequency_per_week`, `status`, `version`) y de las sesiones registradas. Opcional a futuro: separar `phase_name` del título en una columna propia, en vez de leerlo del texto.

## Capa de servicios y paso a la API real

Las pantallas nunca llaman a `fetch` ni a los datos simulados: usan `authService`, `patientService`, `planService` y `treatmentService`. Con `VITE_USE_MOCKS=false` esos servicios llaman a la API REST definida en `VITE_API_BASE_URL`. Contrato esperado por el frontend:

| Método y ruta | Uso |
| --- | --- |
| `POST /auth/login` · `POST /auth/logout` · `GET /auth/me` · `POST /auth/refresh` | Sesión por cookie HttpOnly. `GET /auth/me` responde 401 si no hay sesión. El login recibe `{ role: 'paciente' | 'kinesiologo', email, password }`; responde 401 con mensaje genérico si fallan. |
| `POST /auth/password-reset` · `POST /auth/password-reset/confirm` | Recuperación. La confirmación responde 410 si el enlace venció. |
| `GET /patients?search&status&sex&age_min&age_max&date_field&date_from&date_to&sort` | Solo pacientes del kinesiólogo autenticado → `{ items, total }`. |
| `GET /videos` | Videos de todos los pacientes del kinesiólogo → `{ items: VideoSummary[], pendingCount }`. |
| `GET /videos/:id` | Video con su paciente, comentarios, otros videos del paciente y el siguiente pendiente → `VideoDetail` (ver `src/types/video.ts`). 404 si no existe o no es de sus pacientes. |
| `POST /videos/:id/comments` | `{ text, timestampSeconds? }` → comentario creado (el autor lo fija el servidor). |
| `POST /videos/:id/review` | `{ decision: 'revisado' \| 'nueva-grabacion', comment? }`; el comentario es obligatorio al pedir nueva grabación. 409 si el video ya no está pendiente. |
| `GET /patients/:id` | Ficha clínica completa → `PatientRecord` (ver `src/types/clinical.ts`). Responde 404 si el paciente no existe **o no es del kinesiólogo** (sin distinguir los casos). |
| `GET /patients/:id/plan` | Plan vigente y contexto para editarlo → `PlanEditorData` (ver `src/types/plan.ts`): `plan` es `null` si aún no existe; trae también `consent` (consentimiento informado digital del paciente). Mismo 404 que la ficha. |
| `GET /patients/:id/exercise-catalog` | Catálogo de ejercicios → `{ exercises: CatalogExercise[] }`. Los sugeridos para ese paciente traen `recommendation` (`rank` y `reasons`); `demoVideo` trae la dirección del video (firmada y con vencimiento) si existe. |
| `PUT /patients/:id/clinical` · `/treatment` · `/precautions` · `/goals` | Edición de cada card de la ficha (`ClinicalSectionInput`, `TreatmentSectionInput`, `PrecautionsSectionInput`, `GoalsSectionInput` en `src/types/recordEdit.ts`). Solo el rol kinesiólogo (403 al paciente); paciente ajeno o de otra institución → 404. El servidor **vuelve a validar todo** (422), fija fecha y responsable de cada cambio y responde la ficha completa (`PatientRecord`, con `audit` y `planHistory`). `/treatment` exige `justification`, sube la versión del plan (+1) y conserva la anterior como `reemplazado`. `/goals` rechaza ids que no sean del paciente y deja coherentes avance y estado. |
| `GET /me/exercises` · `POST /me/exercises` · `PATCH /me/exercises/:id/status` · `DELETE /me/exercises/:id` | "Videos de kinesiólogo" (ver más arriba; tipos en `src/types/exerciseLibrary.ts`). Solo el rol kinesiólogo (403 al paciente) y solo sus propios ejercicios: uno ajeno → 404. `POST` es `multipart/form-data` (`video` + `datos` JSON): valida MP4/WebM, ≤ 80 MB, campos obligatorios, aviso aceptado, consentimiento del paciente (409) o autoría/autorización para la biblioteca (422). `PATCH` `{ status: 'borrador' \| 'aprobado' }` y `DELETE` responden 409 si el ejercicio está en un plan vigente. |
| `PUT /patients/:id/plan` | `SavePlanInput` (`name`, `objective`, `startDate`, `items[]` con series, repeticiones, días por semana y meta; `exerciseId` puede ser del catálogo base o un ejercicio propio **aprobado** del kinesiólogo —biblioteca o de ese paciente—, y en esos la meta es 0). El servidor **vuelve a validar todo**, asigna la versión nueva (+1) y responde `PlanDetail`. 422 si algo no es válido. El paciente ve el cambio en `GET /me/routine`. |
| `GET /me/treatment-summary` | Resumen del tratamiento del paciente autenticado (solo el suyo). Incluye `phase` (`TreatmentPhase`, ver `src/types/phase.ts`). |
| `GET /me/progress` | «Mi progreso» del paciente: `phase`, semana en curso, historial semanal, ejercicios pendientes de la fase, **historial de ejercicios** (`exerciseHistory`: lo hecho y los videos que el paciente envió, con su estado de revisión) y último comentario. Ya **no** trae sesiones presenciales. |
| `GET /me/routine` | Rutina del paciente autenticado → `Routine` (ver `src/types/routine.ts`): ejercicios con series, repeticiones y objetivo, y cuál sigue. |
| `POST /me/pain-checkins` | Dolor previo a la rutina: `{ pain }` entero 0–10 (422 si no lo es). Un registro por día: responde `409` si ya existe uno hoy y **no lo modifica**. El día y la hora los fija el servidor (zona America/Santiago) → `PainCheckIn` (`src/types/clinical.ts`). `GET /me/routine` devuelve `todayPainCheckIn` (`null` = todavía no lo marca). `POST /me/exercise-sessions` responde `409` si no hay registro del día o si el dolor registrado es 10 (bloqueo). |
| `GET /patients/:id` → `painCheckIns` | La ficha incluye `painCheckIns: PainCheckIn[]` (más recientes primero) que alimenta **Evolución**. |
| `POST /me/exercise-sessions` | `multipart/form-data`: parte `session` (JSON: ejercicio, repeticiones, series, dolor EVA, dificultad, nota, `sendVideo`, `analysis?`) y, solo si el paciente decidió enviarlo, la parte `video`. Responde `{ sessionId, videoId? }`. El servidor debe validar el tamaño y el tipo del video. |
| `GET /me/chat/privacy-notice` · `POST /me/chat/privacy-notice/accept` | Aviso de privacidad del chat (versión y aceptación). Mientras no esté aceptado, el chat responde `428`. |
| `GET /me/chat` · `GET /chats` · `GET /chats/:chatId` · `POST /chats/:chatId/messages` · `POST /chats/:chatId/messages/audio` · `POST /chats/:chatId/read` · `GET /chats/unread-summary` | Chat paciente ↔ kinesiólogo (ver `docs/CHAT_Y_ALERTAS.md`). El audio se guarda en almacenamiento privado y se entrega con dirección firmada de corta vigencia. |
| `GET /alerts?group=clinicas\|seguimiento` · `GET /alerts/summary` · `GET /alerts/reminders` · `GET /alerts/:id` · `POST /alerts/:id/open` · `POST /alerts/:id/actions` | Alertas del kinesiólogo y su registro de acciones. `summary` → `{ pending, pendingHigh, followUpOpen, remindersAwaiting }` (`pending` y `pendingHigh` cuentan solo las clínicas). `reminders` → recordatorios automáticos de los últimos 14 días `{ id, patientId, patientName, sentAt, daysInactive, channel, respondedAt, caseOpen }`. Las alertas traen `updatedAt` y, en seguimiento, `followUp { daysInactive, missedStreak, remindersSent, lastReminderAt }`; el sistema registra acciones `recordatorio`, `actualizacion` y `cierre-automatico` (no las crea el kinesiólogo). `actions` exige motivo en posponer/escalar/resolver y responde `409` si la alerta ya está resuelta. |
| *(tarea diaria del servidor, p. ej. Celery)* | **Ronda de seguimiento**, idempotente: por cada paciente activo calcula días sin actividad (sesión o dolor marcado) y sesiones omitidas seguidas; envía los recordatorios que faltan, abre o actualiza **un caso por paciente** y cierra solo los casos cuyo paciente volvió. Además, `POST /me/pain-checkins` y `POST /me/exercise-sessions` con dolor ≥ 7 crean o actualizan la alerta urgente del paciente. `GET /me/routine` devuelve `followUpReminder { sentAt, daysInactive } \| null` (se apaga al retomar la actividad). |
| `POST /me/consultations` | Consulta desde Mi progreso: además de guardarla, crea el mensaje automático en el chat, la alerta y la auditoría en una transacción → `{ id, chatId, urgent }`. |
| `GET /me/tickets?status&category` · `GET /me/tickets/:id` · `POST /me/tickets` · `POST /me/tickets/:id/comments` · `POST /me/tickets/:id/seen` · `GET /me/tickets/summary` | Soporte de la persona autenticada (solo sus tickets; el de otra persona responde 404). El solicitante y la fecha los fija el servidor. Comentar un ticket cerrado responde `409`. El cierre lo hace el panel del administrador (`POST /admin/tickets/:id/close`, que exige `resolution`). |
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

- Fase 3 (resto): Soporte: falta el panel del administrador (asignar, avanzar y cerrar con resolución), notificaciones al solicitante y adjuntar capturas de pantalla. Chat y alertas: falta tiempo real con backend, notificaciones push, pantalla de auditoría y revisión clínica/legal de umbrales y texto del aviso.
- Dolor antes de la rutina: un valor de 7 o más ya crea la alerta urgente; queda por definir con el área clínica si el reporte debe poder corregirse y si un día bloqueado cuenta como sesión omitida. Los umbrales 7, 9 y el bloqueo con 10 son provisionales.
- Seguimiento: validar con la especialista los días de los recordatorios (3 y 5), el escalamiento (7 días, 3 omitidas seguidas) y el paso a abandono (14 días); falta el correo-resumen diario o semanal para el kinesiólogo (hoy es la bandeja «Seguimiento»), que cada kinesiólogo ajuste los umbrales y, en clínicas, derivar las alertas administrativas a otra persona. Los datos de demostración cambian: Antonia Muñóz parte con 4 días sin actividad (ve el aviso) y Matías Cárcamo con 8 (tiene un caso abierto).
- Plan: pausar y finalizar el plan, historial de versiones, reordenar ejercicios y videos de demostración reales.
- Visión por computador: re-análisis en el servidor (Python) para contrastar el del dispositivo; análisis de videos subidos desde la galería (decodificando el archivo); validación clínica de los umbrales; que el kinesiólogo configure también los demás parámetros de cada ejercicio (tolerancias, tiempos) desde el plan; hoy solo configura series, repeticiones, días y meta.
- Fase 4: manifest, Service Worker, íconos adaptativos, progreso, riesgo (la rutina, el dolor EVA y el video ya están).
- Fase 5: pruebas y checklists (ISO/IEC 25010, 29119, OWASP ASVS).
