import { useEffect, useRef, useState, type RefObject } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import {
  gerarRo,
  regenerarSeccaoRo,
  atualizarSeccaoRelatorio,
  marcarCandidatoInserido,
  obterRoAtualizado,
  candidatosParaInserirRo,
} from '@/adapters/storage/relatorios'
import { ROTULOS_ESCALA_QUALITATIVA, numerarBloco, type EscalaQualitativa } from '@/domain/boletim'
import { ROTULOS_ESCALA_SIM_NAO, type EstadoSimNaoRo } from '@/domain/relatorioOcorrencias'
import type { SeccaoTextoRelatorio, ValorCabecalhoRelatorio } from '@/domain/jogo'
import { preencherFraseModeloOcorrencia, type CandidatoInsercaoRo, type ContextoGeracaoRo } from '@/domain/geracaoRo'
import { inserirNoCursor } from '@/domain/inserirTexto'
import type { FraseModelo } from '@/domain/fraseModelo'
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
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { cn } from '@/lib/utils'
import { ChevronLeft, ChevronRight, Copy, GripVertical, Mail, Plus, RefreshCw, RotateCcw, Sparkles, X } from 'lucide-react'

interface EcraGeracaoRoProps {
  jogoId: string
  onFechar: () => void
}

const ESCALAS_QUALITATIVAS: EscalaQualitativa[] = ['excelente', 'bom', 'satisfatorio', 'insatisfatorio']
const ESCALAS_SIM_NAO: EstadoSimNaoRo[] = ['sim', 'nao']

/** A secção é "sim-nao" quando a escala atual é um dos dois valores desse vocabulário — os dois conjuntos nunca se sobrepõem (`domain/geracaoRo.ts`), por isso basta olhar para o valor guardado, sem precisar de consultar o `ConfiguracaoRo` outra vez aqui. */
function ehEscalaSimNao(escala: string | undefined): escala is EstadoSimNaoRo {
  return escala === 'sim' || escala === 'nao'
}

