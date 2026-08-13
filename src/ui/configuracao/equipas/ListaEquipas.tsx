import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { eliminarTodosOsClubes } from '@/adapters/storage/jogos'
import { EditorPerfilEquipa } from './EditorPerfilEquipa'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import { Trash2 } from 'lucide-react'

/** Uma equipa (`db.equipas`, clube+competição) é criada automaticamente ao criar o primeiro jogo — nunca há "Nova equipa" aqui, ao contrário de Competições/Guiões. */
export function ListaEquipas() {
  const equipas = useLiveQuery(() => db.equipas.toArray())
  const clubes = useLiveQuery(() => db.clubes.toArray())
  const competicoes = useLiveQuery(() => db.competicoes.toArray())
  const jogos = useLiveQuery(() => db.jogos.toArray())
  const [emEdicaoId, setEmEdicaoId] = useState<string | null>(null)
  const [aConfirmarApagarTudo, setAConfirmarApagarTudo] = useState(false)
  const [aApagar, setAApagar] = useState(false)

  function nomeClube(clubeId: string): string {
    return clubes?.find((c) => c.id === clubeId)?.nome ?? '—'
  }

  function nomeCompeticao(competicaoId: string): string {
    return competicoes?.find((c) => c.id === competicaoId)?.nome ?? '—'
  }

  const emEdicao = emEdicaoId ? equipas?.find((e) => e.id === emEdicaoId) : undefined
  if (emEdicao) {
    return (
      <EditorPerfilEquipa
        equipaId={emEdicao.id}
        nomeClube={nomeClube(emEdicao.clubeId)}
        nomeCompeticao={nomeCompeticao(emEdicao.competicaoId)}
        onVoltar={() => setEmEdicaoId(null)}
      />
    )
  }

  const equipasOrdenadas = [...(equipas ?? [])].sort((a, b) => {
    const competicaoCmp = nomeCompeticao(a.competicaoId).localeCompare(nomeCompeticao(b.competicaoId), 'pt')
    return competicaoCmp !== 0 ? competicaoCmp : nomeClube(a.clubeId).localeCompare(nomeClube(b.clubeId), 'pt')
  })

  async function apagarTudo() {
    setAApagar(true)
    try {
      await eliminarTodosOsClubes()
      setAConfirmarApagarTudo(false)
    } finally {
      setAApagar(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">Equipas</h2>
        <p className="text-muted-foreground text-sm">
          Uma ficha por clube+competição — os dados que se repetem de jogo para jogo (contactos, infraestrutura do recinto). Aparecem aqui a partir do
          primeiro jogo criado dessa equipa.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {equipasOrdenadas.map((equipa) => (
          <Card key={equipa.id} className="cursor-pointer transition-colors hover:bg-accent/50" onClick={() => setEmEdicaoId(equipa.id)}>
            <CardHeader>
              <CardTitle className="text-base">{nomeClube(equipa.clubeId)}</CardTitle>
              <CardDescription>{nomeCompeticao(equipa.competicaoId)}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>

      {equipas?.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Ainda não há equipas — aparecem aqui assim que criares o primeiro jogo de um clube numa competição.
          </CardContent>
        </Card>
      )}

      {clubes && clubes.length > 0 && (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="text-base">Zona de risco</CardTitle>
            <CardDescription>
              Para limpar dados de teste — apaga todos os clubes, todas as equipas e todos os jogos associados (eventos, ocorrências, BOJ, RO, fotos,
              tudo). Competições, guiões, campos, condições e frases-modelo não são afetados.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" variant="destructive" className="gap-1" onClick={() => setAConfirmarApagarTudo(true)}>
              <Trash2 className="size-4" />
              Apagar todos os clubes
            </Button>
          </CardContent>
        </Card>
      )}

      <AlertDialog open={aConfirmarApagarTudo} onOpenChange={(v) => !aApagar && setAConfirmarApagarTudo(v)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar todos os clubes?</AlertDialogTitle>
            <AlertDialogDescription>
              Apaga {clubes?.length ?? 0} clube{(clubes?.length ?? 0) === 1 ? '' : 's'}, {equipas?.length ?? 0} equipa
              {(equipas?.length ?? 0) === 1 ? '' : 's'} e {jogos?.length ?? 0} jogo{(jogos?.length ?? 0) === 1 ? '' : 's'} — incluindo todos os eventos,
              ocorrências, relatórios e fotos desses jogos. Competições, guiões e restante configuração ficam intactos. Não pode ser desfeito.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={aApagar}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={apagarTudo} disabled={aApagar}>
              {aApagar ? 'A apagar…' : 'Apagar tudo'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
