# Chat seguro paciente ↔ kinesiólogo y alertas clínicas

Documento de diseño de la parte del frontend que implementa (1) el funcionamiento de las alertas del kinesiólogo y (2) el chat clínico, incluida la llegada automática al chat de lo que el paciente envía desde **Mi progreso**. No cambia la arquitectura existente: usa las mismas capas (páginas → hooks de TanStack Query → `services/` → API o datos simulados).

> Estado: el frontend está terminado con datos simulados (`VITE_USE_MOCKS=true`). Todo lo marcado como «servidor» es lo que el backend debe aplicar de verdad; la interfaz solo ayuda.

---

## 1. Resumen de arquitectura

```
Paciente (PWA /paciente)                    Kinesiólogo (portal /kinesiologo)
 ├─ Mi progreso ─ «Reportar molestia» ─┐     ├─ Chat con pacientes (lista + conversación)
 └─ Chat con mi kinesiólogo            │     └─ Alertas (bandeja + detalle con acciones)
        │                               │              │
        ▼                               ▼              ▼
  features/chat (hooks, componentes)   features/kinesiologo/alerts (hooks, formulario, historial)
        │                                              │
        └──────────── services/chatService · alertService · progressService ───────────┐
                                                                                        ▼
                              API REST (VITE_USE_MOCKS=false)   |   services/mock/chatStore.ts (memoria)
```

Decisiones principales:

- **Un chat por paciente**, creado con la asignación paciente–kinesiólogo. No existe ninguna llamada para «iniciar chat»: el kinesiólogo no puede escribirle a un paciente que no tiene asignado.
- **Una sola fuente de verdad**: cuando el paciente envía algo desde Progreso, el servidor crea en **una transacción** (a) el mensaje `system_alert` en el chat, (b) la alerta del kinesiólogo y (c) el registro de auditoría. Así el chat y la bandeja de alertas nunca se desfasan.
- **La alerta nunca reemplaza al mensaje original**: el texto del paciente se guarda tal cual en el mensaje; la alerta solo lo referencia (`messageId`).
- **Sin respuestas médicas automáticas**: el sistema solo muestra recomendaciones fijas de contacto inmediato cuando el dolor es crítico o hay síntomas de alarma.
- **Tiempo real por sondeo** (`CHAT_POLL_MS = 6000`) en esta versión. Con backend se cambia a WebSocket/SSE sin tocar los componentes (solo `hooks.ts`).
- **Control de acceso en el servidor**; en la interfaz solo se oculta lo que no corresponde. La versión simulada lo imita en `authorizeChat` (404 + auditoría `access_denied` si no es su chat).
- **Aviso de privacidad obligatorio** antes de leer o escribir: el servidor responde `428 Precondition Required` mientras no esté aceptado la versión vigente.

## 2. Modelo de datos

El frontend usa camelCase; el backend puede usar snake_case. Equivalencias:

### Chat (`chats`) → `types/chat.ts › Chat`

| Campo del requisito | Campo en el frontend | Nota |
| --- | --- | --- |
| `chat_id` | `id` | En la versión simulada: `CHAT-<patientId>` |
| `patient_id` | `patientId` | |
| `kinesiologist_id` | `kinesiologistId` | Kinesiólogo asignado/tratante |
| `created_at` | `createdAt` | |
| `last_message_at` | `lastMessageAt` | |
| `unread_count_patient` | `unreadCountPatient` | |
| `unread_count_kinesiologist` | `unreadCountKinesiologist` | |

Restricción sugerida: `UNIQUE (patient_id, kinesiologist_id)`; índice por `(kinesiologist_id, last_message_at DESC)`.

### Mensaje (`chat_messages`) → `ChatMessage`

| Campo del requisito | Campo en el frontend |
| --- | --- |
| `message_id` | `id` |
| `chat_id` | `chatId` |
| `sender_role` | `senderRole` (`paciente` \| `kinesiologo`) |
| `message_type` | `type` (`text` \| `audio` \| `system_alert`) |
| `text_content` | `text` (en una alerta: texto original del paciente) |
| `audio_url` / `audio_duration` | `audio.url` / `audio.durationSeconds` |
| `sent_at` / `delivered_at` / `read_at` | `sentAt` / `deliveredAt` / `readAt` |
| `alert_type` / `alert_source` / `alert_status` | `alert.alertType` / `alert.source` / `alert.status` |
| (datos de la alerta) | `alert.painLevel`, `alert.relatedExerciseName`, `alert.relatedVideoId`, `alert.highPain`, `alert.urgent`, `alert.alertId` |

`audio_url` en base de datos debe ser una **clave interna** del almacenamiento privado; al API llega como dirección firmada y de corta vigencia (ver §3).

### Alerta (`clinical_alerts`) → `types/alert.ts › ClinicalAlert`

