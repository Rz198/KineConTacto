import { Link, type LinkProps } from 'react-router-dom'
import { cn } from '@/lib/cn'
import { buttonStyles, type ButtonSize, type ButtonVariant } from './Button'

interface ButtonLinkProps extends LinkProps {
  variant?: ButtonVariant
  size?: ButtonSize
}

/** Enlace de navegación con la apariencia de un botón (navegar es un enlace, no un botón). */
export function ButtonLink({ variant, size, className, ...rest }: ButtonLinkProps) {
  return <Link className={cn(buttonStyles(variant, size), className)} {...rest} />
}
