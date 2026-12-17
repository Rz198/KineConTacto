import { lazy, Suspense } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { LoadingState } from '@/components/ui/StateViews'
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage'
import { LoginPage } from '@/features/auth/LoginPage'
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage'
import { AlertaDetallePage } from '@/features/kinesiologo/pages/AlertaDetallePage'
import { AlertasPage } from '@/features/kinesiologo/pages/AlertasPage'
import { ChatsPage } from '@/features/kinesiologo/pages/ChatsPage'
import { FichaPacientePage } from '@/features/kinesiologo/pages/FichaPacientePage'
import { PacientesPage } from '@/features/kinesiologo/pages/PacientesPage'
import { PlanTerapeuticoPage } from '@/features/kinesiologo/pages/PlanTerapeuticoPage'
import { RevisionVideoPage } from '@/features/kinesiologo/pages/RevisionVideoPage'
import { VideosPorRevisarPage } from '@/features/kinesiologo/pages/VideosPorRevisarPage'
import { ChatPage } from '@/features/paciente/pages/ChatPage'
import { EjercicioPage } from '@/features/paciente/pages/EjercicioPage'
import { InicioPage } from '@/features/paciente/pages/InicioPage'
import { ProgresoPage } from '@/features/paciente/pages/ProgresoPage'
import { RutinaPage } from '@/features/paciente/pages/RutinaPage'
import { AccessDeniedPage } from '@/features/shared/pages/AccessDeniedPage'
import { ComingSoonPage } from '@/features/shared/pages/ComingSoonPage'
import { NuevoTicketPage } from '@/features/soporte/pages/NuevoTicketPage'
import { SoportePage } from '@/features/soporte/pages/SoportePage'
import { TicketDetallePage } from '@/features/soporte/pages/TicketDetallePage'
import { NotFoundPage } from '@/features/shared/pages/NotFoundPage'
import { AuthLayout } from '@/layouts/AuthLayout'
import { KinesiologoLayout } from '@/layouts/KinesiologoLayout'
import { PacienteLayout } from '@/layouts/PacienteLayout'
import { RequireRole } from './RequireRole'
import { RootRedirect } from './RootRedirect'
import { paths } from './paths'

// La biblioteca de componentes solo existe en desarrollo: no entra al bundle de producción.
const ComponentShowcase = lazy(() => import('@/features/shared/pages/ComponentShowcase'))

export const router = createBrowserRouter([
  { path: paths.root, element: <RootRedirect /> },

  // ── Acceso (público) ───────────────────────────────────────────────────────
  {
    element: <AuthLayout />,
    children: [
      { path: paths.login, element: <LoginPage /> },
      { path: paths.forgotPassword, element: <ForgotPasswordPage /> },
      { path: paths.resetPassword, element: <ResetPasswordPage /> },
    ],
  },
  { path: paths.accessDenied, element: <AccessDeniedPage /> },

  ...(import.meta.env.DEV
    ? [
        {
          path: paths.devShowcase,
          element: (
            <Suspense fallback={<LoadingState />}>
              <ComponentShowcase />
            </Suspense>
          ),
        },
      ]
    : []),

  // ── Portal del kinesiólogo ─────────────────────────────────────────────────
  {
    element: <RequireRole role="kinesiologo" />,
    children: [
      {
        path: paths.kine.base,
        element: <KinesiologoLayout />,
        children: [
          { index: true, element: <PacientesPage /> },
          { path: 'pacientes/:patientId', element: <FichaPacientePage /> },
          { path: 'pacientes/:patientId/plan', element: <PlanTerapeuticoPage /> },
          { path: 'videos', element: <VideosPorRevisarPage /> },
          { path: 'videos/:videoId', element: <RevisionVideoPage /> },
          { path: 'chat', element: <ChatsPage /> },
          { path: 'chat/:chatId', element: <ChatsPage /> },
          { path: 'alertas', element: <AlertasPage /> },
          { path: 'alertas/:alertId', element: <AlertaDetallePage /> },
          { path: 'soporte', element: <SoportePage role="kinesiologo" /> },
          { path: 'soporte/nuevo', element: <NuevoTicketPage role="kinesiologo" /> },
          { path: 'soporte/:ticketId', element: <TicketDetallePage role="kinesiologo" /> },
        ],
      },
    ],
  },

  // ── PWA del paciente ───────────────────────────────────────────────────────
  {
    element: <RequireRole role="paciente" />,
    children: [
      {
        path: paths.paciente.base,
        element: <PacienteLayout />,
        children: [
          { index: true, element: <InicioPage /> },
          { path: 'rutina', element: <RutinaPage /> },
          { path: 'progreso', element: <ProgresoPage /> },
          { path: 'chat', element: <ChatPage /> },
          { path: 'notificaciones', element: <ComingSoonPage title="Notificaciones" phase={4} /> },
          { path: 'soporte', element: <SoportePage role="paciente" /> },
          { path: 'soporte/nuevo', element: <NuevoTicketPage role="paciente" /> },
          { path: 'soporte/:ticketId', element: <TicketDetallePage role="paciente" /> },
          { path: 'cuenta', element: <ComingSoonPage title="Mi cuenta y privacidad" phase={4} /> },
        ],
      },
      // Pantalla inmersiva del ejercicio: fuera del layout con menú para ocupar toda la pantalla.
      { path: `${paths.paciente.base}/rutina/:exerciseId`, element: <EjercicioPage /> },
    ],
  },

  { path: '*', element: <NotFoundPage /> },
])
