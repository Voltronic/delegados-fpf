import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { atualizarFaseJogo } from '@/adapters/storage/jogos'
import { formatarDataHora, rotuloFase } from '@/domain/formatacao'
import { BarraNavegacaoModos } from './BarraNavegacaoModos'
import { EcraPreparar } from '@/ui/preparar/EcraPreparar'
import { EcraPreJogo } from '@/ui/prejogo/EcraPreJogo'
import { EcraReuniao } from '@/ui/reuniao/EcraReuniao'
import { EcraModoJogo } from '@/ui/modojogo/EcraModoJogo'
import { IndicadorEstadoJogo } from '@/ui/comum/IndicadorEstadoJogo'
import { AvisoReuniao } from '@/ui/comum/AvisoReuniao'
import { PainelPendentes } from '@/ui/comum/PainelPendentes'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { ArrowLeft } from 'lucide-react'

interface EcraJogoProps {
  jogoId: string
  onFechar: () => void
}

export function EcraJogo({ jogoId, onFechar }: EcraJogoProps) {
  const jogo = useLiveQuery(() => db.jogos.get(jogoId), [jogoId])
  const equipas = useLiveQuery(() => db.equipas.toArray())
  const clubes = useLiveQuery(() => db.clubes.toArray())

  function nomeEquipa(equipaId: string): string {
    const equipa = equipas?.find((e) => e.id === equipaId)
    const clube = equipa && clubes?.find((c) => c.id === equipa.clubeId)
    return clube?.nome ?? '—'
  }

  if (!jogo) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <p className="text-muted-foreground text-sm">A carregar jogo…</p>
      </div>
    )
  }

  return (
    <div className="flex min-h-svh flex-col" style={{ paddingBottom: 'calc(5rem + env(safe-area-inset-bottom))' }}>
      <header
        className="bg-primary text-primary-foreground shadow-elevation-2 flex shrink-0 items-center gap-3 p-4"
        style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
      >
        <Button
          variant="ghost"
          size="icon"
          onClick={onFechar}
          aria-label="Voltar aos jogos"
          className="text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
        >
          <ArrowLeft />
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg leading-tight font-semibold">
            {nomeEquipa(jogo.equipaVisitadaId)} — {nomeEquipa(jogo.equipaVisitanteId)}
          </h1>
          <p className="text-primary-foreground/80 text-sm">
            {jogo.numero ? `Nº ${jogo.numero} · ` : ''}
            {formatarDataHora(jogo.dataHora)}
          </p>
        </div>
        <IndicadorEstadoJogo dataHoraJogo={jogo.dataHora} iniciadoEm={jogo.iniciadoEm} terminadoEm={jogo.terminadoEm} />
      </header>

      <div className="shrink-0 px-4 pt-4 empty:p-0">
        <AvisoReuniao
          jogoId={jogoId}
          dataHoraJogo={jogo.dataHora}
          fase={jogo.fase}
          reuniaoConcluidaEm={jogo.reuniaoConcluidaEm}
          avisoReuniaoDispensadoEm={jogo.avisoReuniaoDispensadoEm}
        />
      </div>

      <div className="shrink-0 p-4 empty:p-0">
        <PainelPendentes jogoId={jogoId} />
      </div>

      <main className="flex-1 p-4">
        {jogo.fase === 'preparar' ? (
          <EcraPreparar jogoId={jogoId} />
        ) : jogo.fase === 'pre' ? (
          <EcraPreJogo jogoId={jogoId} />
        ) : jogo.fase === 'reuniao' ? (
          <EcraReuniao jogoId={jogoId} />
        ) : jogo.fase === 'jogo' ? (
          <EcraModoJogo jogoId={jogoId} />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>{rotuloFase(jogo.fase)}</CardTitle>
              <CardDescription>Este modo ainda vai ser construído numa fase seguinte.</CardDescription>
            </CardHeader>
            <CardContent className="text-muted-foreground text-sm">
              A mudança de modo já fica guardada — fecha a app e volta a abrir este jogo para confirmar.
            </CardContent>
          </Card>
        )}
      </main>

      <BarraNavegacaoModos ativo={jogo.fase} onMudar={(fase) => atualizarFaseJogo(jogo.id, fase)} />
    </div>
  )
}
