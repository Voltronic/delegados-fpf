import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { EditorCampo } from './EditorCampo'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Plus } from 'lucide-react'

export function ListaCampos() {
  const campos = useLiveQuery(() =>
    db.campos.toArray().then((lista) => lista.sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, 'pt'))),
  )
  const [emEdicao, setEmEdicao] = useState<string | null | undefined>(undefined)

  if (emEdicao !== undefined) {
    return <EditorCampo campoId={emEdicao} onVoltar={() => setEmEdicao(undefined)} />
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Campos</h2>
        <Button size="sm" onClick={() => setEmEdicao(null)} className="gap-1">
          <Plus className="size-4" />
          Novo campo
        </Button>
      </div>

      <div className="flex flex-col gap-3">
        {campos?.map((campo) => (
          <Card
            key={campo.id}
            className="cursor-pointer transition-colors hover:bg-accent/50"
            onClick={() => setEmEdicao(campo.id)}
          >
            <CardHeader>
              <CardTitle className="text-base">{campo.etiqueta}</CardTitle>
              <CardDescription>{campo.tipo}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>

      {campos?.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Ainda não há campos configurados.
          </CardContent>
        </Card>
      )}
    </div>
  )
}
