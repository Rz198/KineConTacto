import { useId, useState, type MouseEvent } from 'react'
import { Card } from '@/components/ui/Card'
import { formatClock } from '@/lib/format'
import { flagLabels, type AnalysisEvent, type VideoAnalysis } from '@/types/vision'
import { AnalysisBadge } from './AnalysisBadge'

const eventKindLabels: Record<AnalysisEvent['kind'], string> = {
  compensacion: 'Compensación',
  rango: 'Rango',
  velocidad: 'Velocidad',
}

const W = 640
const H = 200
const PAD = { left: 40, right: 12, top: 12, bottom: 28 }

interface ChartProps {
  analysis: VideoAnalysis
  onSeek: (seconds: number) => void
}

/** Movimiento a lo largo del video, con la línea del objetivo. Pasar el cursor muestra el valor; hacer clic salta a ese momento. */
function MovementChart({ analysis, onSeek }: ChartProps) {
  const { series, unit, targetValue, durationSeconds, repetitions } = analysis
  const [hover, setHover] = useState<number | null>(null)
  const duration = Math.max(1, durationSeconds, series.at(-1)?.t ?? 0)
  const yMax = Math.max(targetValue * 1.15, analysis.maxValue * 1.1, 1)
  const x = (t: number) => PAD.left + (t / duration) * (W - PAD.left - PAD.right)
  const y = (v: number) => PAD.top + (1 - v / yMax) * (H - PAD.top - PAD.bottom)
  const path = series.map((s, i) => `${i === 0 ? 'M' : 'L'}${x(s.t).toFixed(1)},${y(s.value).toFixed(1)}`).join(' ')
  const ticks = [0, 0.5, 1].map((f) => Math.round(yMax * f))

  function toSeconds(event: MouseEvent<SVGSVGElement>): number {
    const box = event.currentTarget.getBoundingClientRect()
    const ratio = ((event.clientX - box.left) / box.width) * W
    return Math.min(duration, Math.max(0, ((ratio - PAD.left) / (W - PAD.left - PAD.right)) * duration))
  }

  const nearest = hover === null || series.length === 0 ? null : series.reduce((a, b) => (Math.abs(b.t - hover) < Math.abs(a.t - hover) ? b : a))

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Gráfico de ${analysis.metricLabel.toLowerCase()} durante el video. Máximo ${Math.round(analysis.maxValue)}${unit}; objetivo ${targetValue}${unit}. El detalle está en la lista de momentos y en la tabla por repetición.`}
      className="h-auto w-full cursor-crosshair touch-pan-y"
      onPointerMove={(event) => setHover(toSeconds(event))}
      onPointerLeave={() => setHover(null)}
      onClick={(event) => onSeek(toSeconds(event))}
    >
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} className="stroke-line" strokeWidth="1" />
          <text x={PAD.left - 6} y={y(tick) + 4} textAnchor="end" className="fill-ink-soft text-[11px]">
            {tick}
            {unit}
          </text>
        </g>
      ))}
      <line
        x1={PAD.left}
        x2={W - PAD.right}
        y1={y(targetValue)}
        y2={y(targetValue)}
        className="stroke-leaf-700"
        strokeWidth="1.5"
        strokeDasharray="5 4"
      />
      <text x={W - PAD.right} y={y(targetValue) - 5} textAnchor="end" className="fill-leaf-700 text-[11px] font-semibold">
        Objetivo {targetValue}
        {unit}
      </text>
      {path && <path d={path} fill="none" className="stroke-brand-600" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />}
      {repetitions.map((rep) => (
        <circle
          key={rep.index}
          cx={x(rep.peakSeconds)}
          cy={y(rep.peakValue)}
          r="4"
          className={rep.reachedTarget ? 'fill-leaf-600' : 'fill-warn-800'}
          stroke="white"
          strokeWidth="2"
        />
      ))}
      {[0, 0.25, 0.5, 0.75, 1].map((f) => (
        <text key={f} x={x(duration * f)} y={H - 8} textAnchor="middle" className="fill-ink-soft text-[11px]">
          {formatClock(Math.round(duration * f))}
        </text>
      ))}
      {nearest && (
        <g pointerEvents="none">
          <line x1={x(nearest.t)} x2={x(nearest.t)} y1={PAD.top} y2={H - PAD.bottom} className="stroke-brand-900" strokeWidth="1" opacity="0.4" />
          <circle cx={x(nearest.t)} cy={y(nearest.value)} r="4" className="fill-brand-900" stroke="white" strokeWidth="2" />
          <text
            x={Math.min(W - PAD.right - 4, Math.max(PAD.left + 4, x(nearest.t) + 8))}
            y={PAD.top + 10}
            className="fill-brand-900 text-[12px] font-bold"
          >
            {formatClock(Math.round(nearest.t))} · {Math.round(nearest.value)}
            {unit}
          </text>
        </g>
      )}
    </svg>
  )
}

interface AnalysisCardProps {
  analysis: VideoAnalysis
  onSeek: (seconds: number) => void
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{label}</dt>
      <dd className="mt-0.5 text-lg font-bold text-brand-900">{value}</dd>
      {hint && <dd className="text-xs text-ink-soft">{hint}</dd>}
    </div>
  )
}

/**
 * Análisis automático del video (visión por computador). Es un apoyo a la revisión, no un diagnóstico:
 * el criterio clínico es del kinesiólogo.
 */
export function AnalysisCard({ analysis, onSeek }: AnalysisCardProps) {
  const headingId = useId()
  const { unit } = analysis
  const unanalyzable = analysis.overall === 'sin-datos'
  const coveragePct = Math.round(analysis.coverage * 100)

  return (
    <Card aria-labelledby={headingId} role="region" className="mt-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={headingId} className="text-base font-bold text-brand-900">
          Análisis automático
        </h2>
        <AnalysisBadge overall={analysis.overall} />
      </div>
      <p className="mt-2 text-xs leading-relaxed text-ink-soft">
        Apoyo a tu revisión, calculado con visión por computador en el dispositivo del paciente. No reemplaza tu criterio clínico.
      </p>

      {unanalyzable ? (
        <p className="mt-4 rounded-xl bg-mint-50 p-4 text-sm leading-relaxed text-ink">
          No se vio el cuerpo con suficiente claridad para medir el movimiento (visible en el {coveragePct}% del video). Revisa el video
          directamente.
        </p>
      ) : (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat
              label="Repeticiones"
              value={`${analysis.repsDetected} de ${analysis.repsPrescribed}`}
              hint="detectadas / indicadas"
            />
            <Stat
              label="Llegó al objetivo"
              value={`${analysis.repsReachedTarget} de ${analysis.repsDetected}`}
              hint={`objetivo ${analysis.targetValue}${unit}`}
            />
            <Stat label="Máximo" value={`${Math.round(analysis.maxValue)}${unit}`} hint={analysis.metricLabel} />
            <Stat label={unit === '°' ? 'Ángulo promedio' : 'Distancia promedio'} value={`${Math.round(analysis.meanPeak)}${unit}`} hint="por repetición" />
          </dl>

          <div className="mt-5">
            <MovementChart analysis={analysis} onSeek={onSeek} />
            <p className="mt-1 text-xs text-ink-soft">Haz clic en el gráfico para ir a ese momento del video.</p>
          </div>

          <section aria-label="Momentos a revisar" className="mt-5">
            <h3 className="text-sm font-bold text-brand-900">Momentos a revisar</h3>
            {analysis.events.length === 0 ? (
              <p className="mt-2 text-sm text-ink-soft">No se detectaron compensaciones ni cambios de ritmo.</p>
            ) : (
              <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
                {analysis.events.map((event) => (
                  <li key={event.id}>
                    <button
                      type="button"
                      onClick={() => onSeek(event.seconds)}
                      className="flex min-h-11 w-full items-start gap-3 px-3 py-2.5 text-left hover:bg-mint-50"
                    >
                      <span className="mt-0.5 shrink-0 rounded-md bg-mint-100 px-2 py-0.5 text-xs font-bold tabular-nums text-brand-700">
                        {formatClock(Math.round(event.seconds))}
                      </span>
                      <span className="min-w-0 text-sm">
                        <span className="font-semibold text-brand-900">
                          <span className="sr-only">{eventKindLabels[event.kind]}: </span>
                          {event.label}
                        </span>
                        {event.detail && <span className="block text-ink-soft">{event.detail}</span>}
                        <span className="sr-only">. Ir a este momento del video.</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <details className="mt-5 rounded-xl border border-line">
            <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-bold text-brand-900">
              Detalle por repetición
            </summary>
            <div className="overflow-x-auto px-3 pb-3">
              <table className="w-full min-w-[28rem] text-left text-sm">
                <caption className="sr-only">Resultado de cada repetición detectada</caption>
                <thead>
                  <tr className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
                    <th scope="col" className="py-2 pr-3 font-semibold">N.º</th>
                    <th scope="col" className="py-2 pr-3 font-semibold">Serie</th>
                    <th scope="col" className="py-2 pr-3 font-semibold">Inicio</th>
                    <th scope="col" className="py-2 pr-3 font-semibold">Pico</th>
                    <th scope="col" className="py-2 font-semibold">Correcciones</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.repetitions.map((rep) => (
                    <tr key={rep.index} className="border-b border-line last:border-0">
                      <td className="py-2 pr-3 font-semibold text-brand-900">{rep.index}</td>
                      <td className="py-2 pr-3">{rep.set}</td>
                      <td className="py-2 pr-3 tabular-nums">
                        <button
                          type="button"
                          onClick={() => onSeek(rep.startSeconds)}
                          className="inline-flex min-h-11 items-center font-semibold text-brand-700 underline underline-offset-2"
                        >
                          {formatClock(Math.round(rep.startSeconds))}
                        </button>
                      </td>
                      <td className="py-2 pr-3">
                        {Math.round(rep.peakValue)}
                        {unit} · {rep.reachedTarget ? 'llegó al objetivo' : 'no llegó'}
                      </td>
                      <td className="py-2">{rep.flags.length > 0 ? rep.flags.map((f) => flagLabels[f].label).join(', ') : 'Ninguna'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}

      <p className="mt-4 text-xs text-ink-soft">
        Video visible en el {coveragePct}% del tiempo · motor: {analysis.engine}
      </p>
    </Card>
  )
}
