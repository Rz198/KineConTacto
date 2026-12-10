import { Activity } from 'lucide-react'
import { cn } from '@/lib/cn'

interface LogoProps {
  /** "light" para fondos oscuros. */
  tone?: 'default' | 'light'
  className?: string
}

export function Logo({ tone = 'default', className }: LogoProps) {
  const light = tone === 'light'
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'flex size-9 items-center justify-center rounded-xl',
          light ? 'bg-white/15 text-white' : 'bg-mint-50 text-brand-600',
        )}
      >
        <Activity className="size-5" />
      </span>
      <span className={cn('text-lg font-bold tracking-tight', light ? 'text-white' : 'text-brand-900')}>
        Kine<span className={light ? 'text-leaf-300' : 'text-leaf-600'}>ConTacto</span>
      </span>
    </div>
  )
}
