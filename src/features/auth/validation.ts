export interface LoginErrors {
  email?: string
  password?: string
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const PASSWORD_MIN_LENGTH = 12
export const PASSWORD_MAX_LENGTH = 128

/**
 * Validación de formato antes de enviar. Es solo experiencia de usuario:
 * el backend debe volver a validar todo (no se confía en el cliente).
 */
export function validateEmail(email: string): string | undefined {
  const clean = email.trim()
  if (!clean) return 'Escribe tu correo electrónico.'
  if (clean.length > 254 || !EMAIL_PATTERN.test(clean))
    return 'Revisa el correo: debe tener un formato como nombre@correo.cl.'
  return undefined
}

/** Paciente y kinesiólogo ingresan con correo y contraseña. */
export function validateLogin(email: string, password: string): LoginErrors {
  const errors: LoginErrors = {}
  const emailError = validateEmail(email)
  if (emailError) errors.email = emailError

  if (!password) errors.password = 'Escribe tu contraseña.'
  else if (password.length > PASSWORD_MAX_LENGTH) errors.password = 'La contraseña es demasiado larga.'

  return errors
}

// ── Contraseña nueva ───────────────────────────────────────────────────────────

export interface PasswordCheck {
  id: string
  label: string
  met: boolean
}

/** Requisitos de la contraseña nueva, para mostrarlos como lista que se va cumpliendo. */
export function getPasswordChecks(password: string): PasswordCheck[] {
  return [
    { id: 'length', label: `Al menos ${PASSWORD_MIN_LENGTH} caracteres`, met: password.length >= PASSWORD_MIN_LENGTH },
    { id: 'letter', label: 'Al menos una letra', met: /\p{L}/u.test(password) },
    { id: 'number', label: 'Al menos un número', met: /\d/.test(password) },
  ]
}

export interface NewPasswordErrors {
  password?: string
  confirm?: string
}

export function validateNewPassword(password: string, confirm: string): NewPasswordErrors {
  const errors: NewPasswordErrors = {}

  if (!password) errors.password = 'Escribe tu nueva contraseña.'
  else if (password.length > PASSWORD_MAX_LENGTH) errors.password = 'La contraseña es demasiado larga.'
  else if (getPasswordChecks(password).some((check) => !check.met))
    errors.password = 'La contraseña todavía no cumple todos los requisitos.'

  if (!confirm) errors.confirm = 'Repite la contraseña para confirmarla.'
  else if (confirm !== password) errors.confirm = 'Las contraseñas no coinciden.'

  return errors
}
