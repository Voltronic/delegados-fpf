import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { EditorCompeticao } from './EditorCompeticao'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Plus } from 'lucide-react'

export function ListaCompeticoes() {
  const competicoes = useLiveQuery(() =>
    db.competicoes.toArray().then((lista) => lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))),
  )
  const desportos = useLiveQuery(() => db.desportos.toArray())
  const [emEdicao, setEmEdicao] = useState<string | null | undefined>(undefined)

  if (emEdicao !== undefined) {
    return <EditorCompeticao competicaoId={emEdicao} onVoltar={() => setEmEdicao(undefined)} />
  }

  function nomeDesporto(desportoId: string): string {
    return desportos?.find((d) => d.id === desportoId)?.nome ?? desportoId
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Competições</h2>
        <Button size="sm" onClick={() => setEmEdicao(null)} className="gap-1">
          <Plus className="size-4" />
          Nova competição
        </Button>
      </div>

      <div className="flex flex-col gap-3">
        {competicoes?.map((competicao) => (
          <Card
            key={competicao.id}
            className="cursor-pointer transition-colors hover:bg-accent/50"
            onClick={() => setEmEdicao(competicao.id)}
          >
            <CardHeader>
              <CardTitle className="text-base">{competicao.nome}</CardTitle>
              <CardDescription>
                {nomeDesporto(competicao.desportoId)} · {competicao.camposObrigatorios.length} campos obrigatórios
              </CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>

      {competicoes?.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Ainda não há competições configuradas.
          </CardContent>
        </Card>
      )}
    </div>
  )
}
