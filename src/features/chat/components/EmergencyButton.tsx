import { useState } from 'react'
import { Phone, Siren } from 'lucide-react'
import { Button, buttonStyles } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { EMERGENCY_CONTACTS } from '../emergency'

/** Botón siempre visible en el chat del paciente: lleva a los contactos de emergencia de la institución. */
export function EmergencyButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} className="h-10 px-3 text-sm">
        <Siren className="size-4 text-danger-700" aria-hidden="true" />
        ¿Es una emergencia?
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="¿Es una emergencia?" actions={<Button variant="ghost" onClick={() => setOpen(false)}>Cerrar</Button>}>
        <div className="flex flex-col gap-4">
          <p>
            Este chat <strong>no es un canal para emergencias</strong>. Si tienes dolor intenso, pérdida de movilidad,
            entumecimiento, debilidad, fiebre, inflamación importante u otro síntoma grave, contacta de inmediato a tu
            kinesiólogo, a tu centro de salud o a los servicios de emergencia.
          </p>
          <ul className="flex flex-col gap-2">
            {EMERGENCY_CONTACTS.map((contact) => (
              <li key={contact.tel}>
                <a href={`tel:${contact.tel}`} className={buttonStyles('danger', 'lg') + ' w-full'}>
                  <Phone className="size-5" aria-hidden="true" />
                  Llamar al {contact.display} · {contact.label}
                </a>
              </li>
            ))}
          </ul>
          <p className="text-xs">Los contactos de tu centro (teléfono de urgencia y de tu kinesiólogo) los define tu institución.</p>
        </div>
      </Dialog>
    </>
  )
}
