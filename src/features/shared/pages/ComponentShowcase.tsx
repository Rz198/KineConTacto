import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Clock3, Plus, TriangleAlert, Video } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, SectionHeading } from '@/components/ui/Card'
import { EmergencyNotice } from '@/components/ui/EmergencyNotice'
import { Logo } from '@/components/ui/Logo'
import { ProgressBar, ProgressRing } from '@/components/ui/Progress'
import { EmptyState, ErrorState, LoadingState, Skeleton } from '@/components/ui/StateViews'
import { TextField } from '@/components/ui/TextField'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { paths } from '@/routes/paths'

const swatches = [
  { name: 'brand-900', value: '#0F4C5C', className: 'bg-brand-900' },
  { name: 'brand-600', value: '#147D7A', className: 'bg-brand-600' },
  { name: 'leaf-600', value: '#2E8B57', className: 'bg-leaf-600' },
  { name: 'leaf-300', value: '#7FC8A9', className: 'bg-leaf-300' },
  { name: 'mint-50', value: '#EAF6F2', className: 'bg-mint-50 border border-line' },
  { name: 'ink-soft', value: '#4A5A58', className: 'bg-ink-soft' },
  { name: 'warn-300', value: '#F4C95D', className: 'bg-warn-300' },
  { name: 'danger-500', value: '#D9534F', className: 'bg-danger-500' },
]

/** Solo disponible en desarrollo (/dev/componentes): sirve para revisar el sistema de diseño. */
export default function ComponentShowcase() {
  useDocumentTitle('Componentes')
  const [loading, setLoading] = useState(false)
  const [name, setName] = useState('')

  function simulateLoading() {
    setLoading(true)
    window.setTimeout(() => setLoading(false), 1500)
  }

  return (
    <main className="mx-auto max-w-5xl space-y-8 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Logo />
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-brand-900">Sistema de diseño</h1>
          <p className="mt-1 text-sm text-ink-soft">Componentes base de la Fase 1 (solo visible en desarrollo).</p>
        </div>
        <Link to={paths.login} className="text-sm font-semibold text-brand-600 underline underline-offset-4">
          Ir al login
        </Link>
      </header>

      <Card>
        <SectionHeading eyebrow="Identidad" title="Paleta" />
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {swatches.map((s) => (
            <li key={s.name}>
              <div className={`h-14 rounded-xl ${s.className}`} />
              <p className="mt-2 text-sm font-semibold text-brand-900">{s.name}</p>
              <p className="text-xs text-ink-soft">{s.value}</p>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <SectionHeading eyebrow="Acciones" title="Botones" />
        <div className="flex flex-wrap gap-3">
          <Button>Primario</Button>
          <Button variant="soft">Suave</Button>
          <Button variant="outline">Contorno</Button>
          <Button variant="ghost">Fantasma</Button>
          <Button variant="danger">Eliminar</Button>
          <Button disabled>Deshabilitado</Button>
          <Button loading={loading} onClick={simulateLoading}>
            {loading ? 'Guardando…' : 'Probar carga'}
          </Button>
          <Button size="icon" variant="soft" aria-label="Agregar">
            <Plus className="size-5" aria-hidden="true" />
          </Button>
        </div>
      </Card>

      <Card>
        <SectionHeading eyebrow="Estados" title="Insignias (con ícono, no solo color)" />
        <div className="flex flex-wrap gap-2">
          <Badge tone="success" icon={Check}>Realizado</Badge>
          <Badge tone="warning" icon={Clock3}>Pendiente de revisión</Badge>
          <Badge tone="danger" icon={TriangleAlert}>Riesgo alto</Badge>
          <Badge tone="info" icon={Video}>Procesando</Badge>
          <Badge>Borrador</Badge>
        </div>
      </Card>

      <Card>
        <SectionHeading eyebrow="Mensajes" title="Alertas" />
        <div className="space-y-3">
          <Alert tone="info" title="Información">Tu kinesiólogo/a actualizó tu plan.</Alert>
          <Alert tone="success" title="Listo">Registramos tu sesión.</Alert>
          <Alert tone="warning" title="Atención">Necesitas conexión para subir el video.</Alert>
          <Alert tone="danger" title="Error">No pudimos guardar los cambios. Inténtalo de nuevo.</Alert>
        </div>
      </Card>

      <Card>
        <SectionHeading eyebrow="Formularios" title="Campos" />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Nombre" value={name} onChange={(e) => setName(e.target.value)} hint="Como aparece en tu cédula." />
          <TextField label="Correo" defaultValue="correo-invalido" error="Revisa el correo: debe tener un formato como nombre@correo.cl." />
          <TextField label="Campo deshabilitado" disabled defaultValue="No editable" />
        </div>
      </Card>

      <Card>
        <SectionHeading eyebrow="Progreso" title="Indicadores" />
        <div className="flex flex-wrap items-center gap-8">
          <ProgressRing value={40} />
          <div className="min-w-60 flex-1 space-y-4">
            <ProgressBar value={70} label="Adherencia semanal" />
            <ProgressBar value={25} label="Sesiones completadas" />
          </div>
          <div className="flex items-center gap-3">
            <Avatar name="Dra. Camila Rojas" size="lg" />
            <Avatar name="Antonia Muñóz" />
            <Avatar name="Josefina Araya" size="sm" />
          </div>
        </div>
      </Card>

      <section className="space-y-4">
        <SectionHeading eyebrow="Vistas" title="Cargando, vacío y error" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <LoadingState label="Cargando pacientes…" />
            <div className="space-y-3">
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
            </div>
          </Card>
          <EmptyState title="Aún no hay videos" description="Cuando un paciente envíe uno, aparecerá aquí." />
          <div className="lg:col-span-2">
            <ErrorState onRetry={() => undefined} />
          </div>
        </div>
      </section>

      <EmergencyNotice />
    </main>
  )
}
