import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { atualizarEvento, eliminarEvento, registarEvento } from '@/adapters/storage/eventos'
import { definirSubstituicaoExtraLesaoCabeca } from '@/adapters/storage/jogos'
import type { TipoEvento } from '@/domain/desporto'
import { contagemSubstituicoes, ehSegmentoDeProlongamento } from '@/domain/jogo'
import type { ContagemSubstituicoes, Evento, SegmentoJogo } from '@/domain/jogo'
import { TecladoNumerico } from '@/ui/comum/TecladoNumerico'
import { useConfirmarEliminar } from '@/ui/comum/useConfirmarEliminar'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { ArrowLeftRight, CircleDot, Goal, Trash2 } from 'lucide-react'

interface RegistoEventosProps {
  jogoId: string
  tiposEvento: TipoEvento[]
  tempoAtual: string
  periodoAtualId: string | undefined
  segmentos: SegmentoJogo[]
  periodosIniciadosEm: Record<string, string> | undefined
  substituicaoExtraLesaoCabeca: boolean
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
}

/**
 * Ícone por tipo de evento, só para poupar espaço nos botões — a etiqueta de `tiposEvento`
 * (configurável, nunca hardcoded) continua a ser a fonte da verdade, sempre presente como
 * `aria-label`/`title`. Um tipo desconhecido (config nova, ainda sem ícone próprio) cai no
 * ícone genérico em vez de partir — nunca assume que só estes quatro existem.
 */
function IconeTipoEvento({ tipoId }: { tipoId: string }) {
  if (tipoId === 'golo') return <Goal className="size-5" />
  if (tipoId === 'substituicao') return <ArrowLeftRight className="size-5" />
  if (tipoId === 'cartao-amarelo') return <span className="block h-5 w-3.5 rounded-[2px] bg-yellow-400" />
  if (tipoId === 'cartao-vermelho') return <span className="block h-5 w-3.5 rounded-[2px] bg-red-600" />
  return <CircleDot className="size-5" />
}

/**
 * "Registar primeiro, detalhar depois" (PLANO.md secção 5): tocar tipo+equipa grava logo o
 * evento, com o tempo/período de agora — o número do atleta e o detalhe ficam para a seguir,
 * sem bloquear o próximo registo.
 */
