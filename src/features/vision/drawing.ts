import { MIN_VISIBILITY, POSE_CONNECTIONS, sideIndices, type PoseLandmark, type Side } from './landmarks'

/** Los puntos de cara, manos y pies se dibujan si se ven; con menos confianza que el resto para no perder el esqueleto. */
const DRAW_VISIBILITY = 0.3

export interface DrawStyle {
  /** El brazo que se ejercita se resalta; en ámbar si hay una corrección pendiente. */
  warn: boolean
  /** Muestra el ángulo del hombro (cadera–hombro–codo) y del codo. Por defecto sí. */
  angles?: boolean
}

type Point = readonly [number, number]

/** Ángulo en grados en `b` formado por a–b–c, medido en píxeles (no en coordenadas normalizadas, que distorsionan). */
function angleAt(a: Point, b: Point, c: Point): number {
  const v1x = a[0] - b[0]
  const v1y = a[1] - b[1]
  const v2x = c[0] - b[0]
  const v2y = c[1] - b[1]
  const norm = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y)
  if (norm === 0) return 0
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / norm))
  return (Math.acos(cos) * 180) / Math.PI
}

/**
 * Texto legible sobre cualquier fondo. El canvas se muestra como espejo (CSS), así que el texto se voltea de
 * vuelta para que no salga al revés.
 */
function drawLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, size: number): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(-1, 1)
  ctx.font = `700 ${size}px system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = Math.max(3, size / 4)
  ctx.strokeStyle = 'rgba(0,0,0,0.75)'
  ctx.strokeText(text, 0, 0)
  ctx.fillStyle = color
  ctx.fillText(text, 0, 0)
  ctx.restore()
}

/** Arco en `b` entre las direcciones hacia `a` y hacia `c`, con el valor del ángulo al lado. */
function drawAngle(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  c: Point,
  color: string,
  radius: number,
  fontSize: number,
): void {
  const start = Math.atan2(a[1] - b[1], a[0] - b[0])
  const end = Math.atan2(c[1] - b[1], c[0] - b[0])
  let diff = end - start
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2

  ctx.beginPath()
  ctx.moveTo(b[0], b[1])
  ctx.arc(b[0], b[1], radius, start, start + diff, diff < 0)
  ctx.closePath()
  ctx.fillStyle = `${color}55`
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = color
  ctx.stroke()

  const mid = start + diff / 2
  const labelRadius = radius + fontSize * 1.1
  drawLabel(
    ctx,
    `${Math.round(angleAt(a, b, c))}°`,
    b[0] + Math.cos(mid) * labelRadius,
    b[1] + Math.sin(mid) * labelRadius,
    '#FFFFFF',
    fontSize,
  )
}

/**
 * Dibuja el esqueleto completo (33 puntos) sobre un canvas del mismo tamaño que el video, y los ángulos de los
 * brazos respecto del tronco. Siempre se dibuja lo que el modelo detecta, aunque el análisis todavía no cuente.
 */
export function drawPose(
  ctx: CanvasRenderingContext2D,
  landmarks: readonly PoseLandmark[],
  side: Side,
  style: DrawStyle,
): void {
  const { width, height } = ctx.canvas
  ctx.clearRect(0, 0, width, height)
  if (landmarks.length < 33) return

  const idx = sideIndices(side)
  const active = new Set([idx.shoulder, idx.elbow, idx.wrist])
  const base = Math.max(2.5, width / 260)
  const visible = (i: number) => (landmarks[i]?.visibility ?? 1) >= DRAW_VISIBILITY
  const trusted = (i: number) => (landmarks[i]?.visibility ?? 1) >= MIN_VISIBILITY
  const point = (i: number): Point => [(landmarks[i]?.x ?? 0) * width, (landmarks[i]?.y ?? 0) * height]
  const highlight = style.warn ? '#F59E0B' : '#34D399'

  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  for (const [a, b] of POSE_CONNECTIONS) {
    if (!visible(a) || !visible(b)) continue
    const isActive = active.has(a) && active.has(b)
    const [ax, ay] = point(a)
    const [bx, by] = point(b)
    // Contorno oscuro para que se vea sobre fondos claros y oscuros.
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'
    ctx.lineWidth = (isActive ? base * 2 : base) + 3
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.lineTo(bx, by)
    ctx.stroke()
    ctx.strokeStyle = isActive ? highlight : 'rgba(255,255,255,0.9)'
    ctx.lineWidth = isActive ? base * 2 : base
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.lineTo(bx, by)
    ctx.stroke()
  }

  for (let i = 0; i < 33; i += 1) {
    if (!visible(i)) continue
    const [x, y] = point(i)
    ctx.fillStyle = active.has(i) ? highlight : '#FFFFFF'
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(x, y, active.has(i) ? base * 1.6 : base * 1.1, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }

  if (style.angles === false) return
  const fontSize = Math.max(15, width / 38)
  const radius = Math.max(22, width / 17)
  // Hombro: ángulo entre el tronco (cadera→hombro) y el brazo (hombro→codo). Codo: entre brazo y antebrazo.
  if (trusted(idx.hip) && trusted(idx.shoulder) && trusted(idx.elbow)) {
    drawAngle(ctx, point(idx.hip), point(idx.shoulder), point(idx.elbow), highlight, radius, fontSize)
  }
  if (trusted(idx.shoulder) && trusted(idx.elbow) && trusted(idx.wrist)) {
    drawAngle(ctx, point(idx.shoulder), point(idx.elbow), point(idx.wrist), '#38BDF8', radius * 0.7, fontSize * 0.9)
  }
  // El otro brazo se muestra más discreto (solo el hombro) para comparar lado a lado.
  if (trusted(idx.otherHip) && trusted(idx.otherShoulder) && trusted(idx.otherElbow)) {
    drawAngle(ctx, point(idx.otherHip), point(idx.otherShoulder), point(idx.otherElbow), '#CBD5E1', radius * 0.6, fontSize * 0.85)
  }
}

export function clearPose(ctx: CanvasRenderingContext2D): void {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
}
