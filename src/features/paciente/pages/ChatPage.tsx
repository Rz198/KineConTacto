import { useQuery } from '@tanstack/react-query'
import { ErrorState, Skeleton } from '@/components/ui/StateViews'
import { ConversationView } from '@/features/chat/components/ConversationView'
import { PrivacyGate } from '@/features/chat/components/PrivacyNotice'
import { chatKeys } from '@/features/chat/hooks'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { paths } from '@/routes/paths'
import { getMyChat } from '@/services/chatService'

function MyChat() {
  const query = useQuery({ queryKey: chatKeys.mine, queryFn: getMyChat })
  if (query.isPending) return <Skeleton className="h-[26rem]" />
  if (query.isError) {
    return <ErrorState title="No pudimos abrir tu chat" message="Revisa tu conexión e inténtalo de nuevo." onRetry={() => void query.refetch()} />
  }
  return <ConversationView chatId={query.data.id} viewer="paciente" className="h-[calc(100dvh-17rem)] min-h-[26rem]" />
}

/** Chat del paciente con su kinesiólogo asignado. Antes de la primera conversación se exige aceptar el aviso de privacidad. */
export function ChatPage() {
  useDocumentTitle('Chat con mi kinesiólogo')
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-brand-900">Chat con mi kinesiólogo</h1>
      </header>
      <PrivacyGate backTo={paths.paciente.inicio}>
        <MyChat />
      </PrivacyGate>
    </div>
  )
}
