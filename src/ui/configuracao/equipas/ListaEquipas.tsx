import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { EditorPerfilEquipa } from './EditorPerfilEquipa'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

/** Uma equipa (`db.equipas`, clube+competição) é criada automaticamente ao criar o primeiro jogo — nunca há "Nova equipa" aqui, ao contrário de Competições/Guiões. */
export function ListaEquipas() {
  const equipas = useLiveQuery(() => db.equipas.toArray())
  const clubes = useLiveQuery(() => db.clubes.toArray())
  const competicoes = useLiveQuery(() => db.competicoes.toArray())
  const [emEdicaoId, setEmEdicaoId] = useState<string | null>(null)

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
    </div>
  )
}
