import {
  Bell,
  CreditCard,
  Dumbbell,
  FileText,
  House,
  LifeBuoy,
  MessageCircle,
  ShieldCheck,
  TrendingUp,
  Users,
  Video,
  type LucideIcon,
} from 'lucide-react'
import { paths } from './paths'

export interface NavItem {
  to: string
  label: string
  /** Etiqueta corta para la barra inferior móvil. */
  shortLabel?: string
  icon: LucideIcon
  /** Coincidencia exacta (para la ruta índice de cada espacio). */
  end?: boolean
  /** Aparece en la barra inferior del paciente. */
  primary?: boolean
}

/**
 * Portal del kinesiólogo. "Planes terapéuticos" y "Catálogo de ejercicios" NO van en el menú:
 * el plan se abre desde la ficha clínica de cada paciente y el catálogo, desde el plan.
 */
export const kinesiologoNav: NavItem[] = [
  { to: paths.kine.pacientes, label: 'Pacientes', icon: Users, end: true },
  { to: paths.kine.videos, label: 'Videos por revisar', icon: Video },
  { to: paths.kine.chat, label: 'Chat', icon: MessageCircle },
  { to: paths.kine.alertas, label: 'Alertas y seguimiento', icon: Bell },
  { to: paths.kine.informes, label: 'Informes', icon: FileText },
  { to: paths.kine.soporte, label: 'Soporte', icon: LifeBuoy },
  { to: paths.kine.suscripcion, label: 'Mi suscripción', icon: CreditCard },
]

/** PWA del paciente. Los marcados "primary" van en la barra inferior. */
export const pacienteNav: NavItem[] = [
  { to: paths.paciente.inicio, label: 'Inicio', shortLabel: 'Inicio', icon: House, end: true, primary: true },
  { to: paths.paciente.rutina, label: 'Mi rutina', shortLabel: 'Rutina', icon: Dumbbell, primary: true },
  { to: paths.paciente.progreso, label: 'Mi progreso', shortLabel: 'Progreso', icon: TrendingUp, primary: true },
  {
    to: paths.paciente.chat,
    label: 'Chat con mi kinesiólogo',
    shortLabel: 'Chat',
    icon: MessageCircle,
    primary: true,
  },
  { to: paths.paciente.notificaciones, label: 'Notificaciones', icon: Bell },
  { to: paths.paciente.soporte, label: 'Soporte', icon: LifeBuoy },
  { to: paths.paciente.cuenta, label: 'Mi cuenta y privacidad', icon: ShieldCheck },
]
