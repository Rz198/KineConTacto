export interface EmergencyContact {
  label: string
  /** Texto visible. */
  display: string
  /** Número para el enlace de llamada. */
  tel: string
}

/**
 * Contactos de emergencia que se muestran en «¿Es una emergencia?».
 * Los definitivos (teléfono del centro y del kinesiólogo) los fija la institución.
 */
export const EMERGENCY_CONTACTS: EmergencyContact[] = [{ label: 'SAMU (ambulancia)', display: '131', tel: '131' }]
