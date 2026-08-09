import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { atualizarEvento, eliminarEvento, registarEvento } from '@/adapters/storage/eventos'
import type { TipoEvento } from '@/domain/desporto'
import type { Evento, SegmentoJogo } from '@/domain/jogo'
import { TecladoNumerico } from '@/ui/comum/TecladoNumerico'
import { useConfirmarEliminar } from '@/ui/comum/useConfirmarEliminar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { ArrowLeftRight, CircleDot, Goal, Trash2 } from 'lucide-react'

interface ControloDisciplinaProps {
  jogoId: string
  tiposEvento: TipoEvento[]
  segmentos: SegmentoJogo[]
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
}

/** Mesmo ícone por tipo já usado no registo durante o jogo (`RegistoEventos.tsx`) — mantém a leitura consistente entre os dois sítios. */
function IconeTipoEvento({ tipoId }: { tipoId: string }) {
  if (tipoId === 'golo') return <Goal className="size-5" />
  if (tipoId === 'substituicao') return <ArrowLeftRight className="size-5" />
  if (tipoId === 'cartao-amarelo') return <span className="block h-5 w-3.5 rounded-[2px] bg-yellow-400" />
  if (tipoId === 'cartao-vermelho') return <span className="block h-5 w-3.5 rounded-[2px] bg-red-600" />
  return <CircleDot className="size-5" />
}

/**
 * Confere o registo de eventos do delegado com o da equipa de arbitragem, já depois do jogo —
 * primeiro bloco a sério do ecrã Pós-jogo. Separado por equipa (2 tabs) porque é assim que a
 * conferência costuma ser feita, um lado de cada vez. Reaproveita os mesmos adaptadores do registo
 * durante o jogo (`registarEvento`/`atualizarEvento`/`eliminarEvento`) — os eventos são a mesma
 * tabela (`db.eventos`), só o sítio onde se editam é novo. Ao contrário do registo durante o jogo,
 * aqui não há relógio a correr: um evento novo nasce sem tempo (`tempo: ''`), já aberto para
 * preencher, e o tempo/período passam a ser editáveis (durante o jogo só se registam com o valor
 * "de agora", nunca se corrigem depois).
 */
