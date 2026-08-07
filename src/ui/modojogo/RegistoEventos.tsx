import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { atualizarEvento, eliminarEvento, registarEvento } from '@/adapters/storage/eventos'
import type { TipoEvento } from '@/domain/desporto'
import type { Evento } from '@/domain/jogo'
import { TecladoNumerico } from '@/ui/comum/TecladoNumerico'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { Trash2 } from 'lucide-react'

interface RegistoEventosProps {
  jogoId: string
  tiposEvento: TipoEvento[]
  tempoAtual: string
  periodoAtualId: string | undefined
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
}

/**
 * "Registar primeiro, detalhar depois" (PLANO.md secção 5): tocar tipo+equipa grava logo o
 * evento, com o tempo/período de agora — o número do atleta e o detalhe ficam para a seguir,
 * sem bloquear o próximo registo.
 */
export function RegistoEventos({ jogoId, tiposEvento, tempoAtual, periodoAtualId, nomeEquipaVisitada, nomeEquipaVisitante }: RegistoEventosProps) {
  const eventos = useLiveQuery(
    () => db.eventos.where('jogoId').equals(jogoId).toArray().then((lista) => lista.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))),
    [jogoId],
  )
  const [expandidoId, setExpandidoId] = useState<string | null>(null)

  async function registar(tipo: string, equipa: 'visitada' | 'visitante') {
    const id = await registarEvento(jogoId, tempoAtual, periodoAtualId ?? '', tipo, equipa)
    setExpandidoId(id)
  }

  function numerosUsados(equipa: 'visitada' | 'visitante'): number[] {
    if (!eventos) return []
    const vistos = new Set<number>()
    for (const e of eventos) {
      if (e.equipa === equipa && e.numeroAtleta !== undefined) vistos.add(e.numeroAtleta)
      if (vistos.size >= 6) break
    }
    return [...vistos]
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Registo de eventos</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          {(['visitada', 'visitante'] as const).map((equipa) => (
            <div key={equipa} className="flex flex-col gap-2">
              <span className="truncate text-center text-sm font-medium">
                {equipa === 'visitada' ? nomeEquipaVisitada : nomeEquipaVisitante}
              </span>
              {tiposEvento.map((tipo) => (
                <Button
                  key={tipo.id}
                  type="button"
                  variant="outline"
                  className="h-16 text-base"
                  onClick={() => registar(tipo.id, equipa)}
                >
                  {tipo.etiqueta}
                </Button>
              ))}
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2">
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
              numerosUsados={numerosUsados(evento.equipa)}
              onEliminar={() => eliminarEvento(evento.id)}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

interface LinhaEventoProps {
  evento: Evento
  etiquetaTipo: string
  nomeEquipa: string
  expandido: boolean
  onTocar: () => void
  numerosUsados: number[]
  onEliminar: () => void
}

function LinhaEvento({ evento, etiquetaTipo, nomeEquipa, expandido, onTocar, numerosUsados, onEliminar }: LinhaEventoProps) {
  const [digitos, setDigitos] = useState('')
  const [detalhe, setDetalhe] = useState(evento.detalhe ?? '')

  return (
    <div className="rounded-lg border">
      <div className="flex items-center gap-2 p-2">
        <button type="button" onClick={onTocar} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <span className="text-muted-foreground shrink-0 text-sm tabular-nums">{evento.tempo}</span>
          <span className="truncate text-sm font-medium">{etiquetaTipo}</span>
          <span className="text-muted-foreground truncate text-xs">{nomeEquipa}</span>
          <span className="ml-auto shrink-0 text-sm font-semibold">{evento.numeroAtleta ?? 'Nº?'}</span>
        </button>
        <Button variant="ghost" size="icon" aria-label="Eliminar evento" onClick={onEliminar} className="shrink-0">
          <Trash2 className="size-4" />
        </Button>
      </div>

      {expandido && (
        <div className="flex flex-col gap-3 border-t p-3">
          {numerosUsados.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {numerosUsados.map((n) => (
                <Button
                  key={n}
                  type="button"
                  variant={evento.numeroAtleta === n ? 'default' : 'secondary'}
                  size="sm"
                  onClick={() => atualizarEvento(evento.id, { numeroAtleta: n })}
                >
                  {n}
                </Button>
              ))}
            </div>
          )}

          <TecladoNumerico valor={digitos} onAlterar={setDigitos} />
          <Button
            type="button"
            disabled={!digitos}
            className={cn('self-stretch')}
            onClick={() => {
              atualizarEvento(evento.id, { numeroAtleta: Number(digitos) })
              setDigitos('')
            }}
          >
            Aplicar número {digitos || '—'}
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
