import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { adicionarAnexo, eliminarAnexo } from '@/adapters/storage/anexos'
import { capturarFotoComCamara, escolherFotoDaGaleria } from '@/adapters/nativo/fotos'
import { MiniaturaAnexo } from '@/ui/preparar/AnexosJogo'
import { useConfirmarEliminar } from './useConfirmarEliminar'
import { Button } from '@/components/ui/button'
import { Camera, FileText, ImagePlus } from 'lucide-react'

interface AnexosCampoProps {
  jogoId: string
  /** Id do campo dono (`Anexo.campoId`) — permite a "Documentos do jogo" saber a que campo cada anexo pertence (ex.: para mostrar "Enviar por email" nos que tiverem `Campo.emailDestino`). */
  campoId: string
  /** Etiqueta base do anexo (ex.: a etiqueta do campo) — com um número a seguir quando há mais do que um. */
  etiquetaBase: string
  anexoIds: string[]
  max: number
  onAlterar: (anexoIds: string[]) => void
}

/**
 * Fotografias ou documentos anexados à resposta de UM campo específico (ex.: comprovativo de
 * lineups entregues) — reaproveita a mesma tabela `db.anexos` dos documentos gerais do jogo
 * (`AnexosJogo.tsx`), só limitada a `max` entradas e sem etiqueta livre (gerada automaticamente).
 */
export function AnexosCampo({ jogoId, campoId, etiquetaBase, anexoIds, max, onAlterar }: AnexosCampoProps) {
  const anexos = useLiveQuery(
    () => db.anexos.where('id').anyOf(anexoIds.length > 0 ? anexoIds : ['__nenhum__']).toArray(),
    [anexoIds],
  )
  const inputPdfRef = useRef<HTMLInputElement>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aImportar, setAImportar] = useState(false)
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>(
    async (anexoId) => {
      await eliminarAnexo(anexoId)
      onAlterar(anexoIds.filter((id) => id !== anexoId))
    },
    { titulo: 'Eliminar anexo?' },
  )

  const cheio = anexoIds.length >= max

  async function adicionar(ficheiro: Blob) {
    setErro(null)
    setAImportar(true)
    try {
      const etiqueta = anexoIds.length > 0 ? `${etiquetaBase} ${anexoIds.length + 1}` : etiquetaBase
      const id = await adicionarAnexo(jogoId, etiqueta, ficheiro, campoId)
      onAlterar([...anexoIds, id])
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível adicionar o anexo')
    } finally {
      setAImportar(false)
    }
  }

  async function adicionarFoto(origem: 'camara' | 'galeria') {
    setAImportar(true)
    try {
      const blob = origem === 'camara' ? await capturarFotoComCamara() : await escolherFotoDaGaleria()
      await adicionar(blob)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível obter a foto')
      setAImportar(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {!cheio && (
        <>
          <input
            ref={inputPdfRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              const ficheiro = e.target.files?.[0]
              e.target.value = ''
              if (ficheiro) adicionar(ficheiro)
            }}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" loading={aImportar} onClick={() => adicionarFoto('camara')} className="gap-1">
              <Camera className="size-4" />
              Câmara
            </Button>
            <Button type="button" variant="outline" size="sm" loading={aImportar} onClick={() => adicionarFoto('galeria')} className="gap-1">
              <ImagePlus className="size-4" />
              Galeria
            </Button>
            <Button type="button" variant="outline" size="sm" loading={aImportar} onClick={() => inputPdfRef.current?.click()} className="gap-1">
              <FileText className="size-4" />
              PDF
            </Button>
          </div>
        </>
      )}
      {erro && <p className="text-destructive text-sm">{erro}</p>}
      {anexos && anexos.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {anexos.map((anexo) => (
            <MiniaturaAnexo key={anexo.id} anexo={anexo} onEliminar={() => pedirConfirmacao(anexo.id)} />
          ))}
        </div>
      )}
      {dialogo}
    </div>
  )
}
