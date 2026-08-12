import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { gerarBoj, regenerarSeccaoBoj, atualizarSeccaoRelatorio, marcarRegistoUsado, obterRelatorio } from '@/adapters/storage/relatorios'
import { ROTULOS_ESCALA_QUALITATIVA, type EscalaQualitativa } from '@/domain/boletim'
import type { SeccaoTextoRelatorio } from '@/domain/jogo'
import { copiarTexto } from '@/ui/comum/copiarTexto'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { ChevronLeft, ChevronRight, Copy, Plus, RefreshCw, Sparkles, X } from 'lucide-react'

interface EcraGeracaoBojProps {
  jogoId: string
  onFechar: () => void
}

const ESCALAS: EscalaQualitativa[] = ['excelente', 'bom', 'satisfatorio', 'insatisfatorio']

export function EcraGeracaoBoj({ jogoId, onFechar }: EcraGeracaoBojProps) {
  const relatorio = useLiveQuery(() => obterRelatorio(jogoId, 'boj'), [jogoId])
  const registosBoj = useLiveQuery(() => db.registosBoj.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const pontosValidar = useLiveQuery(() => db.pontosValidar.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const [indice, setIndice] = useState(0)
  const [aGerar, setAGerar] = useState(false)
  const [aRegenerar, setARegenerar] = useState(false)
  const [copiado, setCopiado] = useState<string | null>(null)

  if (relatorio === undefined) return null // useLiveQuery ainda a carregar

  async function gerar() {
    setAGerar(true)
    await gerarBoj(jogoId)
    setAGerar(false)
  }

  if (!relatorio || !relatorio.seccoes || relatorio.seccoes.length === 0) {
    return (
      <div className="bg-background fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <Sparkles className="text-muted-foreground size-10" />
        <p className="text-muted-foreground max-w-sm">
          Gera o rascunho do Boletim de Organização de Jogo a partir dos dados já recolhidos neste jogo — depois é só ajustar.
        </p>
        <Button size="lg" onClick={gerar} disabled={aGerar} className="gap-1">
          {aGerar ? 'A gerar…' : 'Gerar BOJ'}
        </Button>
        <Button variant="ghost" onClick={onFechar}>
          Fechar
        </Button>
      </div>
    )
  }

  const relatorioId = relatorio.id
  const seccoes = relatorio.seccoes
  const totalPassos = seccoes.length + 1
  const indiceSeguro = Math.min(indice, totalPassos - 1)
  const naRevisaoFinal = indiceSeguro === seccoes.length
  const seccaoAtual = naRevisaoFinal ? null : seccoes[indiceSeguro]!

  const registosPorInserir = [
    ...(registosBoj ?? [])
      .filter((r) => !relatorio.registosUsadosIds?.includes(r.id))
      .map((r) => ({ id: r.id, texto: r.anomalia ? `Anomalia: ${r.descricao}` : r.descricao })),
    ...(pontosValidar ?? [])
      .filter((p) => !relatorio.registosUsadosIds?.includes(p.id))
      .map((p) => ({ id: p.id, texto: p.desfecho ? `${p.descricao} (${p.desfecho})` : p.descricao })),
  ]

  function irPara(novo: number) {
    setIndice(Math.max(0, Math.min(totalPassos - 1, novo)))
  }

  async function regenerarAtual() {
    if (!seccaoAtual) return
    setARegenerar(true)
    await regenerarSeccaoBoj(jogoId, seccaoAtual.id)
    setARegenerar(false)
  }

  async function inserirRegisto(registoId: string, texto: string) {
    if (!seccaoAtual) return
    const novoTexto = seccaoAtual.texto ? `${seccaoAtual.texto}\n${texto}` : texto
    await atualizarSeccaoRelatorio(relatorioId, seccaoAtual.id, { texto: novoTexto })
    await marcarRegistoUsado(relatorioId, registoId)
  }

  async function colarSeccao(idOrigem: string) {
    if (!seccaoAtual || !idOrigem) return
    const origem = seccoes.find((s) => s.id === idOrigem)
    if (!origem?.texto) return
    const novoTexto = seccaoAtual.texto ? `${seccaoAtual.texto}\n${origem.texto}` : origem.texto
    await atualizarSeccaoRelatorio(relatorioId, seccaoAtual.id, { texto: novoTexto })
  }

  async function copiar(texto: string, chave: string) {
    if (await copiarTexto(texto)) {
      setCopiado(chave)
      setTimeout(() => setCopiado(null), 1500)
    }
  }

  return (
    <div className="bg-background fixed inset-0 z-50 flex flex-col">
      <div className="flex items-center justify-between p-3" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
        <Button variant="ghost" size="icon" onClick={onFechar} aria-label="Fechar geração do BOJ">
          <X className="size-6" />
        </Button>
        <span className="text-muted-foreground text-sm">
          {naRevisaoFinal ? 'Revisão final' : `${indiceSeguro + 1} de ${seccoes.length}`}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
        {naRevisaoFinal ? (
          <RevisaoFinal seccoes={seccoes} textoCompleto={relatorio.textoEditado} onCopiar={copiar} copiado={copiado} />
        ) : (
          <PassoSeccao
            seccao={seccaoAtual!}
            outrasSeccoes={seccoes.filter((s) => s.id !== seccaoAtual!.id && s.texto)}
            registosPorInserir={registosPorInserir}
            aRegenerar={aRegenerar}
            onAlterarTexto={(texto) => atualizarSeccaoRelatorio(relatorio.id, seccaoAtual!.id, { texto })}
            onAlterarEscala={(escala) => atualizarSeccaoRelatorio(relatorio.id, seccaoAtual!.id, { escala })}
            onRegenerar={regenerarAtual}
            onInserirRegisto={inserirRegisto}
            onColarSeccao={colarSeccao}
            onCopiar={() => copiar(seccaoAtual!.texto, seccaoAtual!.id)}
            copiado={copiado === seccaoAtual!.id}
          />
        )}
      </div>

      <div className="flex items-center gap-3 border-t p-4" style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}>
        <Button variant="outline" size="lg" disabled={indiceSeguro === 0} onClick={() => irPara(indiceSeguro - 1)} className="h-12 flex-1 gap-1">
          <ChevronLeft className="size-5" />
          Anterior
        </Button>
        <Button variant="outline" size="lg" disabled={naRevisaoFinal} onClick={() => irPara(indiceSeguro + 1)} className="h-12 flex-1 gap-1">
          {indiceSeguro === seccoes.length - 1 ? 'Revisão final' : 'Seguinte'}
          <ChevronRight className="size-5" />
        </Button>
      </div>
    </div>
  )
}

interface PassoSeccaoProps {
  seccao: SeccaoTextoRelatorio
  outrasSeccoes: SeccaoTextoRelatorio[]
  registosPorInserir: { id: string; texto: string }[]
  aRegenerar: boolean
  onAlterarTexto: (texto: string) => void
  onAlterarEscala: (escala: EscalaQualitativa) => void
  onRegenerar: () => void
  onInserirRegisto: (registoId: string, texto: string) => void
  onColarSeccao: (idOrigem: string) => void
  onCopiar: () => void
  copiado: boolean
}

function PassoSeccao({
  seccao,
  outrasSeccoes,
  registosPorInserir,
  aRegenerar,
  onAlterarTexto,
  onAlterarEscala,
  onRegenerar,
  onInserirRegisto,
  onColarSeccao,
  onCopiar,
  copiado,
}: PassoSeccaoProps) {
  return (
    <div key={seccao.id} className="mx-auto flex max-w-2xl flex-col gap-4 pt-2">
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight break-words">{seccao.titulo}</h1>
        <Button variant="ghost" size="icon" onClick={onCopiar} aria-label={`Copiar ${seccao.titulo}`} className="shrink-0">
          <Copy className={cn('size-5', copiado && 'text-primary')} />
        </Button>
      </div>

      {seccao.escala !== undefined && (
        <Select value={seccao.escala} onValueChange={(v) => onAlterarEscala(v as EscalaQualitativa)}>
          <SelectTrigger className="w-full sm:w-56">
            <SelectValue placeholder="Escolher…" />
          </SelectTrigger>
          <SelectContent>
            {ESCALAS.map((escala) => (
              <SelectItem key={escala} value={escala}>
                {ROTULOS_ESCALA_QUALITATIVA[escala]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <Textarea
        key={seccao.id}
        defaultValue={seccao.texto}
        onBlur={(e) => e.target.value !== seccao.texto && onAlterarTexto(e.target.value)}
        placeholder="Texto desta secção…"
        className="min-h-40"
      />

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onRegenerar} disabled={aRegenerar} className="gap-1">
          <RefreshCw className={cn('size-4', aRegenerar && 'animate-spin')} />
          Voltar a gerar esta secção
        </Button>
        {outrasSeccoes.length > 0 && (
          <Select onValueChange={onColarSeccao}>
            <SelectTrigger className="w-auto gap-1" size="sm">
              <SelectValue placeholder="Colar texto de outra secção…" />
            </SelectTrigger>
            <SelectContent>
              {outrasSeccoes.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.titulo}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {registosPorInserir.length > 0 && (
        <div className="flex flex-col gap-2 rounded-lg border p-3">
          <p className="text-muted-foreground text-sm font-medium">Dados recolhidos ainda não inseridos em nenhuma secção</p>
          {registosPorInserir.map((r) => (
            <div key={r.id} className="flex items-start gap-2">
              <p className="min-w-0 flex-1 text-sm break-words">{r.texto}</p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onInserirRegisto(r.id, r.texto)}
                className="shrink-0 gap-1"
              >
                <Plus className="size-3.5" />
                Inserir aqui
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function RevisaoFinal({
  seccoes,
  textoCompleto,
  onCopiar,
  copiado,
}: {
  seccoes: SeccaoTextoRelatorio[]
  textoCompleto: string
  onCopiar: (texto: string, chave: string) => void
  copiado: string | null
}) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 pt-2">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Documento completo</h1>
        <Button variant="outline" size="sm" onClick={() => onCopiar(textoCompleto, 'tudo')} className="shrink-0 gap-1">
          <Copy className="size-4" />
          {copiado === 'tudo' ? 'Copiado' : 'Copiar tudo'}
        </Button>
      </div>
      <div className="flex flex-col gap-4">
        {seccoes.map((s) => (
          <div key={s.id} className="rounded-lg border p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="font-medium">
                {s.titulo}
                {s.escala !== undefined && <span className="text-muted-foreground font-normal"> — {ROTULOS_ESCALA_QUALITATIVA[s.escala]}</span>}
              </p>
              <Button variant="ghost" size="icon-xs" onClick={() => onCopiar(s.texto, s.id)} aria-label={`Copiar ${s.titulo}`}>
                <Copy className={cn('size-3.5', copiado === s.id && 'text-primary')} />
              </Button>
            </div>
            <p className="text-muted-foreground text-sm break-words whitespace-pre-wrap">{s.texto || '—'}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
