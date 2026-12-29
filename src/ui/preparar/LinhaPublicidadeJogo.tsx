import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import {
  obterLinhaPublicidade,
  definirLinhaPublicidade,
  aceitarLinhaPublicidadeSugerida,
  removerLinhaPublicidade,
} from '@/adapters/storage/linhaPublicidade'
import { capturarFotoComCamara, escolherFotoDaGaleria } from '@/adapters/nativo/fotos'
import { MiniaturaAnexo } from './AnexosJogo'
import { useConfirmarEliminar } from '@/ui/comum/useConfirmarEliminar'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { Camera, Check, FileText, ImagePlus } from 'lucide-react'

interface LinhaPublicidadeJogoProps {
  jogoId: string
}

/**
 * Modelo da linha de publicidade deste jogo — associado à equipa visitada nesta competição
 * (`LinhaPublicidadeEquipa`, `domain/jogo.ts`): jogos futuros da mesma equipa como visitada
 * nascem já com este ficheiro sugerido (`criarJogo`), até o delegado aceitar, trocar ou remover.
 * Um só ficheiro por jogo (ao contrário de "Documentos do jogo", que aceita vários) — reaproveita
 * `MiniaturaAnexo` (`AnexosJogo.tsx`) para a pré-visualização, mesmo não vivendo em `db.anexos`.
 */
export function LinhaPublicidadeJogo({ jogoId }: LinhaPublicidadeJogoProps) {
  const jogo = useLiveQuery(() => db.jogos.get(jogoId), [jogoId])
  const linha = useLiveQuery(() => obterLinhaPublicidade(jogoId), [jogoId])
  const inputPdfRef = useRef<HTMLInputElement>(null)
  const [aImportar, setAImportar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>(() => removerLinhaPublicidade(jogoId), {
    titulo: 'Eliminar linha de publicidade?',
  })

  if (!jogo) return null

  async function trocar(ficheiro: Blob) {
    setAImportar(true)
    setErro(null)
    try {
      await definirLinhaPublicidade(jogoId, jogo!.equipaVisitadaId, ficheiro)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível guardar o ficheiro')
    } finally {
      setAImportar(false)
    }
  }

  async function trocarFoto(origem: 'camara' | 'galeria') {
    setErro(null)
    try {
      const blob = origem === 'camara' ? await capturarFotoComCamara() : await escolherFotoDaGaleria()
      await trocar(blob)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível obter a foto')
    }
  }

  async function aceitar() {
    setErro(null)
    try {
      await aceitarLinhaPublicidadeSugerida(jogoId, jogo!.equipaVisitadaId)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível confirmar a sugestão')
    }
  }

  const sugestaoPorConfirmar = linha?.estado === 'sugerido'

  return (
    <Card>
      <CardHeader>
        <CardTitle>Linha de Publicidade</CardTitle>
        <CardDescription>
          Modelo desta equipa como visitada, nesta competição — sugerido automaticamente nos próximos jogos, até seres tu a aceitar, trocar ou remover.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <input
          ref={inputPdfRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => {
            const ficheiro = e.target.files?.[0]
            e.target.value = ''
            if (ficheiro) trocar(ficheiro)
          }}
        />

        <div className={cn('flex flex-col gap-2', sugestaoPorConfirmar && 'rounded-lg border border-amber-500/40 bg-amber-500/10 p-2')}>
          {sugestaoPorConfirmar && (
            <Badge variant="outline" className="self-start border-amber-500/50 text-amber-700 dark:text-amber-400">
              Sugestão — por confirmar
            </Badge>
          )}

          {linha ? (
            <MiniaturaAnexo
              anexo={{ id: linha.id, jogoId, etiqueta: 'Linha de Publicidade', ficheiro: linha.ficheiro, criadoEm: linha.criadoEm }}
              onEliminar={() => pedirConfirmacao(linha.id)}
            />
          ) : (
            <p className="text-muted-foreground text-sm">Ainda sem ficheiro.</p>
          )}

          <div className="flex flex-wrap gap-2">
            {sugestaoPorConfirmar && (
              <Button type="button" size="sm" className="gap-1" onClick={aceitar}>
                <Check className="size-4" />
                Aceitar
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" loading={aImportar} onClick={() => trocarFoto('camara')} className="gap-1">
              <Camera className="size-4" />
              Câmara
            </Button>
            <Button type="button" variant="outline" size="sm" loading={aImportar} onClick={() => trocarFoto('galeria')} className="gap-1">
              <ImagePlus className="size-4" />
              Galeria
            </Button>
            <Button type="button" variant="outline" size="sm" loading={aImportar} onClick={() => inputPdfRef.current?.click()} className="gap-1">
              <FileText className="size-4" />
              PDF
            </Button>
          </div>
        </div>

        {erro && <p className="text-destructive text-sm">{erro}</p>}
      </CardContent>
      {dialogo}
    </Card>
  )
}
