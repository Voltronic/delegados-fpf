import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { EditorConfiguracaoRelatorio } from './EditorConfiguracaoRelatorio'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function ListaConfiguracoesRelatorio() {
  const configuracoes = useLiveQuery(() => db.configuracoesRelatorio.toArray())
  const [emEdicao, setEmEdicao] = useState<string | undefined>(undefined)

  if (emEdicao !== undefined) {
    return <EditorConfiguracaoRelatorio configuracaoId={emEdicao} onVoltar={() => setEmEdicao(undefined)} />
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Frases-modelo e fragmentos</h2>

      <div className="flex flex-col gap-3">
        {configuracoes?.map((c) => (
          <Card key={c.id} className="cursor-pointer transition-colors hover:bg-accent/50" onClick={() => setEmEdicao(c.id)}>
            <CardHeader>
              <CardTitle className="text-base">{c.nome}</CardTitle>
              <CardDescription>
                {c.frasesModelo.length} frases-modelo · {c.fragmentos.length} fragmentos
              </CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  )
}
