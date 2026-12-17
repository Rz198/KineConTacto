import { cn } from '@/lib/cn'

interface LogoProps {
  /** "light" para fondos oscuros. */
  tone?: 'default' | 'light'
  /**
   * "compact": símbolo + nombre en una línea (menús y encabezados).
   * "full": el logo completo, con el nombre bajo el símbolo (pantallas de acceso). Su ancho se fija con `className`.
   */
  variant?: 'compact' | 'full'
  className?: string
}

/** Logo de KineConTacto. Las imágenes están en /public (logo*.png, con fondo transparente). */
export function Logo({ tone = 'default', variant = 'compact', className }: LogoProps) {
  const light = tone === 'light'

  if (variant === 'full') {
    return <img src={light ? '/logo-light.png' : '/logo.png'} alt="KineConTacto" className={cn('h-auto w-40', className)} />
  }

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <img src={light ? '/logo-mark-light.png' : '/logo-mark.png'} alt="" aria-hidden="true" className="size-9 shrink-0" />
      <span className={cn('text-lg font-bold tracking-tight', light ? 'text-white' : 'text-logo')}>KineConTacto</span>
    </div>
  )
}
