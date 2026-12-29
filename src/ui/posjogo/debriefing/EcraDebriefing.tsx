import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { db } from '@/adapters/storage/db'
import { adicionarTemaDebriefing, eliminarTemaDebriefing, ocultarItemDebriefing, reordenarItensDebriefing } from '@/adapters/storage/debriefing'
import { itensAutomaticosDebriefing, ordenarPorEstadoDebriefing, type OrigemItemDebriefing } from '@/domain/debriefing'
import { formatarMomentoOcorrencia } from '@/domain/formatacao'
import type { Ocorrencia } from '@/domain/jogo'
import { ModoReuniaoDebriefing, type ItemAgendaDebriefing } from './ModoReuniaoDebriefing'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useConfirmarEliminar } from '@/ui/comum/useConfirmarEliminar'
import { GripVertical, Presentation, Trash2, X } from 'lucide-react'

interface EcraDebriefingProps {
  jogoId: string
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
  onFechar: () => void
}

const ROTULOS_ORIGEM: Record<OrigemItemDebriefing | 'manual', string> = {
  registoBoj: 'Registo do BOJ',
  verificacao: 'Verificação',
  pontoValidar: 'Validação',
  confirmacaoPos: 'Confirmação',
  campo: 'Procedimento',
  manual: 'Adicionado por ti',
}

interface LinhaProblema {
  id: string
  origem: OrigemItemDebriefing | 'manual'
  texto: string
}

