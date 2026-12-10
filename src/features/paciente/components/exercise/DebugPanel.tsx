import { useEffect, useState, type RefObject } from 'react'
import { debugEnabled, type PipelineStats } from '@/features/vision/diagnostics'

interface DebugPanelProps {
  stats: RefObject<PipelineStats>
}

/**
 * Panel técnico del seguimiento de movimiento. Solo aparece con `?debug=1` (o en `npm run dev`
 * si se activa con `?debug=1`). Sirve para ver de un vistazo en qué paso se detiene el flujo.
 */
export function DebugPanel({ stats }: DebugPanelProps) {
  const [snapshot, setSnapshot] = useState<PipelineStats>(stats.current)
  const visible = typeof window !== 'undefined' && debugEnabled() && window.location.search.includes('debug=1')

  useEffect(() => {
    if (!visible) return
    const timer = setInterval(() => setSnapshot({ ...stats.current }), 500)
    return () => clearInterval(timer)
  }, [stats, visible])

  if (!visible) return null
  const rows: [string, string][] = [
    ['Motor de pose', `${snapshot.engine}${snapshot.engineDelegate !== '—' ? ` (${snapshot.engineDelegate})` : ''}`],
    ['WebGL', snapshot.webgl],
    ['Error del motor', snapshot.engineError || '—'],
    ['Video', `${snapshot.videoState} · ${snapshot.videoSize}`],
    ['Canvas', snapshot.canvasSize],
    ['Bucle de cuadros', `${snapshot.loop} · ${snapshot.frames} cuadros · ${snapshot.fps.toFixed(1)} fps`],
    ['Puntos detectados', String(snapshot.landmarks)],
    ['Errores de detección', `${snapshot.detectErrors}${snapshot.lastDetectError ? ` · ${snapshot.lastDetectError}` : ''}`],
    ['Análisis', snapshot.stage],
    ['Grabación', `${snapshot.recorder} · ${Math.round(snapshot.recorderBytes / 1024)} KB`],
  ]
  return (
    <aside aria-label="Diagnóstico técnico" className="rounded-xl border border-line bg-white p-3 text-xs text-ink-soft">
      <p className="mb-2 font-bold text-brand-900">Diagnóstico (?debug=1)</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-semibold">{label}</dt>
            <dd className="break-words font-mono">{value}</dd>
          </div>
        ))}
      </dl>
    </aside>
  )
}
