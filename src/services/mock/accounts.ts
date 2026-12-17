import type { AuthUser } from '@/types'

/**
 * SOLO PARA DESARROLLO: cuentas ficticias mientras no exista backend.
 * Esta lista solo se carga cuando VITE_USE_MOCKS !== 'false'. Con la API real
 * este archivo no se usa y no debe contener datos reales.
 */
export interface MockAccount extends AuthUser {
  password: string
}

export const mockAccounts: MockAccount[] = [
  {
    id: 'KIN-001',
    name: 'Dra. Camila Rojas',
    email: 'kinesiologo@kinecontacto.demo',
    password: 'Demo123!',
    role: 'kinesiologo',
    organization: 'Centro Movimiento Activo',
  },
  {
    id: 'PAC-001',
    name: 'Antonia Muñóz',
    email: 'paciente@kinecontacto.demo',
    password: 'Demo123!',
    role: 'paciente',
    organization: 'Centro Movimiento Activo',
  },
]