export function RegistoEventos({
  jogoId,
  tiposEvento,
  tempoAtual,
  periodoAtualId,
  segmentos,
  periodosIniciadosEm,
  substituicaoExtraLesaoCabeca,
  nomeEquipaVisitada,
  nomeEquipaVisitante,
}: RegistoEventosProps) {
  const eventos = useLiveQuery(
    () => db.eventos.where('jogoId').equals(jogoId).toArray().then((lista) => lista.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))),
    [jogoId],
  )
  const [expandidoId, setExpandidoId] = useState<string | null>(null)
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>((id) => eliminarEvento(id), {
    titulo: 'Eliminar evento?',
  })

  // Contagem de substituições/paragens só faz sentido se este desporto tiver mesmo esse tipo de
  // evento configurado (regra 4 do CLAUDE.md — nunca assumir que 'substituicao' existe).
  const temSubstituicao = tiposEvento.some((t) => t.id === 'substituicao')
  const chegouAoProlongamento = Object.keys(periodosIniciadosEm ?? {}).some(ehSegmentoDeProlongamento)

  async function registar(tipo: string, equipa: 'visitada' | 'visitante') {
    const id = await registarEvento(jogoId, tempoAtual, periodoAtualId ?? '', tipo, equipa)
    setExpandidoId(id)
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

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="text-sm">Registo de eventos</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          {(['visitada', 'visitante'] as const).map((equipa) => (
            <div key={equipa} className="flex flex-col items-center gap-1.5">
              <span className="w-full truncate text-center text-xs font-medium">
                {equipa === 'visitada' ? nomeEquipaVisitada : nomeEquipaVisitante}
              </span>
              {temSubstituicao && (
                <IndicadorSubstituicoes
                  contagem={contagemSubstituicoes(eventos ?? [], equipa, segmentos, chegouAoProlongamento, substituicaoExtraLesaoCabeca)}
                />
              )}
              <div className="grid grid-cols-2 gap-1.5">
                {tiposEvento.map((tipo) => (
                  <Button
                    key={tipo.id}
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-11"
                    aria-label={tipo.etiqueta}
                    title={tipo.etiqueta}
                    onClick={() => registar(tipo.id, equipa)}
                  >
                    <IconeTipoEvento tipoId={tipo.id} />
                  </Button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {temSubstituicao && (
          <label className="flex items-center gap-2 text-xs">
            <Checkbox
              checked={substituicaoExtraLesaoCabeca}
              onCheckedChange={(v) => definirSubstituicaoExtraLesaoCabeca(jogoId, v === true)}
            />
            Lesão grave na cabeça — substituição extra autorizada (+1 para as duas equipas)
          </label>
        )}

        <div className="flex flex-col gap-1.5">
          <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">Últimos eventos</span>
          {eventos?.length === 0 && <p className="text-muted-foreground text-sm">Ainda sem eventos registados.</p>}
          {eventos?.slice(0, 8).map((evento) => (
            <LinhaEvento
              key={evento.id}
              evento={evento}
              etiquetaTipo={tiposEvento.find((t) => t.id === evento.tipo)?.etiqueta ?? evento.tipo}
              nomeEquipa={evento.equipa === 'visitada' ? nomeEquipaVisitada : nomeEquipaVisitante}
              expandido={expandidoId === evento.id}
              onTocar={() => setExpandidoId(expandidoId === evento.id ? null : evento.id)}
              onFechar={() => setExpandidoId(null)}
              numerosUsados={numerosUsados(evento.equipa)}
              onEliminar={() => pedirConfirmacao(evento.id)}
            />
          ))}
        </div>
      </CardContent>
      {dialogo}
    </Card>
  )
}

/**
 * Só informativo — nunca impede registar mais uma substituição/paragem além do máximo (a app
 * nunca bloqueia o delegado, que é sempre a autoridade sobre o que se passa no relvado). Fica a
 * vermelho assim que uma das duas contagens atinge ou ultrapassa o respetivo máximo.
 */
function IndicadorSubstituicoes({ contagem }: { contagem: ContagemSubstituicoes }) {
  const acimaDoLimite = contagem.substituicoes >= contagem.maxSubstituicoes || contagem.paragens >= contagem.maxParagens
  return (
    <span className={cn('text-[11px] tabular-nums', acimaDoLimite ? 'font-semibold text-destructive' : 'text-muted-foreground')}>
      Sub {contagem.substituicoes}/{contagem.maxSubstituicoes} · Paragens {contagem.paragens}/{contagem.maxParagens}
    </span>
  )
}

interface LinhaEventoProps {
  evento: Evento
  etiquetaTipo: string
  nomeEquipa: string
  expandido: boolean
  onTocar: () => void
  onFechar: () => void
  numerosUsados: number[]
  onEliminar: () => void
}

/** Classes do botão "ativo" (`default` já é vermelho/primary — só a substituição precisa de vermelho/verde à parte). */
const COR_SAI = 'bg-red-600 text-white hover:bg-red-600/90'
const COR_ENTRA = 'bg-green-600 text-white hover:bg-green-600/90'

function LinhaEvento({ evento, etiquetaTipo, nomeEquipa, expandido, onTocar, onFechar, numerosUsados, onEliminar }: LinhaEventoProps) {
  const substituicao = evento.tipo === 'substituicao'
  const [campoAtivo, setCampoAtivo] = useState<'sai' | 'entra'>('sai')
  const [digitos, setDigitos] = useState('')
  const [detalhe, setDetalhe] = useState(evento.detalhe ?? '')

  // Substituição: aplicar "sai" avança logo para "entra" (ainda há o segundo número a fazer,
  // não fecha); aplicar "entra" (ou o número único de qualquer outro tipo) fecha — "registar
  // primeiro, detalhar depois", mas sem deixar o teclado aberto depois de já não haver nada a fazer.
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

  return (
    <div className="rounded-lg border">
      <div className="flex items-center gap-2 p-1.5">
        <button type="button" onClick={onTocar} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <span className="text-muted-foreground shrink-0 text-xs tabular-nums">{evento.tempo}</span>
          <span className="truncate text-xs font-medium">{etiquetaTipo}</span>
          <span className="text-muted-foreground truncate text-xs">{nomeEquipa}</span>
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