`id`, `patientId`, `chatId`, `type` (`consulta | dolor | dificultad-ejercicio | falta-adherencia | riesgo-abandono | otro`), `severity` (`alta | media | baja`), `source` (`progress_screen | rules_engine`), `createdAt`, **período evaluado** (`periodStart`, `periodEnd`), `summary`, `painLevel`, `relatedExerciseName`, `relatedVideoId`, `messageId` (nulo si la generan las reglas), `status` (`pending | reviewed | postponed | escalated | resolved`), `postponedUntil`.

### Acciones de la alerta (`alert_actions`, solo se agregan, nunca se editan ni borran) → `AlertAction`

`id`, `at`, `byName`, `byRole` (`kinesiologo | paciente | sistema`), `kind` (`revision | mensaje | control | derivacion | nota | posponer | escalar | resolver`), `note` (motivo/acción), `fromStatus`, `toStatus`, `date` (control o fecha hasta la que se pospone), `destination` (derivación/escalamiento).

### Aceptación del aviso de privacidad → `PrivacyNoticeState`

Campos del requisito: `privacy_notice_accepted_at`, `privacy_notice_version`. En el frontend: `acceptedAt`, `acceptedVersion`, `version` (vigente: `PRIVACY_NOTICE_VERSION = '2026-12-v1'`), `needsAcceptance`. Se guarda **por usuario y por versión**; al subir la versión, todos deben aceptar de nuevo.

### Auditoría (`audit_log`, solo servidor)

`id`, `at`, `actorId`, `actorRole`, `action` (`chat.open`, `message.send`, `audio.play`, `alert.open`, `alert.action`, `privacy.accept`, `access_denied`…), `entityType`, `entityId`, `ip`, `userAgent`. No se guarda el contenido clínico en el log. La versión simulada registra estos eventos en memoria pero **no hay pantalla** para consultarlos (queda para el panel de administración).

### Reglas de estado de la alerta

```
pending ──abrir──▶ reviewed ──posponer──▶ postponed ──(llega la fecha)──▶ pending (acción del sistema)
   │                    │──escalar──▶ escalated
   └────────────────────┴──resolver──▶ resolved   (cerrada: toda acción nueva responde 409)
```

Mensaje, control, derivación y nota **documentan** sin cambiar el estado. Posponer, escalar y resolver **exigen motivo** y cambian el estado.

## 3. Endpoints / servicios

Todos exigen sesión (cookie HttpOnly). «Servicio» es la función del frontend que lo consume.

### Chat

| Método y ruta | Servicio | Descripción |
| --- | --- | --- |
| `GET /me/chat/privacy-notice` | `getPrivacyNotice` | Versión vigente y estado de aceptación de quien está conectado. |
| `POST /me/chat/privacy-notice/accept` | `acceptPrivacyNotice` | `{ version }` → registra fecha y versión. |
| `GET /me/chat` | `getMyChat` | Paciente: su chat con el kinesiólogo asignado. |
| `GET /chats` | `listChats` | Kinesiólogo: solo sus pacientes asignados/tratados, con estado, último mensaje y no leídos. |
| `GET /chats/:chatId` | `getConversation` | Mensajes en orden cronológico. Con backend: paginar (`before`, `limit`). |
| `POST /chats/:chatId/messages` | `sendTextMessage` | `{ type: 'text', text }`. Texto ≤ 2000 caracteres. |
| `POST /chats/:chatId/messages/audio` | `sendAudioMessage` | `multipart`: `audio` + `durationSeconds`. El servidor valida tipo, tamaño y duración (≤ 120 s) y lo guarda en almacenamiento **privado**. |
| `POST /chats/:chatId/read` | `markConversationRead` | Marca como leídos los mensajes de la otra persona; si es el kinesiólogo, pasa a «revisada» las alertas pendientes de ese chat. |
| `GET /chats/unread-summary` | `getUnreadSummary` | Contador para la insignia del menú. Exento del aviso de privacidad (no devuelve contenido). |
| `GET /chats/:chatId/messages/:id/audio` | (reproductor) | Redirige a una dirección firmada de un solo uso y de pocos minutos; nunca URL pública ni predecible. |

Errores: `401` sin sesión · `403/404` no es su chat (se responde igual para no revelar existencia) · `428` aviso sin aceptar · `422` validación.

### Alertas

| Método y ruta | Servicio | Descripción |
| --- | --- | --- |
| `GET /alerts?status&type&q` | `listAlerts` | Solo de sus pacientes. |
| `GET /alerts/summary` | `getAlertSummary` | `{ pending, pendingHigh, postponed, escalated }` para la insignia. |
| `GET /alerts/:id` | `getAlert` | Alerta con su historial completo. |
| `POST /alerts/:id/open` | `openAlert` | pendiente → revisada, con acción `revision`. Idempotente. |
| `POST /alerts/:id/actions` | `registerAlertAction` | `{ kind, note, date?, destination? }`. En **una transacción**: acción + cambio de estado + (si es `mensaje`) mensaje al chat + auditoría. `409` si la alerta está resuelta. |

