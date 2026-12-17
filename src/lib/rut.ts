/** Deja solo dígitos y K: "12.345.678-5" → "123456785". */
export function normalizeRut(value: string): string {
  return value.replace(/[^0-9kK]/g, '').toUpperCase()
}

/** Dígito verificador (módulo 11) del cuerpo numérico de un RUT. */
export function computeRutDv(body: number | string): string {
  const digits = String(body).replace(/\D/g, '')
  let sum = 0
  let factor = 2
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    sum += Number(digits.charAt(i)) * factor
    factor = factor === 7 ? 2 : factor + 1
  }
  const remainder = 11 - (sum % 11)
  if (remainder === 11) return '0'
  if (remainder === 10) return 'K'
  return String(remainder)
}

/** "123456785" → "12.345.678-5". */
export function formatRut(value: string): string {
  const clean = normalizeRut(value)
  if (clean.length < 2) return clean
  const body = clean.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${body}-${clean.slice(-1)}`
}

/** Arma un RUT válido y formateado a partir del cuerpo numérico. */
export function buildRut(body: number): string {
  return formatRut(`${body}${computeRutDv(body)}`)
}

export function isValidRut(value: string): boolean {
  const clean = normalizeRut(value)
  if (clean.length < 2) return false
  return computeRutDv(clean.slice(0, -1)) === clean.slice(-1)
}

/** Da formato mientras se escribe (máximo 9 caracteres: 8 dígitos + verificador). */
export function formatRutInput(value: string): string {
  return formatRut(normalizeRut(value).slice(0, 9))
}

/** Forma para enviar a la API: sin puntos y con guion (12345678-5). */
export function toApiRut(value: string): string {
  const clean = normalizeRut(value)
  if (clean.length < 2) return clean
  return `${clean.slice(0, -1)}-${clean.slice(-1)}`
}