export function EcraGeracaoRo({ jogoId, onFechar }: EcraGeracaoRoProps) {
  // Secções ainda não editadas à mão vêm sempre recalculadas a partir dos dados atuais do jogo —
  // nunca presas ao momento em que o RO foi gerado (ver `obterRoAtualizado`).
  const relatorio = useLiveQuery(() => obterRoAtualizado(jogoId), [jogoId])
  const candidatos = useLiveQuery(() => candidatosParaInserirRo(jogoId), [jogoId])
  const idsFotos = [...new Set((candidatos ?? []).flatMap((c) => c.fotos))]
  const fotos = useLiveQuery(() => db.fotos.where('id').anyOf(idsFotos.length > 0 ? idsFotos : ['__nenhuma__']).toArray(), [idsFotos.join(',')])
  const jogo = useLiveQuery(() => db.jogos.get(jogoId), [jogoId])
  const competicao = useLiveQuery(() => (jogo ? db.competicoes.get(jogo.competicaoId) : undefined), [jogo])
  const desporto = useLiveQuery(() => (competicao ? db.desportos.get(competicao.desportoId) : undefined), [competicao])
  const equipas = useLiveQuery(() => db.equipas.toArray())
  const clubes = useLiveQuery(() => db.clubes.toArray())
  const frasesModelo = useLiveQuery(() => db.configuracoesRelatorio.get('relatorio-ocorrencias'), [])?.frasesModelo ?? []
  const [indice, setIndice] = useState(0)
  const [aGerar, setAGerar] = useState(false)
  const [aRegenerar, setARegenerar] = useState(false)
  const [aReiniciar, setAReiniciar] = useState(false)
  const [aConfirmarReiniciar, setAConfirmarReiniciar] = useState(false)
  const [copiado, setCopiado] = useState<string | null>(null)
  const [candidatoArrastado, setCandidatoArrastado] = useState<CandidatoInsercaoRo | null>(null)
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
    jogo && competicao ? formatarAssuntoEmail(competicao.nome, 'RO', nomeEquipa(jogo.equipaVisitadaId), nomeEquipa(jogo.equipaVisitanteId)) : null

  // Contexto mínimo só para compor o texto de uma frase-modelo (equipa/tempo/parte) — não é o
  // contexto de geração completo, esse vive só no adaptador.
  const contextoModelo: ContextoGeracaoRo | null =
    jogo && desporto
      ? {
          jogo,
          competicao: competicao ?? { id: '', nome: '' },
          desporto,
          bibliotecaCampos: [],
          valoresCampos: [],
          ocorrencias: [],
          eventos: [],
          nomeEquipaVisitada: nomeEquipa(jogo.equipaVisitadaId),
          nomeEquipaVisitante: nomeEquipa(jogo.equipaVisitanteId),
        }
      : null

  if (relatorio === undefined) return null // useLiveQuery ainda a carregar

  async function gerar() {
    setAGerar(true)
    await gerarRo(jogoId)
    setAGerar(false)
  }

  async function reiniciar() {
    setAReiniciar(true)
    await gerarRo(jogoId)
    setIndice(0)
    setAReiniciar(false)
  }

  if (!relatorio || relatorio.seccoes.length === 0) {
    return (
      <div className="bg-background fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <Sparkles className="text-muted-foreground size-10" />
        <p className="text-muted-foreground max-w-sm">
          Gera o rascunho do Relatório de Ocorrências a partir do que já está registado neste jogo — depois é só ajustar.
        </p>
        <Button size="lg" onClick={gerar} loading={aGerar} className="gap-1">
          Gerar RO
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
    await regenerarSeccaoRo(jogoId, seccaoAtual.id)
    setARegenerar(false)
  }

  /** Posição atual do cursor/seleção no `<textarea>` da secção — `null` se nunca foi tocado (cai para "acrescentar no fim", ver `inserirNoCursor`). */
  function posicaoCursor(): { inicio: number; fim: number } | null {
    const el = textareaRef.current
    if (!el || !interagiuRef.current || el.selectionStart === null || el.selectionEnd === null) return null
    return { inicio: el.selectionStart, fim: el.selectionEnd }
  }

  async function inserirCandidato(candidato: CandidatoInsercaoRo, texto: string) {
    if (!seccaoAtual) return
    const textoBase = textareaRef.current?.value ?? seccaoAtual.texto
    const resultado = inserirNoCursor(textoBase, texto, posicaoCursor())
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
    if (candidato && evento.over?.id === 'zona-texto') inserirCandidato(candidato, candidato.texto)
  }

  return (
    <div className="bg-background fixed inset-0 z-50 flex flex-col">
      <div className="flex items-center justify-between p-3" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
        <Button variant="ghost" size="icon" onClick={onFechar} aria-label="Fechar geração do RO">
          <X className="size-6" />
        </Button>
        <span className="text-muted-foreground text-sm">
          {naRevisaoFinal ? 'Revisão final' : `${indiceSeguro + 1} de ${seccoes.length}`}
        </span>
        <Button variant="ghost" size="icon" onClick={() => setAConfirmarReiniciar(true)} disabled={aReiniciar} aria-label="Reiniciar RO">
          <RotateCcw className={cn('size-5', aReiniciar && 'animate-spin')} />
        </Button>
      </div>

      <AlertDialog open={aConfirmarReiniciar} onOpenChange={setAConfirmarReiniciar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reiniciar o RO?</AlertDialogTitle>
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
            />
          ) : (
            <div className="mx-auto flex max-w-2xl flex-col gap-4 pt-2">
              {candidatosPorInserir.length > 0 && (
                <PainelCandidatos
                  candidatos={candidatosPorInserir}
                  fotos={fotos ?? []}
                  frasesModelo={frasesModelo}
                  contextoModelo={contextoModelo}
                  onInserir={inserirCandidato}
                />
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

/** Resumo fixo do cabeçalho do RO (jogo, n.º, estádio, data, delegados, segurança…) — mesma ideia do BOJ (`CabecalhoResumo` em `EcraGeracaoBoj.tsx`), sempre visível por cima de qualquer passo. */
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
  frasesModelo,
  contextoModelo,
  onInserir,
}: {
  candidatos: CandidatoInsercaoRo[]
  fotos: { id: string; blob: Blob; numero: number }[]
  frasesModelo: FraseModelo[]
  contextoModelo: ContextoGeracaoRo | null
  onInserir: (candidato: CandidatoInsercaoRo, texto: string) => void
}) {
  return (
    <div className="bg-muted/50 rounded-lg border p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-sm font-medium">Dados por inserir</span>
        <Badge variant="secondary">{candidatos.length}</Badge>
      </div>
      <p className="text-muted-foreground mb-3 text-xs">Arrasta para o texto da secção, ou toca em "Inserir aqui".</p>
      <div className="flex flex-col gap-2">
        {candidatos.map((candidato) => (
          <CandidatoCard
            key={candidato.id}
            candidato={candidato}
            fotos={fotos.filter((f) => candidato.fotos.includes(f.id))}
            frasesModelo={frasesModelo
              .filter((f) => f.seccao === candidato.ocorrencia.seccaoRelatorio)
              .sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, 'pt'))}
            contextoModelo={contextoModelo}
            onInserir={(texto) => onInserir(candidato, texto)}
          />
        ))}
      </div>
    </div>
  )
}

function CandidatoCard({
  candidato,
  fotos,
  frasesModelo,
  contextoModelo,
  onInserir,
}: {
  candidato: CandidatoInsercaoRo
  fotos: { id: string; blob: Blob; numero: number }[]
  frasesModelo: FraseModelo[]
  contextoModelo: ContextoGeracaoRo | null
  onInserir: (texto: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: candidato.id })
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined
  const [modeloId, setModeloId] = useState<string>('cru')
  const [textoFinal, setTextoFinal] = useState<string | null>(null)

  function inserir() {
    if (modeloId === 'cru') {
      onInserir(candidato.texto)
      return
    }
    const modelo = frasesModelo.find((f) => f.id === modeloId)
    if (!modelo || !contextoModelo) {
      onInserir(candidato.texto)
      return
    }
    // Com modelo escolhido, mostra sempre a frase composta num popup antes de inserir — pode ter
    // placeholders por preencher (ex.: `{{localizacao}}`), o delegado tem de os poder corrigir.
    setTextoFinal(preencherFraseModeloOcorrencia(modelo, candidato.ocorrencia, contextoModelo))
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn('bg-background flex flex-col gap-2 rounded-md border p-2', isDragging && 'z-10 opacity-40')}
    >
      <div className="flex items-start gap-2">
        <button type="button" {...attributes} {...listeners} aria-label="Arrastar para inserir" className="text-muted-foreground shrink-0 touch-none p-1">
          <GripVertical className="size-4" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-sm break-words">{candidato.texto}</p>
          {fotos.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {fotos.map((foto) => (
                <MiniaturaFotoCandidato key={foto.id} blob={foto.blob} numero={foto.numero} />
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-6">
        {frasesModelo.length > 0 && (
          <Select value={modeloId} onValueChange={setModeloId}>
            <SelectTrigger className="h-8 w-auto min-w-0 flex-1 text-xs" size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cru">Sem modelo</SelectItem>
              {frasesModelo.map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.etiqueta}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Button type="button" variant="ghost" size="sm" onClick={inserir} className="ml-auto shrink-0 gap-1">
          <Plus className="size-3.5" />
          Inserir aqui
        </Button>
      </div>

      <Dialog open={textoFinal !== null} onOpenChange={(aberto) => !aberto && setTextoFinal(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Frase a inserir</DialogTitle>
            <DialogDescription>Ajusta o que for preciso — incluindo qualquer {'{{placeholder}}'} por preencher — antes de inserir.</DialogDescription>
          </DialogHeader>
          <Textarea value={textoFinal ?? ''} onChange={(e) => setTextoFinal(e.target.value)} className="min-h-32" />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setTextoFinal(null)}>
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (textoFinal !== null) onInserir(textoFinal)
                setTextoFinal(null)
              }}
            >
              Inserir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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

function GaleriaFotosAnexadas({ fotosAnexadas }: { fotosAnexadas: string[] }) {
  const fotos = useLiveQuery(
    () => db.fotos.where('id').anyOf(fotosAnexadas.length > 0 ? fotosAnexadas : ['__nenhuma__']).toArray(),
    [fotosAnexadas.join(',')],
  )

  if (!fotos || fotos.length === 0) return null

  return (
    <div className="bg-muted/30 rounded-lg border p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-sm font-medium">Fotos anexadas ao relatório</span>
        <Badge variant="secondary">{fotos.length}</Badge>
      </div>
      <div className="flex flex-wrap gap-2">
        {fotos.map((foto) => (
          <MiniaturaFotoCandidato key={foto.id} blob={foto.blob} numero={foto.numero} />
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
  onAlterarEscala: (escala: string) => void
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
  const simNao = ehEscalaSimNao(seccao.escala)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight break-words">{seccao.titulo}</h1>
        <Button variant="ghost" size="icon" onClick={onCopiar} aria-label={`Copiar ${seccao.titulo}`} className="shrink-0">
          <Copy className={cn('size-5', copiado && 'text-primary')} />
        </Button>
      </div>

      {seccao.escala !== undefined && (
        <Select value={seccao.escala} onValueChange={onAlterarEscala}>
          <SelectTrigger className="w-full sm:w-56">
            <SelectValue placeholder="Escolher…" />
          </SelectTrigger>
          <SelectContent>
            {simNao
              ? ESCALAS_SIM_NAO.map((escala) => (
                  <SelectItem key={escala} value={escala}>
                    {ROTULOS_ESCALA_SIM_NAO[escala]}
                  </SelectItem>
                ))
              : ESCALAS_QUALITATIVAS.map((escala) => (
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
}: {
  seccoes: SeccaoTextoRelatorio[]
  textoCompleto: string
  onCopiar: (texto: string, chave: string) => void
  copiado: string | null
  assuntoEmail: string | null
  fotosAnexadas: string[]
}) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Documento completo</h1>
        <div className="flex flex-wrap gap-2">
          {assuntoEmail && <BotaoEnviarRoEmail assunto={assuntoEmail} corpo={textoCompleto} fotosAnexadas={fotosAnexadas} />}
          <Button variant="outline" size="sm" onClick={() => onCopiar(textoCompleto, 'tudo')} className="shrink-0 gap-1">
            <Copy className="size-4" />
            {copiado === 'tudo' ? 'Copiado' : 'Copiar tudo'}
          </Button>
        </div>
      </div>
      <GaleriaFotosAnexadas fotosAnexadas={fotosAnexadas} />
      <div className="flex flex-col gap-4">
        {seccoes.map((s) => (
          <div key={s.id} className="rounded-lg border p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="font-medium">
                {s.titulo}
                {s.escala !== undefined && (
                  <span className="text-muted-foreground font-normal">
                    {' '}
                    — {ehEscalaSimNao(s.escala) ? ROTULOS_ESCALA_SIM_NAO[s.escala] : ROTULOS_ESCALA_QUALITATIVA[s.escala as EscalaQualitativa]}
                  </span>
                )}
              </p>
              <Button variant="ghost" size="icon-xs" onClick={() => onCopiar(s.texto, s.id)} aria-label={`Copiar ${s.titulo}`}>
                <Copy className={cn('size-3.5', copiado === s.id && 'text-primary')} />
              </Button>
            </div>
            <p className="text-muted-foreground text-sm break-words whitespace-pre-wrap">
              {(s.id === 'outros-comentarios' ? s.texto : numerarBloco(s.texto)) || '—'}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Como `BotaoEnviarBojEmail` (`EcraGeracaoBoj.tsx`) — sem destinatário fixo, fotos já inseridas nalguma secção vão em anexo. */
function BotaoEnviarRoEmail({ assunto, corpo, fotosAnexadas }: { assunto: string; corpo: string; fotosAnexadas: string[] }) {
  const [aEnviar, setAEnviar] = useState(false)
  const fotos = useLiveQuery(
    () => db.fotos.where('id').anyOf(fotosAnexadas.length > 0 ? fotosAnexadas : ['__nenhuma__']).toArray(),
    [fotosAnexadas.join(',')],
  )

  if (!envioEmailDisponivel()) return null

  async function enviar() {
    setAEnviar(true)
    try {
      const anexos: AnexoParaEmail[] = (fotos ?? []).map((foto) => ({
        nome: `${nomeFoto(foto.numero)}.${extensaoDoTipo(foto.blob.type)}`,
        ficheiro: foto.blob,
      }))
      await enviarPorEmail('', assunto, corpo, anexos)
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
