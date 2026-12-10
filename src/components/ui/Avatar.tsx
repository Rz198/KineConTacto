import { cn } from '@/lib/cn'
import { getInitials } from '@/lib/format'

interface AvatarProps {
  name: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizes = { sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-14 text-lg' }

export function Avatar({ name, size = 'md', className }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-mint-100 font-bold text-brand-700',
        sizes[size],
        className,
      )}
    >
      {getInitials(name)}
    </span>
  )
}
