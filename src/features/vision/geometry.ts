import type { PoseLandmark } from './landmarks'

export type Vec3 = [number, number, number]

export const toVec = (l: PoseLandmark): Vec3 => [l.x, l.y, l.z]
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const length = (a: Vec3): number => Math.hypot(a[0], a[1], a[2])
export const distance = (a: Vec3, b: Vec3): number => length(sub(a, b))
export const midpoint = (a: Vec3, b: Vec3): Vec3 => scale(add(a, b), 0.5)

export function normalize(a: Vec3): Vec3 {
  const len = length(a)
  return len === 0 ? [0, 0, 0] : scale(a, 1 / len)
}

/** Ángulo entre dos vectores, en grados (0–180). */
export function angleBetween(a: Vec3, b: Vec3): number {
  const la = length(a)
  const lb = length(b)
  if (la === 0 || lb === 0) return 0
  const cos = Math.min(1, Math.max(-1, dot(a, b) / (la * lb)))
  return (Math.acos(cos) * 180) / Math.PI
}

/** Ángulo en la articulación `b` formada por los puntos a–b–c (por ejemplo, el del codo). */
export function jointAngle(a: Vec3, b: Vec3, c: Vec3): number {
  return angleBetween(sub(a, b), sub(c, b))
}

/** Proyección de `v` sobre el plano perpendicular a `normal` (que debe ser unitario). */
export function projectOnPlane(v: Vec3, normal: Vec3): Vec3 {
  return sub(v, scale(normal, dot(v, normal)))
}

/** Suavizado exponencial: reduce el temblor de los puntos entre cuadros. */
export class Ema {
  private current: number | null = null

  constructor(private readonly alpha: number) {}

  next(value: number): number {
    this.current = this.current === null ? value : this.current + this.alpha * (value - this.current)
    return this.current
  }

  reset(): void {
    this.current = null
  }
}

export const round1 = (n: number): number => Math.round(n * 10) / 10
export const round2 = (n: number): number => Math.round(n * 100) / 100
