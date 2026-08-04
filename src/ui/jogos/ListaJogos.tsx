import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { definirFaseAoAbrir, eliminarJogo } from '@/adapters/storage/jogos'
import logoFpf from '@/assets/fpf-logo.png'
import { formatarDataHora, rotuloFase } from '@/domain/formatacao'
import { NovoJogoDialog } from './NovoJogoDialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { CalendarClock, MapPin, Settings, Trash2 } from 'lucide-react'

interface ListaJogosProps {
  onAbrirJogo: (jogoId: string) => void
  onAbrirConfiguracao: () => void
}

export function ListaJogos({ onAbrirJogo, onAbrirConfiguracao }: ListaJogosProps) {
  const jogos = useLiveQuery(() =>
    db.jogos.toArray().then((lista) => lista.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))),
  )
  const clubes = useLiveQuery(() => db.clubes.toArray())
  const equipas = useLiveQuery(() => db.equipas.toArray())
  const competicoes = useLiveQuery(() => db.competicoes.toArray())
  const [aEliminar, setAEliminar] = useState<string | null>(null)

  function nomeEquipa(equipaId: string): string {
    const equipa = equipas?.find((e) => e.id === equipaId)
    const clube = equipa && clubes?.find((c) => c.id === equipa.clubeId)
    return clube?.nome ?? '—'
  }

  function nomeCompeticao(competicaoId: string): string {
    return competicoes?.find((c) => c.id === competicaoId)?.nome ?? '—'
  }

  async function abrirJogo(jogoId: string) {
    await definirFaseAoAbrir(jogoId)
    onAbrirJogo(jogoId)
  }

  return (
    <div
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6 pb-24"
      style={{ paddingTop: 'max(1.5rem, env(safe-area-inset-top))' }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <img src={logoFpf} alt="" className="h-10 w-auto shrink-0" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Jogos</h1>
            <p className="text-muted-foreground text-sm">Delegado FPF</p>
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={onAbrirConfiguracao} aria-label="Configuração">
          <Settings className="size-5" />
        </Button>
      </div>
      <NovoJogoDialog onCriado={onAbrirJogo} />

      {jogos?.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Ainda não há jogos. Cria o primeiro com o botão acima.
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-3">
        {jogos?.map((jogo) => (
          <Card key={jogo.id} className="cursor-pointer rounded-lg transition-colors hover:bg-accent/50">
            <CardHeader onClick={() => abrirJogo(jogo.id)}>
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline">{nomeCompeticao(jogo.competicaoId)}</Badge>
                  {jogo.numero && <Badge variant="outline">Nº {jogo.numero}</Badge>}
                  {jogo.jornada && <Badge variant="outline">Jornada {jogo.jornada}</Badge>}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="min-w-0 text-base">
                    {nomeEquipa(jogo.equipaVisitadaId)} — {nomeEquipa(jogo.equipaVisitanteId)}
                  </CardTitle>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge variant="secondary">{rotuloFase(jogo.fase)}</Badge>
                    <AlertDialog open={aEliminar === jogo.id} onOpenChange={(v) => setAEliminar(v ? jogo.id : null)}>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          aria-label="Eliminar jogo"
                          onClick={(e) => {
                            e.stopPropagation()
                            setAEliminar(jogo.id)
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Eliminar este jogo?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Apaga todos os registos, fotos, anexos e relatórios associados. Não pode ser desfeito.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction onClick={() => eliminarJogo(jogo.id)}>Eliminar</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
                <div className="text-muted-foreground flex flex-col gap-1 text-sm">
                  <span className="flex items-center gap-1.5">
                    <CalendarClock className="size-3.5 shrink-0" />
                    {formatarDataHora(jogo.dataHora)}
                  </span>
                  {jogo.estadio && (
                    <span className="flex items-center gap-1.5">
                      <MapPin className="size-3.5 shrink-0" />
                      {jogo.estadio}
                    </span>
                  )}
                </div>
              </div>
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  )
}
