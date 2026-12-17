# Soporte: reportes de errores (tickets)

Kinesiólogos y pacientes escriben un reporte cuando algo falla; ven cómo avanza y el **administrador de la plataforma** (software aparte) lo asigna, lo avanza y lo **cierra dejando una resolución**. Este documento recoge el modelo y el contrato que el backend y el panel del administrador deben respetar. El frontend ya está completo con datos simulados (`VITE_USE_MOCKS=true`).

## Ticket

| Campo pedido | Campo (`types/ticket.ts › SupportTicket`) | Notas |
| --- | --- | --- |
| Solicitante | `requesterId`, `requesterName`, `requesterRole` | Lo fija el servidor con la sesión; el cliente nunca lo envía. |
| Categoría | `category` | `aplicacion · camara · videos · chat · alertas · cuenta · datos · otro` |
| Prioridad | `priority` | `baja · media · alta`. La elige quien reporta con una ayuda en lenguaje simple; el administrador puede ajustarla. |
| Descripción | `description` (+ `subject`, resumen de 5–80 caracteres para la lista) | Descripción: 20–2000 caracteres. |
| Estado | `status` | `abierto → en-proceso → cerrado` |
| Responsable | `assigneeName` | `null` = «Sin asignar». Lo asigna el administrador. |
| Fecha | `createdAt` (+ `updatedAt`, `closedAt`) | ISO; las fija el servidor. |
| Resolución | `resolution` | Obligatoria para cerrar (10–2000 caracteres). |

Cada cosa que le pasa al ticket queda en `events` (más antiguo primero) y no se borra: `creado`, `asignado`, `estado`, `comentario`, `cerrado`, cada una con autor, rol, fecha y, si corresponde, estado anterior y nuevo.

`hasUpdate` indica que el equipo de soporte hizo algo que el solicitante todavía no ve. Se apaga al abrir el ticket (`POST /me/tickets/:id/seen`).

## Reglas

- Cada persona ve y escribe **solo sus tickets**. El de otra persona responde `404` (igual que si no existiera).
- El solicitante puede **agregar información** mientras el ticket no esté cerrado (3–1000 caracteres).
- **Cerrar exige una resolución.** Un ticket cerrado no se comenta, reasigna ni vuelve a cerrar (`409`). Si el problema continúa, se escribe un reporte nuevo.
- Asignar un ticket abierto lo pasa a «en proceso».
- Las validaciones del formulario son ayuda de usabilidad: el servidor debe repetirlas (`features/soporte/validation.ts` es la referencia).

## Endpoints

### Solicitante (los usa este frontend)

| Método y ruta | Servicio | Descripción |
| --- | --- | --- |
| `GET /me/tickets?status&category` | `listTickets` | `status`: `abiertos` (sin cerrar) · `todos` · `abierto` · `en-proceso` · `cerrado`. Sin cerrar primero, lo más reciente arriba. |
| `GET /me/tickets/:id` | `getTicket` | Ticket con su historial. |
| `POST /me/tickets` | `createTicket` | `{ category, priority, subject, description }` → ticket creado (abierto, sin responsable). `422` si no valida. |
| `POST /me/tickets/:id/comments` | `addTicketComment` | `{ text }`. `409` si está cerrado. |
| `POST /me/tickets/:id/seen` | `markTicketSeen` | Apaga las novedades. |
| `GET /me/tickets/summary` | `getTicketSummary` | `{ open, updated }` para el indicador del menú. |

### Administrador (panel aparte; sugerido, no lo usa este frontend)

| Método y ruta | Descripción |
| --- | --- |
| `GET /admin/tickets?status&priority&category&assignee` | Todos los tickets. |
| `PATCH /admin/tickets/:id` | `{ assigneeId?, status?, priority? }`. Cada cambio agrega un evento. |
| `POST /admin/tickets/:id/comments` | Responde al solicitante sin cerrar. |
| `POST /admin/tickets/:id/close` | `{ resolution }`. `422` sin resolución · `409` si ya estaba cerrado. Registra `cerrado` con autor y fecha. |

Sugerencias para el servidor: auditar cada cambio, avisar al solicitante cuando haya novedades (hoy solo se ve dentro de la aplicación), y definir plazos de atención por prioridad.

## Interfaz

Las mismas pantallas sirven a los dos roles (`features/soporte/pages`): `SoportePage` (lista con filtros), `NuevoTicketPage` (formulario) y `TicketDetallePage` (avance en tres pasos, resolución destacada, datos del reporte, historial y comentario). Rutas: `/kinesiologo/soporte[/nuevo|/:ticketId]` y `/paciente/soporte[/nuevo|/:ticketId]`. El menú muestra cuántos tickets tienen novedades. `?categoria=camara` en la ruta de nuevo reporte preselecciona la categoría (lo usa «¿Necesitas ayuda?» del ejercicio por cámara).

## Puntos por confirmar

- Categorías y textos de prioridad definitivos (equipo de producto y soporte).
- Plazos de respuesta por prioridad y qué pasa si se vence uno.
- Si un ticket cerrado puede **reabrirse** (hoy se escribe uno nuevo) o si basta con comentar.
- Capturas de pantalla o archivos adjuntos: hoy no se admiten; implican almacenamiento privado y revisión de datos sensibles.
- Si los tickets pueden contener datos personales y cuánto tiempo se conservan (legal y seguridad). Hoy el formulario pide no incluirlos, pero el servidor no puede evitar que se escriban.
- Notificaciones por correo o push al solicitante cuando haya novedades.