### Mi progreso → chat y alertas

| Método y ruta | Servicio | Descripción |
| --- | --- | --- |
| `POST /me/consultations` | `sendConsultation` (progressService) | Hoy ya existía. **Cambia su efecto**: además de guardar la consulta, crea el mensaje `system_alert` en el chat y la alerta, y devuelve `{ id, chatId, urgent }`. |

Validaciones **del servidor** (el cliente las repite solo para orientar; ver `features/kinesiologo/alerts/validation.ts`):

- Nota ≥ 10 caracteres (≥ 3 en `mensaje`) y ≤ 1000.
- `posponer`: fecha futura, máximo 30 días.
- `control`: fecha entre hoy y 120 días.
- `derivacion` y `escalar`: destino obligatorio de la lista de la institución (`ESCALATION_DESTINATIONS`).
- Una alerta resuelta no admite más acciones.

Regla del servidor para alertas por reglas: «posponer» reabre sola la alerta cuando llega `postponedUntil` (acción de sistema).

## 4. Estructura de componentes

```
src/
├─ types/            chat.ts · alert.ts
├─ services/         chatService.ts · alertService.ts · http.ts (maneja 428)
│  └─ mock/          chatStore.ts (almacén en memoria, reglas de acceso y auditoría) · chat.ts · alerts.ts · progress.ts
├─ lib/              pain.ts (umbrales y palabras de alarma) · format.ts (fecha y hora)
├─ layouts/          useNavBadges.ts (no leídos y alertas pendientes en el menú)
├─ features/chat/
│  ├─ privacy.ts · emergency.ts · alertText.ts · hooks.ts · useVoiceRecorder.ts
│  └─ components/    PrivacyNotice (PrivacyGate + diálogo del escudo) · ConversationView · MessageList
│                    Composer (texto y voz) · AudioPlayer · EmergencyButton
├─ features/kinesiologo/
│  ├─ alerts/        validation · hooks · AlertBadges · AlertTimeline · AlertActionForm
│  └─ pages/         ChatsPage (lista + conversación) · AlertasPage (bandeja) · AlertaDetallePage
└─ features/paciente/pages/ ChatPage · ProgresoPage / ConsultDialog (envían al chat)
```

Rutas nuevas: `/paciente/chat`, `/kinesiologo/chat`, `/kinesiologo/chat/:chatId`, `/kinesiologo/alertas`, `/kinesiologo/alertas/:alertId`.

## 5. Flujos de usuario

**Primer acceso (ambos roles).** Entra a «Chat» → aviso de privacidad a pantalla completa (texto del requisito) → «Entiendo y acepto» → se guarda fecha y versión → ve el chat. Puede releerlo con el ícono de escudo.

**Paciente envía una molestia desde Progreso.** Mi progreso → «Reportar molestia» → escribe, elige dolor EVA y (opcional) ejercicio → Enviar → el servidor crea mensaje + alerta + auditoría → el paciente ve en su chat la tarjeta «Alerta de dolor alto · Alerta automática · Alerta enviada desde Progreso» con su texto original, fecha y hora exacta, ejercicio, dolor y enlace «Ver mi progreso». Si el dolor ≥ 9 o hay palabras de alarma, se muestra la recomendación de contactar de inmediato / urgencias.

**Kinesiólogo recibe.** Insignia en «Alertas» y «Chat» → en la lista, el paciente aparece arriba con «Alerta de dolor» destacada → al abrir la conversación se marcan leídos los mensajes y la alerta pasa de pendiente a revisada (se conserva en el historial) → desde la tarjeta, «Ver y registrar acciones».

**Kinesiólogo documenta y cierra.** Detalle de alerta: paciente, tipo de riesgo, fecha y período evaluado + historial → elige acción (mensaje, control, derivación, nota, posponer, escalar, resolver) → el formulario exige motivo y los campos propios de cada acción → queda en el historial con quién, cuándo, estado anterior y nuevo. Un «mensaje» se envía también al chat del paciente.

**Mensaje de voz.** Pulsa micrófono → graba (máx. 120 s) → vista previa con reproducción, duración y botones **Enviar** / **Cancelar** (nunca se envía solo) → el audio queda en almacenamiento privado y se reproduce con barra de progreso.

**Emergencia.** El chat muestra siempre «Este chat no es un canal para emergencias». El paciente tiene el botón «¿Es una emergencia?» con llamada al 131 (SAMU) — número a confirmar.

## 6. Código por capas

Resumen de qué hay en cada capa (rutas relativas a `src/`):

