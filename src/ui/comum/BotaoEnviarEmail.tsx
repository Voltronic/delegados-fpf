import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { enviarPorEmail, envioEmailDisponivel } from '@/adapters/nativo/email'
import { extensaoDoTipo } from '@/adapters/ficheiros/download'
import { Button } from '@/components/ui/button'
import { Mail } from 'lucide-react'

interface BotaoEnviarEmailProps {
  destinatario: string
  assunto: string
  anexoIds: string[]
}

/**
 * Botão "Enviar por email" — só aparece junto a um campo `entregue-com-texto` com
 * `Campo.emailDestino` definido (ex.: "Pedir e enviar lineups"). Abre a app de email do
 * telemóvel já dirigida a `destinatario`, com `assunto` e os anexos já anexados — nunca envia
 * nada sozinho, sem servidor nenhum por trás (`adapters/nativo/email.ts`).
 */
export function BotaoEnviarEmail({ destinatario, assunto, anexoIds }: BotaoEnviarEmailProps) {
  const anexos = useLiveQuery(
    () => db.anexos.where('id').anyOf(anexoIds.length > 0 ? anexoIds : ['__nenhum__']).toArray(),
    [anexoIds],
  )
  const [aEnviar, setAEnviar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  if (!envioEmailDisponivel()) return null

  async function enviar() {
    setErro(null)
    setAEnviar(true)
    try {
      const paraEnviar = (anexos ?? []).map((anexo) => ({
        nome: `${anexo.etiqueta}.${extensaoDoTipo(anexo.ficheiro.type)}`,
        ficheiro: anexo.ficheiro,
      }))
      await enviarPorEmail(destinatario, assunto, '', paraEnviar)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível abrir a app de email')
    } finally {
      setAEnviar(false)
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <Button type="button" variant="outline" size="sm" className="gap-1 self-start" onClick={enviar} disabled={aEnviar}>
        <Mail className="size-4" />
        {aEnviar ? 'A abrir…' : 'Enviar por email'}
      </Button>
      {erro && <p className="text-destructive text-sm">{erro}</p>}
    </div>
  )
}
