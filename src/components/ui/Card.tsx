import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-2xl border border-line bg-white p-5', className)} {...rest} />
}

interface SectionHeadingProps {
  eyebrow?: string
  title: string
  action?: ReactNode
  className?: string
}

/** Encabezado de sección: etiqueta pequeña + título + acción opcional. */
export function SectionHeading({ eyebrow, title, action, className }: SectionHeadingProps) {
  return (
    <div className={cn('mb-5 flex items-end justify-between gap-3', className)}>
      <div>
        {eyebrow && <p className="text-xs font-bold uppercase tracking-widest text-leaf-700">{eyebrow}</p>}
        <h2 className="mt-1 text-xl font-bold tracking-tight text-brand-900">{title}</h2>
      </div>
      {action}
    </div>
  )
}