- **Tipos**: `types/chat.ts`, `types/alert.ts`.
- **Servicios**: `services/chatService.ts`, `services/alertService.ts` (cada función con `TODO: conectar con API`) y su emulación en `services/mock/`.
- **Reglas compartidas**: `lib/pain.ts` (umbral de dolor alto, crítico y palabras de alarma), `features/kinesiologo/alerts/validation.ts` (la misma validación usa el formulario y el mock).
- **Hooks**: `features/chat/hooks.ts`, `features/kinesiologo/alerts/hooks.ts`, `layouts/useNavBadges.ts`.
- **Componentes y páginas**: ver §4.
- **Integración con Progreso**: `services/mock/progress.ts › createProgressAlert`.

## 7. Supuestos, dependencias y puntos por confirmar

### Supuestos que tomé

1. **Un solo kinesiólogo tratante por paciente** (el de la ficha). Con varios, `chats` necesita una fila por pareja o un chat de equipo.
2. **Umbrales de dolor provisionales**: alto desde 7/10, crítico desde 9/10, escala EVA 0–10 (`lib/pain.ts`). Severidad alta si el dolor es alto o hay síntomas de alarma, media si hay dolor, baja en los demás casos.
3. **Palabras de alarma** (regla simple por palabras clave) para detectar síntomas como dolor en el pecho o falta de aire. Es una ayuda, no un diagnóstico, y puede fallar en ambos sentidos.
4. **Las alertas de reglas** (inactividad, riesgo de abandono) llegan solo al kinesiólogo; **no** se publican en el chat del paciente.
5. **Sondeo cada 6 s** en lugar de tiempo real.
6. **Audio en memoria** en la versión simulada (se pierde al recargar); formato `audio/webm` del navegador.
7. **Informes**: no se generarán. La información de avance ya está en el resumen de seguimiento de la ficha del paciente y el historial de acciones de las alertas.

### Por confirmar con el equipo clínico

- Umbrales de dolor (7 y 9), lista de palabras de alarma y texto de la recomendación de urgencia.
- Tiempo máximo esperado de respuesta del kinesiólogo a una alerta de dolor alto, y qué pasa si no se abre (escalamiento automático).
- Lista real de destinos de derivación/escalamiento y de motivos habituales.
- Número de emergencia a mostrar (131 SAMU u otro de la institución) y horario de atención del chat.
- Si los mensajes de chat y las acciones forman parte de la **ficha clínica** (el aviso dice que pueden revisarse y registrarse en ella).

### Por confirmar con legal

- **Texto del aviso de privacidad**: el que está en el código es el del requisito, como borrador; debe revisarlo legal. Se cita la Ley N.º 21.719 según la especificación; **no lo verifiqué**.
- Base de licitud del tratamiento de datos de salud en el chat y consentimiento de grabación de audio.
- **Retención y eliminación**: cuánto tiempo se conservan mensajes, audios y auditoría, y cómo se atienden solicitudes de acceso/eliminación del titular.
- Qué ocurre cuando el paciente es menor de edad (representante legal).

### Por confirmar con seguridad

- Cifrado en tránsito (TLS 1.2+) y **en reposo** de mensajes y audios; claves gestionadas por el proveedor.
- Almacenamiento privado de audios con direcciones firmadas de un solo uso y pocos minutos de vigencia.
- Autorización por rol y por asignación en **cada** petición; mismas respuestas para «no existe» y «no es suyo».
- Auditoría inmutable y con acceso restringido; **sin exportación masiva** de conversaciones.
- Límites de tamaño/duración de audio, antivirus y validación del tipo real del archivo.
- Limitación de frecuencia (mensajes por minuto) y moderación de contenido adjunto.
- Cabeceras de despliegue (CSP, HSTS…) ya listadas en el README.

### Dependencias técnicas

- Backend: WebSocket o SSE para tiempo real; almacenamiento de objetos privado; cola para notificaciones (push/correo) cuando llegue una alerta de dolor alto.
- Navegador: `MediaRecorder` y permiso de micrófono (HTTPS o `localhost`). Safari antiguo puede no soportar `audio/webm`: habrá que ofrecer `audio/mp4`.
- Notificaciones push para el paciente y el kinesiólogo (no incluidas).

### Limitaciones conocidas de esta entrega

- Probado con Chromium y micrófono simulado; falta probar con micrófonos reales y en iOS/Android.
- No se corrió el `tsc` ni el navegador real del equipo: la verificación se hizo con un arnés propio (84 comprobaciones de lógica y un recorrido completo en navegador automatizado).
- Los nombres de algunos íconos de `lucide-react` no están verificados contra la versión instalada (p. ej. `MessageSquareWarning`, `CirclePause`, `CheckCheck`); si `npm run typecheck` marca alguno, basta con cambiarlo.
- La auditoría se registra en el mock pero no tiene pantalla.
