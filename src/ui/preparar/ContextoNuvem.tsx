import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { adicionarContextoNuvem, definirDesfechoContextoNuvem, eliminarContextoNuvem } from '@/adapters/storage/contextoNuvem'
import { adicionarAnexo, eliminarAnexo } from '@/adapters/storage/anexos'
import { capturarFotoComCamara, escolherFotoDaGaleria } from '@/adapters/nativo/fotos'
import { MiniaturaAnexo } from './AnexosJogo'
import type { ContextoNuvem as ContextoNuvemEntrada, DesfechoPontoValidar } from '@/domain/jogo'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Trash2, Camera, ImagePlus, FileText } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useConfirmarEliminar } from '@/ui/comum/useConfirmarEliminar'

interface ContextoNuvemProps {
  jogoId: string
}

const DESFECHOS: { valor: DesfechoPontoValidar; etiqueta: string }[] = [
  { valor: 'resolvido', etiqueta: 'Resolvido' },
  { valor: 'mantem-se', etiqueta: 'Mantém-se' },
  { valor: 'agravou-se', etiqueta: 'Agravou-se' },
]

/** Notas soltas lidas na cloud da FPF, com fotos/ficheiros por entrada — nunca aparece em Pendentes nem em nenhum relatório (ver `domain/jogo.ts`, `ContextoNuvem`). */
export function ContextoNuvem({ jogoId }: ContextoNuvemProps) {
  const entradas = useLiveQuery(() => db.contextoNuvem.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const [descricao, setDescricao] = useState('')
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>((id) => eliminarContextoNuvem(id), {
    titulo: 'Eliminar nota de Contexto da nuvem?',
    descricao: 'Os ficheiros anexados a esta nota também são eliminados.',
  })

  async function adicionar() {
    if (!descricao.trim()) return
    await adicionarContextoNuvem(jogoId, descricao.trim())
    setDescricao('')
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Contexto da nuvem</CardTitle>
        <CardDescription>Notas soltas lidas na cloud da FPF — só ficam aqui, nunca entram em nenhum relatório.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex gap-2">
          <Input
            placeholder="Adicionar nota…"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && adicionar()}
          />
          <Button type="button" onClick={adicionar} disabled={!descricao.trim()}>
            Adicionar
          </Button>
        </div>

        <div className="flex flex-col gap-3">
          {entradas?.length === 0 && <p className="text-muted-foreground text-sm">Ainda sem notas de contexto.</p>}
          {entradas?.map((entrada) => (
            <EntradaContextoNuvem key={entrada.id} entrada={entrada} onEliminar={() => pedirConfirmacao(entrada.id)} />
          ))}
        </div>
      </CardContent>
      {dialogo}
    </Card>
  )
}

interface EntradaContextoNuvemProps {
  entrada: ContextoNuvemEntrada
  onEliminar: () => void
}

function EntradaContextoNuvem({ entrada, onEliminar }: EntradaContextoNuvemProps) {
  const anexos = useLiveQuery(() => db.anexos.where('contextoNuvemId').equals(entrada.id).toArray(), [entrada.id])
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
      await adicionarAnexo(entrada.jogoId, `Anexo ${(anexos?.length ?? 0) + 1}`, ficheiro, undefined, entrada.id)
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
        <span className="text-sm">{entrada.descricao}</span>
        <Button type="button" variant="ghost" size="icon" aria-label="Eliminar nota" onClick={onEliminar}>
          <Trash2 className="size-4" />
        </Button>
      </div>
      <div className="flex gap-1">
        {DESFECHOS.map((d) => (
          <Button
            key={d.valor}
            type="button"
            size="sm"
            variant={entrada.desfecho === d.valor ? 'default' : 'outline'}
            className={cn(entrada.desfecho === d.valor && d.valor === 'agravou-se' && 'bg-destructive text-destructive-foreground')}
            onClick={() => definirDesfechoContextoNuvem(entrada.id, d.valor)}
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
