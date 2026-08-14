import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import {
  adicionarPontoValidar,
  definirDesfechoPontoValidar,
  eliminarPontoValidar,
  sugerirPontosValidar,
} from '@/adapters/storage/pontosValidar'
import { adicionarAnexo, eliminarAnexo, etiquetaProximoAnexo } from '@/adapters/storage/anexos'
import { capturarFotoComCamara, escolherFotoDaGaleria } from '@/adapters/nativo/fotos'
import { MiniaturaAnexo } from './AnexosJogo'
import { formatarDataHora } from '@/domain/formatacao'
import { ROTULOS_DESFECHO_PONTO_VALIDAR, type DesfechoPontoValidar, type PontoValidar } from '@/domain/jogo'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Trash2, Camera, ImagePlus, FileText } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useConfirmarEliminar } from '@/ui/comum/useConfirmarEliminar'

interface PontosValidarProps {
  jogoId: string
}

const DESFECHOS: { valor: DesfechoPontoValidar; etiqueta: string }[] = (
  Object.keys(ROTULOS_DESFECHO_PONTO_VALIDAR) as DesfechoPontoValidar[]
).map((valor) => ({ valor, etiqueta: ROTULOS_DESFECHO_PONTO_VALIDAR[valor] }))

export function PontosValidar({ jogoId }: PontosValidarProps) {
  const pontos = useLiveQuery(() => db.pontosValidar.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const sugestoes = useLiveQuery(() => sugerirPontosValidar(jogoId), [jogoId])
  const [descricao, setDescricao] = useState('')
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>((id) => eliminarPontoValidar(id), {
    titulo: 'Eliminar ponto a validar?',
    descricao: 'Os ficheiros anexados a este ponto também são eliminados.',
  })

  const sugestoesPorAdicionar = sugestoes?.filter(
    (s) => !pontos?.some((p) => p.origem === 'jogo-anterior' && p.descricao === s.descricao),
  )

  async function adicionarManual() {
    if (!descricao.trim()) return
    await adicionarPontoValidar(jogoId, descricao.trim(), 'cloud-fpf')
    setDescricao('')
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Validações</CardTitle>
        <CardDescription>Cloud da FPF e anomalias dos dois últimos jogos desta equipa.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex gap-2">
          <Input
            placeholder="Adicionar ponto a validar…"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && adicionarManual()}
          />
          <Button type="button" onClick={adicionarManual} disabled={!descricao.trim()}>
            Adicionar
          </Button>
        </div>

        {sugestoesPorAdicionar && sugestoesPorAdicionar.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              Sugestões dos últimos jogos
            </p>
            {sugestoesPorAdicionar.map((s, i) => (
              <div key={i} className="bg-muted flex items-center justify-between gap-2 rounded-md p-2 text-sm">
                <div>
                  <p>{s.descricao}</p>
                  <p className="text-muted-foreground text-xs">{formatarDataHora(s.dataJogoOrigem)}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => adicionarPontoValidar(jogoId, s.descricao, 'jogo-anterior')}
                >
                  Adicionar
                </Button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-3">
          {pontos?.length === 0 && <p className="text-muted-foreground text-sm">Ainda sem pontos a validar.</p>}
          {pontos?.map((ponto) => (
            <EntradaPontoValidar key={ponto.id} ponto={ponto} onEliminar={() => pedirConfirmacao(ponto.id)} />
          ))}
        </div>
      </CardContent>
      {dialogo}
    </Card>
  )
}

function EntradaPontoValidar({ ponto, onEliminar }: { ponto: PontoValidar; onEliminar: () => void }) {
  const anexos = useLiveQuery(() => db.anexos.where('pontoValidarId').equals(ponto.id).toArray(), [ponto.id])
  const inputPdfRef = useRef<HTMLInputElement>(null)
  const [aImportar, setAImportar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const { pedirConfirmacao: pedirConfirmacaoAnexo, dialogo: dialogoAnexo } = useConfirmarEliminar<string>((id) => eliminarAnexo(id), {
    titulo: 'Eliminar anexo?',
  })

  async function adicionar(ficheiro: Blob) {
    setAImportar(true)
    setErro(null)
    try {
      const etiqueta = await etiquetaProximoAnexo(ponto.jogoId)
      await adicionarAnexo(ponto.jogoId, etiqueta, ficheiro, undefined, undefined, ponto.id)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível importar o ficheiro')
    } finally {
      setAImportar(false)
    }
  }

  async function adicionarFoto(origem: 'camara' | 'galeria') {
    try {
      const blob = origem === 'camara' ? await capturarFotoComCamara() : await escolherFotoDaGaleria()
      await adicionar(blob)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível obter a foto')
    }
  }

  return (
    <div className="flex flex-col gap-2 border-b pb-3 last:border-b-0 last:pb-0">
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm">{ponto.descricao}</span>
        <Button type="button" variant="ghost" size="icon" aria-label="Eliminar ponto a validar" onClick={onEliminar}>
          <Trash2 className="size-4" />
        </Button>
      </div>
      <div className="flex gap-1">
        {DESFECHOS.map((d) => (
          <Button
            key={d.valor}
            type="button"
            size="sm"
            variant={ponto.desfecho === d.valor ? 'default' : 'outline'}
            className={cn(ponto.desfecho === d.valor && d.valor === 'agravou-se' && 'bg-destructive text-destructive-foreground')}
            onClick={() => definirDesfechoPontoValidar(ponto.id, d.valor)}
          >
            {d.etiqueta}
          </Button>
        ))}
      </div>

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
        <Button type="button" variant="outline" size="sm" disabled={aImportar} onClick={() => adicionarFoto('camara')} className="gap-1">
          <Camera className="size-4" />
          Câmara
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={aImportar} onClick={() => adicionarFoto('galeria')} className="gap-1">
          <ImagePlus className="size-4" />
          Galeria
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={aImportar}
          onClick={() => inputPdfRef.current?.click()}
          className="gap-1"
        >
          <FileText className="size-4" />
          PDF
        </Button>
      </div>
      {erro && <p className="text-destructive text-sm">{erro}</p>}

      {anexos && anexos.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {anexos.map((anexo) => (
            <MiniaturaAnexo key={anexo.id} anexo={anexo} onEliminar={() => pedirConfirmacaoAnexo(anexo.id)} />
          ))}
        </div>
      )}
      {dialogoAnexo}
    </div>
  )
}