export function ControloDisciplina({ jogoId, tiposEvento, segmentos, nomeEquipaVisitada, nomeEquipaVisitante }: ControloDisciplinaProps) {
  const eventos = useLiveQuery(
    () => db.eventos.where('jogoId').equals(jogoId).toArray().then((lista) => lista.sort((a, b) => a.criadoEm.localeCompare(b.criadoEm))),
    [jogoId],
  )
  const [expandidoId, setExpandidoId] = useState<string | null>(null)
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>((id) => eliminarEvento(id), { titulo: 'Eliminar evento?' })

  async function adicionar(tipo: string, equipa: 'visitada' | 'visitante') {
    const periodoOmissao = segmentos[segmentos.length - 1]?.id ?? ''
    const id = await registarEvento(jogoId, '', periodoOmissao, tipo, equipa)
    setExpandidoId(id)
  }

  function eventosDaEquipa(equipa: 'visitada' | 'visitante'): Evento[] {
    return eventos?.filter((e) => e.equipa === equipa) ?? []
  }

  function numerosUsados(equipa: 'visitada' | 'visitante'): number[] {
    if (!eventos) return []
    const vistos = new Set<number>()
    for (const e of eventos) {
      if (e.equipa !== equipa) continue
      if (e.numeroAtleta !== undefined) vistos.add(e.numeroAtleta)
      if (e.numeroAtletaEntra !== undefined) vistos.add(e.numeroAtletaEntra)
    }
    return [...vistos].slice(0, 6)
  }

  function bloco(equipa: 'visitada' | 'visitante') {
    const lista = eventosDaEquipa(equipa)
    return (
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-4 gap-1.5">
          {tiposEvento.map((tipo) => (
            <Button
              key={tipo.id}
              type="button"
              variant="outline"
              size="icon"
              className="size-11"
              aria-label={`Adicionar ${tipo.etiqueta}`}
              title={tipo.etiqueta}
              onClick={() => adicionar(tipo.id, equipa)}
            >
              <IconeTipoEvento tipoId={tipo.id} />
            </Button>
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          {lista.length === 0 && <p className="text-muted-foreground text-sm">Sem eventos registados.</p>}
          {lista.map((evento) => (
            <LinhaEvento
              key={evento.id}
              evento={evento}
              etiquetaTipo={tiposEvento.find((t) => t.id === evento.tipo)?.etiqueta ?? evento.tipo}
              segmentos={segmentos}
              expandido={expandidoId === evento.id}
              onTocar={() => setExpandidoId(expandidoId === evento.id ? null : evento.id)}
              onFechar={() => setExpandidoId(null)}
              numerosUsados={numerosUsados(equipa)}
              onEliminar={() => pedirConfirmacao(evento.id)}
            />
          ))}
        </div>
      </div>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Controlo da Disciplina</CardTitle>
        <CardDescription>Confere o registo com a equipa de arbitragem — adiciona, corrige ou remove o que for preciso.</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="visitada">
          <TabsList className="w-full">
            <TabsTrigger value="visitada" className="flex-1">
              {nomeEquipaVisitada}
            </TabsTrigger>
            <TabsTrigger value="visitante" className="flex-1">
              {nomeEquipaVisitante}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="visitada">{bloco('visitada')}</TabsContent>
          <TabsContent value="visitante">{bloco('visitante')}</TabsContent>
        </Tabs>
      </CardContent>
      {dialogo}
    </Card>
  )
}

interface LinhaEventoProps {
  evento: Evento
  etiquetaTipo: string
  segmentos: SegmentoJogo[]
  expandido: boolean
  onTocar: () => void
  onFechar: () => void
  numerosUsados: number[]
  onEliminar: () => void
}

const COR_SAI = 'bg-red-600 text-white hover:bg-red-600/90'
const COR_ENTRA = 'bg-green-600 text-white hover:bg-green-600/90'

function LinhaEvento({ evento, etiquetaTipo, segmentos, expandido, onTocar, onFechar, numerosUsados, onEliminar }: LinhaEventoProps) {
  const substituicao = evento.tipo === 'substituicao'
  const [campoAtivo, setCampoAtivo] = useState<'sai' | 'entra'>('sai')
  const [digitos, setDigitos] = useState('')
  const [detalhe, setDetalhe] = useState(evento.detalhe ?? '')
  const [tempo, setTempo] = useState(evento.tempo)

  function aplicar(numero: number) {
    setDigitos('')
    if (substituicao && campoAtivo === 'sai') {
      atualizarEvento(evento.id, { numeroAtleta: numero })
      setCampoAtivo('entra')
      return
    }
    atualizarEvento(evento.id, substituicao ? { numeroAtletaEntra: numero } : { numeroAtleta: numero })
    onFechar()
  }

  const etiquetaPeriodo = segmentos.find((s) => s.id === evento.periodo)?.etiqueta ?? evento.periodo

  return (
    <div className="rounded-lg border">
      <div className="flex items-center gap-2 p-1.5">
        <button type="button" onClick={onTocar} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <span className="text-muted-foreground shrink-0 text-xs tabular-nums">{evento.tempo || '—'}</span>
          <span className="text-muted-foreground shrink-0 truncate text-xs">{etiquetaPeriodo}</span>
          <span className="truncate text-xs font-medium">{etiquetaTipo}</span>
          {substituicao ? (
            <span className="ml-auto flex shrink-0 items-center gap-1 text-xs font-semibold">
              <span className="text-red-600">{evento.numeroAtleta ?? '?'}</span>
              <span className="text-muted-foreground">→</span>
              <span className="text-green-600">{evento.numeroAtletaEntra ?? '?'}</span>
            </span>
          ) : (
            <span className="ml-auto shrink-0 text-xs font-semibold">{evento.numeroAtleta ?? 'Nº?'}</span>
          )}
        </button>
        <Button variant="ghost" size="icon-sm" aria-label="Eliminar evento" onClick={onEliminar} className="shrink-0">
          <Trash2 className="size-3.5" />
        </Button>
      </div>

      {expandido && (
        <div className="flex flex-col gap-2 border-t p-2">
          <div className="flex flex-wrap gap-1.5">
            {segmentos.map((s) => (
              <Button
                key={s.id}
                type="button"
                size="sm"
                variant={evento.periodo === s.id ? 'default' : 'outline'}
                onClick={() => atualizarEvento(evento.id, { periodo: s.id })}
              >
                {s.etiqueta}
              </Button>
            ))}
          </div>
          <Input
            placeholder="Tempo (ex.: 23')"
            value={tempo}
            onChange={(e) => setTempo(e.target.value)}
            onBlur={() => atualizarEvento(evento.id, { tempo: tempo.trim() })}
          />

          {substituicao && (
            <div className="flex gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={campoAtivo === 'sai' ? 'default' : 'outline'}
                className={cn('flex-1', campoAtivo === 'sai' && COR_SAI)}
                onClick={() => {
                  setCampoAtivo('sai')
                  setDigitos('')
                }}
              >
                Sai {evento.numeroAtleta ?? ''}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={campoAtivo === 'entra' ? 'default' : 'outline'}
                className={cn('flex-1', campoAtivo === 'entra' && COR_ENTRA)}
                onClick={() => {
                  setCampoAtivo('entra')
                  setDigitos('')
                }}
              >
                Entra {evento.numeroAtletaEntra ?? ''}
              </Button>
            </div>
          )}

          {numerosUsados.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {numerosUsados.map((n) => (
                <Button key={n} type="button" variant="outline" size="sm" onClick={() => aplicar(n)}>
                  {n}
                </Button>
              ))}
            </div>
          )}

          <TecladoNumerico valor={digitos} onAlterar={setDigitos} />
          <Button
            type="button"
            size="sm"
            disabled={!digitos}
            className={cn('self-stretch', substituicao && (campoAtivo === 'sai' ? COR_SAI : COR_ENTRA))}
            onClick={() => aplicar(Number(digitos))}
          >
            Aplicar {substituicao ? (campoAtivo === 'sai' ? 'saída' : 'entrada') : 'número'} {digitos || '—'}
          </Button>

          <Input
            placeholder="Detalhe (opcional)…"
            value={detalhe}
            onChange={(e) => setDetalhe(e.target.value)}
            onBlur={() => atualizarEvento(evento.id, { detalhe: detalhe.trim() || undefined })}
          />
        </div>
      )}
    </div>
  )
}