export function EcraDebriefing({ jogoId, nomeEquipaVisitada, nomeEquipaVisitante, onFechar }: EcraDebriefingProps) {
  const jogo = useLiveQuery(() => db.jogos.get(jogoId), [jogoId])
  const competicao = useLiveQuery(() => (jogo ? db.competicoes.get(jogo.competicaoId) : undefined), [jogo])
  const desporto = useLiveQuery(() => (competicao ? db.desportos.get(competicao.desportoId) : undefined), [competicao])
  const bibliotecaCampos = useLiveQuery(() => db.campos.toArray())
  const valoresCampos = useLiveQuery(() => db.valoresCampos.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const verificacoes = useLiveQuery(() => db.verificacoes.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const pontosValidar = useLiveQuery(() => db.pontosValidar.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const registosBoj = useLiveQuery(() => db.registosBoj.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const ocorrencias = useLiveQuery(() => db.ocorrencias.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const temas = useLiveQuery(() => db.temasDebriefing.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const estadoItens = useLiveQuery(() => db.estadoItensDebriefing.where('jogoId').equals(jogoId).toArray(), [jogoId])

  const [novoTema, setNovoTema] = useState('')
  const [modoReuniaoAberto, setModoReuniaoAberto] = useState(false)
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>((id) => eliminarTemaDebriefing(id), {
    titulo: 'Eliminar tema?',
  })
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))

  const carregado = bibliotecaCampos && valoresCampos && verificacoes && pontosValidar && registosBoj && ocorrencias && temas && estadoItens
  if (!carregado) return null

  const ocultos = new Set(estadoItens.filter((e) => e.oculto).map((e) => e.itemId))

  const itensAutomaticos = itensAutomaticosDebriefing({
    bibliotecaCampos,
    valoresCampos,
    verificacoes,
    catalogoVerificacoes: desporto?.catalogoVerificacoes ?? [],
    pontosValidar,
    registosBoj,
  }).filter((item) => !ocultos.has(item.id))

  const temasVisiveis = temas.filter((t) => !ocultos.has(`manual:${t.id}`))

  const linhasProblemas: LinhaProblema[] = ordenarPorEstadoDebriefing(
    [
      ...itensAutomaticos.map((item) => ({ id: item.id, origem: item.origem, texto: item.texto })),
      ...temasVisiveis.map((t) => ({ id: `manual:${t.id}`, origem: 'manual' as const, texto: t.texto })),
    ],
    (l) => l.id,
    estadoItens,
  )

  const ocorrenciasBase = [...ocorrencias].sort((a, b) => a.numero - b.numero)
  const ocorrenciasOrdenadas = ordenarPorEstadoDebriefing(ocorrenciasBase, (o) => `ocorrencia:${o.id}`, estadoItens)

  const itensAgenda: ItemAgendaDebriefing[] = [
    ...ocorrenciasOrdenadas.map((o) => ({ id: `ocorrencia:${o.id}`, grupo: 'Ocorrências', texto: textoOcorrencia(o, nomeEquipaVisitada, nomeEquipaVisitante) })),
    ...linhasProblemas.map((l) => ({ id: l.id, grupo: 'Sugestões de melhoria / Problemas', texto: l.texto })),
  ]

  async function adicionarManual() {
    if (!novoTema.trim()) return
    await adicionarTemaDebriefing(jogoId, novoTema.trim())
    setNovoTema('')
  }

  async function arrastarOcorrenciaTerminou(evento: DragEndEvent) {
    const { active, over } = evento
    if (!over || active.id === over.id) return
    const ids = ocorrenciasOrdenadas.map((o) => `ocorrencia:${o.id}`)
    const indiceAtivo = ids.indexOf(String(active.id))
    const indiceOver = ids.indexOf(String(over.id))
    if (indiceAtivo === -1 || indiceOver === -1) return
    await reordenarItensDebriefing(jogoId, arrayMove(ids, indiceAtivo, indiceOver))
  }

  async function arrastarProblemaTerminou(evento: DragEndEvent) {
    const { active, over } = evento
    if (!over || active.id === over.id) return
    const ids = linhasProblemas.map((l) => l.id)
    const indiceAtivo = ids.indexOf(String(active.id))
    const indiceOver = ids.indexOf(String(over.id))
    if (indiceAtivo === -1 || indiceOver === -1) return
    await reordenarItensDebriefing(jogoId, arrayMove(ids, indiceAtivo, indiceOver))
  }

  if (modoReuniaoAberto) {
    return <ModoReuniaoDebriefing jogoId={jogoId} itens={itensAgenda} onFechar={() => setModoReuniaoAberto(false)} />
  }

  return (
    <div className="bg-background fixed inset-0 z-50 flex flex-col">
      <div className="flex items-center justify-between gap-2 p-3" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
        <Button variant="ghost" size="icon" onClick={onFechar} aria-label="Fechar debriefing">
          <X className="size-6" />
        </Button>
        <span className="font-medium">Debriefing final</span>
        <Button variant="ghost" size="icon" onClick={() => setModoReuniaoAberto(true)} aria-label="Entrar em modo reunião">
          <Presentation className="size-5" />
        </Button>
      </div>

      <div className="min-h-0 flex-1 flex flex-col gap-3 overflow-y-auto p-3">
        <Card className="shrink-0">
          <CardHeader>
            <CardTitle>Ocorrências</CardTitle>
            <CardDescription>Reportes já registados neste jogo — arrasta para a ordem em que os vais mencionar.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {ocorrenciasOrdenadas.length === 0 && <p className="text-muted-foreground text-sm">Ainda sem ocorrências registadas.</p>}
            {ocorrenciasOrdenadas.length > 0 && (
              <DndContext sensors={sensores} onDragEnd={arrastarOcorrenciaTerminou}>
                <SortableContext items={ocorrenciasOrdenadas.map((o) => `ocorrencia:${o.id}`)} strategy={verticalListSortingStrategy}>
                  {ocorrenciasOrdenadas.map((o) => (
                    <LinhaOcorrencia key={o.id} ocorrencia={o} nomeEquipaVisitada={nomeEquipaVisitada} nomeEquipaVisitante={nomeEquipaVisitante} />
                  ))}
                </SortableContext>
              </DndContext>
            )}
          </CardContent>
        </Card>

        <Card className="shrink-0">
          <CardHeader>
            <CardTitle>Sugestões de melhoria / Problemas</CardTitle>
            <CardDescription>
              Tudo o que não correu como deveria — registos do BOJ, verificações, validações e procedimentos. Arrasta para reordenar.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex gap-2">
              <Input
                placeholder="Adicionar tema a falar…"
                value={novoTema}
                onChange={(e) => setNovoTema(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && adicionarManual()}
              />
              <Button type="button" onClick={adicionarManual} disabled={!novoTema.trim()}>
                Adicionar
              </Button>
            </div>

            {linhasProblemas.length === 0 && <p className="text-muted-foreground text-sm">Sem problemas registados.</p>}

            {linhasProblemas.length > 0 && (
              <DndContext sensors={sensores} onDragEnd={arrastarProblemaTerminou}>
                <SortableContext items={linhasProblemas.map((l) => l.id)} strategy={verticalListSortingStrategy}>
                  {linhasProblemas.map((linha) => (
                    <LinhaProblemaArrastavel
                      key={linha.id}
                      linha={linha}
                      onRemover={() =>
                        linha.origem === 'manual' ? pedirConfirmacao(linha.id.replace(/^manual:/, '')) : ocultarItemDebriefing(jogoId, linha.id)
                      }
                    />
                  ))}
                </SortableContext>
              </DndContext>
            )}
          </CardContent>
        </Card>
      </div>
      {dialogo}
    </div>
  )
}

function textoOcorrencia(o: Ocorrencia, nomeEquipaVisitada: string, nomeEquipaVisitante: string): string {
  const equipa = o.equipa ? ` — ${o.equipa === 'visitada' ? nomeEquipaVisitada : nomeEquipaVisitante}` : ''
  return `#${o.numero} — ${formatarMomentoOcorrencia(o.momento, o.tempo)}${equipa}: ${o.descricao || '(sem descrição)'}`
}

function LinhaOcorrencia({
  ocorrencia,
  nomeEquipaVisitada,
  nomeEquipaVisitante,
}: {
  ocorrencia: Ocorrencia
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: `ocorrencia:${ocorrencia.id}` })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : undefined, zIndex: isDragging ? 1 : undefined }}
      className="flex items-start gap-2 border-b pb-2 text-sm last:border-b-0 last:pb-0"
    >
      <button type="button" aria-label={`Arrastar para reordenar ocorrência #${ocorrencia.numero}`} className="text-muted-foreground shrink-0 touch-none p-1" {...attributes} {...listeners}>
        <GripVertical className="size-4" />
      </button>
      <Badge variant="outline" className="mt-0.5 shrink-0">
        #{ocorrencia.numero}
      </Badge>
      <div>
        <p className="text-muted-foreground text-xs">
          {formatarMomentoOcorrencia(ocorrencia.momento, ocorrencia.tempo)}
          {ocorrencia.equipa ? ` — ${ocorrencia.equipa === 'visitada' ? nomeEquipaVisitada : nomeEquipaVisitante}` : ''}
        </p>
        <p>{ocorrencia.descricao || '(sem descrição)'}</p>
      </div>
    </div>
  )
}

function LinhaProblemaArrastavel({ linha, onRemover }: { linha: LinhaProblema; onRemover: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: linha.id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : undefined, zIndex: isDragging ? 1 : undefined }}
      className="flex items-start gap-2"
    >
      <button type="button" aria-label="Arrastar para reordenar" className="text-muted-foreground shrink-0 touch-none p-1" {...attributes} {...listeners}>
        <GripVertical className="size-4" />
      </button>
      <div className="min-w-0 flex-1">
        <Badge variant="secondary" className="mb-1 text-[10px]">
          {ROTULOS_ORIGEM[linha.origem]}
        </Badge>
        <p className="text-sm">{linha.texto}</p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="shrink-0"
        aria-label={linha.origem === 'manual' ? 'Eliminar tema' : 'Remover da lista'}
        onClick={onRemover}
      >
        {linha.origem === 'manual' ? <Trash2 className="size-4" /> : <X className="size-4" />}
      </Button>
    </div>
  )
}
