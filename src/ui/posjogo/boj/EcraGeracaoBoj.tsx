import { useEffect, useRef, useState, type RefObject } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import {
  gerarBoj,
  regenerarSeccaoBoj,
  atualizarSeccaoRelatorio,
  marcarCandidatoInserido,
  obterBojAtualizado,
  candidatosParaInserir,
} from '@/adapters/storage/relatorios'
import { ROTULOS_ESCALA_QUALITATIVA, numerarBloco, type EscalaQualitativa } from '@/domain/boletim'
import type { SeccaoTextoRelatorio, ValorCabecalhoRelatorio, Anexo } from '@/domain/jogo'
import type { CandidatoInsercao, OrigemCandidatoInsercao } from '@/domain/geracaoBoj'
import { inserirNoCursor } from '@/domain/inserirTexto'
import { nomeFoto, formatarAssuntoEmail } from '@/domain/formatacao'
import { extensaoDoTipo } from '@/adapters/ficheiros/download'
import { enviarPorEmail, envioEmailDisponivel, type AnexoParaEmail } from '@/adapters/nativo/email'
import { PreviewImagem } from '@/ui/comum/PreviewImagem'
import { copiarTexto } from '@/ui/comum/copiarTexto'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { cn } from '@/lib/utils'
import { ChevronLeft, ChevronRight, Copy, FileText, GripVertical, Mail, Plus, RefreshCw, RotateCcw, Sparkles, X } from 'lucide-react'

interface EcraGeracaoBojProps {
  jogoId: string
  onFechar: () => void
}

const ESCALAS: EscalaQualitativa[] = ['excelente', 'bom', 'satisfatorio', 'insatisfatorio']

const ROTULOS_ORIGEM: Record<OrigemCandidatoInsercao, string> = {
  registoBoj: 'Registos do BOJ',
  campoAutomatico: 'Removidos de um bloco',
  pontoValidar: 'Pontos a validar',
}

