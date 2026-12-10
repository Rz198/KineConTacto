import type { ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Lock, ShieldCheck } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Card } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { ErrorState, Skeleton } from '@/components/ui/StateViews'
import { formatDateTime } from '@/lib/format'
import { acceptPrivacyNotice, getPrivacyNotice } from '@/services/chatService'
import type { PrivacyNoticeState } from '@/types/chat'
import { chatKeys } from '../hooks'
import { PRIVACY_NOTICE_INTRO, PRIVACY_NOTICE_POINTS } from '../privacy'

/** Texto del aviso: el mismo en la primera aceptación y al volver a consultarlo. */
export function PrivacyNoticeContent() {
  return (
    <div className="flex flex-col gap-3 text-sm leading-relaxed text-ink">
      <p>{PRIVACY_NOTICE_INTRO}</p>
      <ul className="flex flex-col gap-2">
        {PRIVACY_NOTICE_POINTS.map((point) => (
          <li key={point} className="flex gap-2">
            <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-600" />
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function usePrivacyNotice() {
  return useQuery({ queryKey: chatKeys.privacy, queryFn: getPrivacyNotice, staleTime: 5 * 60_000 })
}

interface PrivacyGateProps {
  /** A dónde vuelve la persona si decide no aceptar. */
  backTo: string
  children: ReactNode
}

/**
 * Puerta de entrada al chat: mientras la persona no haya aceptado la versión vigente del aviso,
 * no se muestra ninguna conversación (y el servidor tampoco las entrega).
 */
export function PrivacyGate({ backTo, children }: PrivacyGateProps) {
  const queryClient = useQueryClient()
  const query = usePrivacyNotice()
  const mutation = useMutation({
    mutationFn: (version: string) => acceptPrivacyNotice(version),
    onSuccess: (state) => {
      queryClient.setQueryData<PrivacyNoticeState>(chatKeys.privacy, state)
      void queryClient.invalidateQueries({ queryKey: ['chat'] })
    },
  })

  if (query.isPending) return <Skeleton className="h-96" />
  if (query.isError) {
    return <ErrorState title="No pudimos abrir el chat" message="Revisa tu conexión e inténtalo de nuevo." onRetry={() => void query.refetch()} />
  }
  if (!query.data.needsAcceptance) return <>{children}</>

  return (
    <Card className="mx-auto flex max-w-2xl flex-col gap-4 p-6" aria-labelledby="privacy-title" role="region">
      <div className="flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-full bg-mint-50 text-brand-600">
          <Lock className="size-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-leaf-700">Antes de entrar al chat</p>
          <h1 id="privacy-title" className="text-xl font-bold tracking-tight text-brand-900">
            Seguridad y privacidad
          </h1>
        </div>
      </div>
      <PrivacyNoticeContent />
      {mutation.isError && (
        <Alert tone="danger" title="No pudimos registrar tu aceptación">
          Inténtalo de nuevo.
        </Alert>
      )}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <ButtonLink to={backTo} variant="ghost">
          Ahora no
        </ButtonLink>
        <Button loading={mutation.isPending} onClick={() => mutation.mutate(query.data.version)}>
          Entiendo y acepto
        </Button>
      </div>
    </Card>
  )
}

interface PrivacyNoticeDialogProps {
  open: boolean
  onClose: () => void
}

/** Para volver a leer el aviso desde el candado de la cabecera (solo lectura). */
export function PrivacyNoticeDialog({ open, onClose }: PrivacyNoticeDialogProps) {
  const query = usePrivacyNotice()
  return (
    <Dialog open={open} onClose={onClose} title="Seguridad y privacidad del chat" wide actions={<Button onClick={onClose}>Cerrar</Button>}>
      <div className="flex flex-col gap-4">
        <PrivacyNoticeContent />
        {query.data?.acceptedAt && (
          <p className="flex items-center gap-2 rounded-xl bg-mint-50 p-3 text-xs text-brand-900">
            <ShieldCheck className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
            Aceptaste este aviso el {formatDateTime(query.data.acceptedAt)} (versión {query.data.acceptedVersion}).
          </p>
        )}
      </div>
    </Dialog>
  )
}

