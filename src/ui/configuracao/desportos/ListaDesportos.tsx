import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { EditorDesporto } from './EditorDesporto'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Plus } from 'lucide-react'

export function ListaDesportos() {
  const desportos = useLiveQuery(() =>
    db.desportos.toArray().then((lista) => lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))),
  )
  const [emEdicao, setEmEdicao] = useState<string | null | undefined>(undefined)

  if (emEdicao !== undefined) {
    return <EditorDesporto desportoId={emEdicao} onVoltar={() => setEmEdicao(undefined)} />
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Desportos</h2>
        <Button size="sm" onClick={() => setEmEdicao(null)} className="gap-1">
          <Plus className="size-4" />
          Novo desporto
        </Button>
      </div>

      <div className="flex flex-col gap-3">
        {desportos?.map((desporto) => (
          <Card
            key={desporto.id}
            className="cursor-pointer transition-colors hover:bg-accent/50"
            onClick={() => setEmEdicao(desporto.id)}
          >
            <CardHeader>
              <CardTitle className="text-base">{desporto.nome}</CardTitle>
              <CardDescription>
                {desporto.estruturaTempo.periodos.length} períodos ·{' '}
                {desporto.registaEventos ? `${desporto.tiposEvento.length} tipos de evento` : 'sem registo de eventos'} ·{' '}
                {desporto.catalogoVerificacoes.length} verificações
              </CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>

      {desportos?.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Ainda não há desportos configurados.
          </CardContent>
        </Card>
      )}
    </div>
  )
}