export function EcraGeracaoBoj({ jogoId, onFechar }: EcraGeracaoBojProps) {
  // Secções ainda não editadas à mão vêm sempre recalculadas a partir dos dados atuais do jogo —
  // nunca presas ao momento em que o BOJ foi gerado (ver `obterBojAtualizado`).
  const relatorio = useLiveQuery(() => obterBojAtualizado(jogoId), [jogoId])
  const candidatos = useLiveQuery(() => candidatosParaInserir(jogoId), [jogoId])
  const idsFotos = [...new Set((candidatos ?? []).flatMap((c) => c.fotos))]
  const fotos = useLiveQuery(() => db.fotos.where('id').anyOf(idsFotos.length > 0 ? idsFotos : ['__nenhuma__']).toArray(), [idsFotos.join(',')])
  const idsAnexosCandidatos = [...new Set((candidatos ?? []).flatMap((c) => c.anexos ?? []))]
  const anexosCandidatos = useLiveQuery(
    () => db.anexos.where('id').anyOf(idsAnexosCandidatos.length > 0 ? idsAnexosCandidatos : ['__nenhum__']).toArray(),
    [idsAnexosCandidatos.join(',')],
  )
  const jogo = useLiveQuery(() => db.jogos.get(jogoId), [jogoId])
  const competicao = useLiveQuery(() => (jogo ? db.competicoes.get(jogo.competicaoId) : undefined), [jogo])
  const equipas = useLiveQuery(() => db.equipas.toArray())
  const clubes = useLiveQuery(() => db.clubes.toArray())
  const [indice, setIndice] = useState(0)
  const [aGerar, setAGerar] = useState(false)
  const [aRegenerar, setARegenerar] = useState(false)
  const [aReiniciar, setAReiniciar] = useState(false)
  const [aConfirmarReiniciar, setAConfirmarReiniciar] = useState(false)
  const [copiado, setCopiado] = useState<string | null>(null)
  const [candidatoArrastado, setCandidatoArrastado] = useState<CandidatoInsercao | null>(null)
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  // O `<textarea>` da secção remonta sempre que o texto muda (`key` em `PassoSeccao`, necessário
  // para um `defaultValue` não controlado refletir alterações externas — regenerar, colar de outra
  // secção). Um elemento recém-montado tem `selectionStart`/`selectionEnd` a 0, indistinguível de
  // "o utilizador pousou mesmo o cursor no início" — sem isto, a segunda inserção em diante ia
  // sempre parar ao início do bloco (reportado ao vivo: "tudo o que adiciono fica no início do
  // bloco"). `interagiuRef` só fica `true` quando há mesmo uma posição real a confiar: o próprio
  // utilizador tocou no campo, ou acabámos de repor o cursor a seguir a uma inserção nossa.
  const interagiuRef = useRef(false)
  const posicaoPendenteRef = useRef<number | null>(null)

  useEffect(() => {
    const posicao = posicaoPendenteRef.current
    posicaoPendenteRef.current = null
    const el = textareaRef.current
    if (posicao !== null && el) {
      el.setSelectionRange(posicao, posicao)
      interagiuRef.current = true
    } else {
      interagiuRef.current = false
    }
  }, [relatorio])

  function nomeEquipa(equipaId: string): string {
    const equipa = equipas?.find((e) => e.id === equipaId)
    const clube = equipa && clubes?.find((c) => c.id === equipa.clubeId)
    return clube?.nome ?? '—'
  }

  const assuntoEmail =
    jogo && competicao ? formatarAssuntoEmail(competicao.nome, 'BOJ', nomeEquipa(jogo.equipaVisitadaId), nomeEquipa(jogo.equipaVisitanteId)) : null

  if (relatorio === undefined) return null // useLiveQuery ainda a carregar

  async function gerar() {
    setAGerar(true)
    await gerarBoj(jogoId)
    setAGerar(false)
  }

  async function reiniciar() {
    setAReiniciar(true)
    await gerarBoj(jogoId)
    setIndice(0)
    setAReiniciar(false)
  }

  if (!relatorio || relatorio.seccoes.length === 0) {
    return (
      <div className="bg-background fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <Sparkles className="text-muted-foreground size-10" />
        <p className="text-muted-foreground max-w-sm">
          Gera o rascunho do Boletim de Organização de Jogo a partir dos dados já recolhidos neste jogo — depois é só ajustar.
        </p>
        <Button size="lg" onClick={gerar} loading={aGerar} className="gap-1">
          Gerar BOJ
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

  const candidatosPorInserir = (candidatos ?? []).filter((c) => !relatorio.registosUsadosIds?.includes(c.id))

  function irPara(novo: number) {
    interagiuRef.current = false
    setIndice(Math.max(0, Math.min(totalPassos - 1, novo)))
  }

  async function regenerarAtual() {
    if (!seccaoAtual) return
    setARegenerar(true)
    await regenerarSeccaoBoj(jogoId, seccaoAtual.id)
    setARegenerar(false)
  }

  /** Posição atual do cursor/seleção no `<textarea>` da secção — `null` se nunca foi tocado (cai para "acrescentar no fim", ver `inserirNoCursor`). */
  function posicaoCursor(): { inicio: number; fim: number } | null {
    const el = textareaRef.current
    if (!el || !interagiuRef.current || el.selectionStart === null || el.selectionEnd === null) return null
    return { inicio: el.selectionStart, fim: el.selectionEnd }
  }

  async function inserirCandidato(candidato: CandidatoInsercao) {
    if (!seccaoAtual) return
    const textoBase = textareaRef.current?.value ?? seccaoAtual.texto
    const resultado = inserirNoCursor(textoBase, candidato.texto, posicaoCursor())
    posicaoPendenteRef.current = resultado.posicaoCursor
    await atualizarSeccaoRelatorio(relatorioId, seccaoAtual.id, { texto: resultado.texto })
    await marcarCandidatoInserido(relatorioId, seccaoAtual.id, candidato.id, candidato.fotos)
  }

  async function colarSeccao(idOrigem: string) {
    if (!seccaoAtual || !idOrigem) return
    const origem = seccoes.find((s) => s.id === idOrigem)
    if (!origem?.texto) return
    const textoBase = textareaRef.current?.value ?? seccaoAtual.texto
    const resultado = inserirNoCursor(textoBase, origem.texto, posicaoCursor())
    posicaoPendenteRef.current = resultado.posicaoCursor
    await atualizarSeccaoRelatorio(relatorioId, seccaoAtual.id, { texto: resultado.texto })
  }

  async function copiar(texto: string, chave: string) {
    if (await copiarTexto(texto)) {
      setCopiado(chave)
      setTimeout(() => setCopiado(null), 1500)
    }
  }

  function aoLargar(evento: DragEndEvent) {
    const candidato = candidatoArrastado
    setCandidatoArrastado(null)
    if (candidato && evento.over?.id === 'zona-texto') inserirCandidato(candidato)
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
        <Button variant="ghost" size="icon" onClick={() => setAConfirmarReiniciar(true)} disabled={aReiniciar} aria-label="Reiniciar BOJ">
          <RotateCcw className={cn('size-5', aReiniciar && 'animate-spin')} />
        </Button>
      </div>

      <AlertDialog open={aConfirmarReiniciar} onOpenChange={setAConfirmarReiniciar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reiniciar o BOJ?</AlertDialogTitle>
            <AlertDialogDescription>
              Todo o texto já escrito em qualquer secção é substituído pela versão gerada de novo. Os dados que já tinhas inserido voltam à lista "por
              inserir". Não pode ser desfeito.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setAConfirmarReiniciar(false)
                reiniciar()
              }}
            >
              Reiniciar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <CabecalhoResumo cabecalho={relatorio.cabecalho} />

      <DndContext
        sensors={sensores}
        onDragStart={(e) => setCandidatoArrastado(candidatosPorInserir.find((c) => c.id === e.active.id) ?? null)}
        onDragEnd={aoLargar}
        onDragCancel={() => setCandidatoArrastado(null)}
      >
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
          {naRevisaoFinal ? (
            <RevisaoFinal
              seccoes={seccoes}
              textoCompleto={relatorio.textoEditado}
              onCopiar={copiar}
              copiado={copiado}
              assuntoEmail={assuntoEmail}
              fotosAnexadas={relatorio.fotosAnexadas}
              anexosAnexados={relatorio.anexosAnexados}
            />
          ) : (
            <div className="mx-auto flex max-w-2xl flex-col gap-4 pt-2">
              {candidatosPorInserir.length > 0 && (
                <PainelCandidatos candidatos={candidatosPorInserir} fotos={fotos ?? []} anexos={anexosCandidatos ?? []} onInserir={inserirCandidato} />
              )}
              <PassoSeccao
                seccao={seccaoAtual!}
                outrasSeccoes={seccoes.filter((s) => s.id !== seccaoAtual!.id && s.texto)}
                textareaRef={textareaRef}
                aRegenerar={aRegenerar}
                onFocarTexto={() => (interagiuRef.current = true)}
                onAlterarTexto={(texto) => atualizarSeccaoRelatorio(relatorioId, seccaoAtual!.id, { texto })}
                onAlterarEscala={(escala) => atualizarSeccaoRelatorio(relatorioId, seccaoAtual!.id, { escala })}
                onRegenerar={regenerarAtual}
                onColarSeccao={colarSeccao}
                onCopiar={() => copiar(seccaoAtual!.texto, seccaoAtual!.id)}
                copiado={copiado === seccaoAtual!.id}
              />
            </div>
          )}
        </div>

        <DragOverlay>
          {candidatoArrastado && (
            <div className="bg-background max-w-xs rounded-md border p-2 text-sm shadow-lg">{candidatoArrastado.texto}</div>
          )}
        </DragOverlay>
      </DndContext>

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

/**
 * Resumo fixo do cabeçalho do BOJ (jogo, n.º, estádio, data, delegados…) — sempre visível por cima
 * de qualquer passo do wizard, incluindo a Revisão final. Sem isto, esta informação só existia
 * escondida dentro do texto completo (copiar/email), nunca à vista do delegado durante a edição —
 * reportado ao vivo: "quando crio um jogo já tem competição, equipas etc. e nem isso está nas
 * informações gerais". Só computado a partir do `Jogo` (nunca editável aqui — corrigir data/estádio
 * é sempre no próprio jogo), por isso sem os mesmos campos vazios não aparecem (ex.: Resultado em
 * futsal/praia, que não regista eventos).
 */
function CabecalhoResumo({ cabecalho }: { cabecalho: ValorCabecalhoRelatorio[] }) {
  const comValor = cabecalho.filter((c) => c.valor.trim() !== '')
  if (comValor.length === 0) return null
  return (
    <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-6 py-2 text-xs">
      {comValor.map((c) => (
        <span key={c.id}>
          <span className="text-foreground font-medium">{c.etiqueta}:</span> {c.valor}
        </span>
      ))}
    </div>
  )
}

function PainelCandidatos({
  candidatos,
  fotos,
  anexos,
  onInserir,
}: {
  candidatos: CandidatoInsercao[]
  fotos: { id: string; blob: Blob; numero: number }[]
  anexos: Anexo[]
  onInserir: (candidato: CandidatoInsercao) => void
}) {
  const porOrigem = new Map<OrigemCandidatoInsercao, CandidatoInsercao[]>()
  for (const candidato of candidatos) {
    porOrigem.set(candidato.origem, [...(porOrigem.get(candidato.origem) ?? []), candidato])
  }

  return (
    <div className="bg-muted/50 rounded-lg border p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-sm font-medium">Dados por inserir</span>
        <Badge variant="secondary">{candidatos.length}</Badge>
      </div>
      <p className="text-muted-foreground mb-3 text-xs">Arrasta para o texto da secção, ou toca em "Inserir aqui".</p>
      <div className="flex flex-col gap-3">
        {[...porOrigem.entries()].map(([origem, itens]) => (
          <div key={origem} className="flex flex-col gap-1.5">
            <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">{ROTULOS_ORIGEM[origem]}</p>
            {itens.map((candidato) => (
              <CandidatoCard
                key={candidato.id}
                candidato={candidato}
                fotos={fotos.filter((f) => candidato.fotos.includes(f.id))}
                anexos={anexos.filter((a) => (candidato.anexos ?? []).includes(a.id))}
                onInserir={() => onInserir(candidato)}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function CandidatoCard({
  candidato,
  fotos,
  anexos,
  onInserir,
}: {
  candidato: CandidatoInsercao
  fotos: { id: string; blob: Blob; numero: number }[]
  anexos: Anexo[]
  onInserir: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: candidato.id })
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn('bg-background flex items-start gap-2 rounded-md border p-2', isDragging && 'z-10 opacity-40')}
    >
      <button type="button" {...attributes} {...listeners} aria-label="Arrastar para inserir" className="text-muted-foreground shrink-0 touch-none p-1">
        <GripVertical className="size-4" />
      </button>
      <div className="min-w-0 flex-1">
        <p className="text-sm break-words">{candidato.texto}</p>
        {(fotos.length > 0 || anexos.length > 0) && (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {fotos.map((foto) => (
              <MiniaturaFotoCandidato key={foto.id} blob={foto.blob} numero={foto.numero} />
            ))}
            {anexos.map((anexo) => (
              <MiniaturaAnexoAnexado key={anexo.id} anexo={anexo} />
            ))}
          </div>
        )}
      </div>
      <Button type="button" variant="ghost" size="sm" onClick={onInserir} className="shrink-0 gap-1">
        <Plus className="size-3.5" />
        Inserir aqui
      </Button>
    </div>
  )
}

function MiniaturaFotoCandidato({ blob, numero }: { blob: Blob; numero: number }) {
  const [url, setUrl] = useState<string | null>(null)
  const [aVerGrande, setAVerGrande] = useState(false)

  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [blob])

  return (
    <>
      <button
        type="button"
        onClick={() => setAVerGrande(true)}
        disabled={!url}
        aria-label={`Ver ${nomeFoto(numero)} em grande`}
        className="size-10 shrink-0 overflow-hidden rounded border"
      >
        {url && <img src={url} alt={nomeFoto(numero)} className="size-full object-cover" />}
      </button>
      {aVerGrande && url && <PreviewImagem url={url} etiqueta={nomeFoto(numero)} onFechar={() => setAVerGrande(false)} />}
    </>
  )
}

function MiniaturaAnexoAnexado({ anexo }: { anexo: Anexo }) {
  const [url, setUrl] = useState<string | null>(null)
  const [aVerGrande, setAVerGrande] = useState(false)
  const ePdf = anexo.ficheiro.type === 'application/pdf'

  useEffect(() => {
    const objectUrl = URL.createObjectURL(anexo.ficheiro)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [anexo.ficheiro])

  if (ePdf) {
    return (
      <div className="bg-muted flex size-10 shrink-0 items-center justify-center overflow-hidden rounded border" aria-label={anexo.etiqueta}>
        <FileText className="text-muted-foreground size-5" />
      </div>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAVerGrande(true)}
        disabled={!url}
        aria-label={`Ver ${anexo.etiqueta} em grande`}
        className="size-10 shrink-0 overflow-hidden rounded border"
      >
        {url && <img src={url} alt={anexo.etiqueta} className="size-full object-cover" />}
      </button>
      {aVerGrande && url && <PreviewImagem url={url} etiqueta={anexo.etiqueta} onFechar={() => setAVerGrande(false)} />}
    </>
  )
}

function GaleriaFotosAnexadas({ fotosAnexadas, anexosAnexados }: { fotosAnexadas: string[]; anexosAnexados: string[] }) {
  const fotos = useLiveQuery(
    () => db.fotos.where('id').anyOf(fotosAnexadas.length > 0 ? fotosAnexadas : ['__nenhuma__']).toArray(),
    [fotosAnexadas.join(',')],
  )
  const anexos = useLiveQuery(
    () => db.anexos.where('id').anyOf(anexosAnexados.length > 0 ? anexosAnexados : ['__nenhum__']).toArray(),
    [anexosAnexados.join(',')],
  )

  const total = (fotos?.length ?? 0) + (anexos?.length ?? 0)
  if (total === 0) return null

  return (
    <div className="bg-muted/30 rounded-lg border p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-sm font-medium">Fotos anexadas ao relatório</span>
        <Badge variant="secondary">{total}</Badge>
      </div>
      <div className="flex flex-wrap gap-2">
        {fotos?.map((foto) => (
          <MiniaturaFotoCandidato key={foto.id} blob={foto.blob} numero={foto.numero} />
        ))}
        {anexos?.map((anexo) => (
          <MiniaturaAnexoAnexado key={anexo.id} anexo={anexo} />
        ))}
      </div>
    </div>
  )
}

interface PassoSeccaoProps {
  seccao: SeccaoTextoRelatorio
  outrasSeccoes: SeccaoTextoRelatorio[]
  textareaRef: RefObject<HTMLTextAreaElement | null>
  aRegenerar: boolean
  onFocarTexto: () => void
  onAlterarTexto: (texto: string) => void
  onAlterarEscala: (escala: EscalaQualitativa) => void
  onRegenerar: () => void
  onColarSeccao: (idOrigem: string) => void
  onCopiar: () => void
  copiado: boolean
}

function PassoSeccao({
  seccao,
  outrasSeccoes,
  textareaRef,
  aRegenerar,
  onFocarTexto,
  onAlterarTexto,
  onAlterarEscala,
  onRegenerar,
  onColarSeccao,
  onCopiar,
  copiado,
}: PassoSeccaoProps) {
  const { setNodeRef, isOver } = useDroppable({ id: 'zona-texto' })

  return (
    <div className="flex flex-col gap-4">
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

      <div ref={setNodeRef} className={cn('rounded-lg transition-shadow', isOver && 'ring-primary ring-2')}>
        <Textarea
          key={`${seccao.id}:${seccao.texto}`}
          ref={textareaRef}
          defaultValue={seccao.texto}
          onFocus={onFocarTexto}
          onBlur={(e) => e.target.value !== seccao.texto && onAlterarTexto(e.target.value)}
          placeholder="Texto desta secção…"
          className="min-h-40"
        />
      </div>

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
    </div>
  )
}

function RevisaoFinal({
  seccoes,
  textoCompleto,
  onCopiar,
  copiado,
  assuntoEmail,
  fotosAnexadas,
  anexosAnexados,
}: {
  seccoes: SeccaoTextoRelatorio[]
  textoCompleto: string
  onCopiar: (texto: string, chave: string) => void
  copiado: string | null
  assuntoEmail: string | null
  fotosAnexadas: string[]
  anexosAnexados: string[]
}) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Documento completo</h1>
        <div className="flex flex-wrap gap-2">
          {assuntoEmail && (
            <BotaoEnviarBojEmail assunto={assuntoEmail} corpo={textoCompleto} fotosAnexadas={fotosAnexadas} anexosAnexados={anexosAnexados} />
          )}
          <Button variant="outline" size="sm" onClick={() => onCopiar(textoCompleto, 'tudo')} className="shrink-0 gap-1">
            <Copy className="size-4" />
            {copiado === 'tudo' ? 'Copiado' : 'Copiar tudo'}
          </Button>
        </div>
      </div>
      <GaleriaFotosAnexadas fotosAnexadas={fotosAnexadas} anexosAnexados={anexosAnexados} />
      <div className="flex flex-col gap-4">
        {seccoes.map((s) => (
          <div key={s.id} className="rounded-lg border p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="font-medium">
                {s.titulo}
                {s.escala !== undefined && (
                  <span className="text-muted-foreground font-normal"> — {ROTULOS_ESCALA_QUALITATIVA[s.escala as EscalaQualitativa]}</span>
                )}
              </p>
              <Button variant="ghost" size="icon-xs" onClick={() => onCopiar(s.texto, s.id)} aria-label={`Copiar ${s.titulo}`}>
                <Copy className={cn('size-3.5', copiado === s.id && 'text-primary')} />
              </Button>
            </div>
            <p className="text-muted-foreground text-sm break-words whitespace-pre-wrap">{(s.numeracaoPropria ? s.texto : numerarBloco(s.texto)) || '—'}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Abre a app de email já com o assunto e o documento completo do BOJ no corpo — sem destinatário
 * fixo (o delegado escolhe, ex.: enviar a si próprio como cópia de segurança). Vão em anexo todas
 * as fotos já inseridas nalguma secção (`fotosAnexadas` — ex.: verificação com anomalia
 * fotografada), pedido do utilizador: "todas as fotos devem ser anexadas ao email se forem também
 * 'anexadas' ao relatório", e também os anexos (fotos/PDF) de pontos a validar (`anexosAnexados`,
 * `Anexo.pontoValidarId`) — mesmo pedido, "as imagens aí adicionadas não estão a ser adicionadas ao
 * BOJ e no email como attachment".
 */
function BotaoEnviarBojEmail({
  assunto,
  corpo,
  fotosAnexadas,
  anexosAnexados,
}: {
  assunto: string
  corpo: string
  fotosAnexadas: string[]
  anexosAnexados: string[]
}) {
  const [aEnviar, setAEnviar] = useState(false)
  const fotos = useLiveQuery(
    () => db.fotos.where('id').anyOf(fotosAnexadas.length > 0 ? fotosAnexadas : ['__nenhuma__']).toArray(),
    [fotosAnexadas.join(',')],
  )
  const anexos = useLiveQuery(
    () => db.anexos.where('id').anyOf(anexosAnexados.length > 0 ? anexosAnexados : ['__nenhum__']).toArray(),
    [anexosAnexados.join(',')],
  )

  if (!envioEmailDisponivel()) return null

  async function enviar() {
    setAEnviar(true)
    try {
      const anexosParaEmail: AnexoParaEmail[] = [
        ...(fotos ?? []).map((foto) => ({ nome: `${nomeFoto(foto.numero)}.${extensaoDoTipo(foto.blob.type)}`, ficheiro: foto.blob })),
        ...(anexos ?? []).map((anexo) => ({ nome: `${anexo.etiqueta}.${extensaoDoTipo(anexo.ficheiro.type)}`, ficheiro: anexo.ficheiro })),
      ]
      await enviarPorEmail('', assunto, corpo, anexosParaEmail)
    } finally {
      setAEnviar(false)
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={enviar} loading={aEnviar} className="shrink-0 gap-1">
      <Mail className="size-4" />
      Enviar por email
    </Button>
  )
}
