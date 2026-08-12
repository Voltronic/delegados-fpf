import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { EditorConfiguracaoRelatorio } from './EditorConfiguracaoRelatorio'
import { EditorConfiguracaoBoj } from '@/ui/configuracao/boj/EditorConfiguracaoBoj'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function ListaConfiguracoesRelatorio() {
  const configuracoes = useLiveQuery(() => db.configuracoesRelatorio.toArray())
  const [emEdicao, setEmEdicao] = useState<string | undefined>(undefined)
  const [bojEmEdicao, setBojEmEdicao] = useState(false)

  if (bojEmEdicao) {
    return <EditorConfiguracaoBoj onVoltar={() => setBojEmEdicao(false)} />
  }
  if (emEdicao !== undefined) {
    return <EditorConfiguracaoRelatorio configuracaoId={emEdicao} onVoltar={() => setEmEdicao(undefined)} />
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Secções do Boletim de Organização de Jogo</h2>
        <Card className="cursor-pointer transition-colors hover:bg-accent/50" onClick={() => setBojEmEdicao(true)}>
          <CardHeader>
            <CardTitle className="text-base">Boletim de Organização de Jogo (BOJ)</CardTitle>
            <CardDescription>Que campos alimentam cada secção — ajustar, não começar do zero.</CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Frases-modelo e fragmentos</h2>
        <div className="flex flex-col gap-3">
          {/* O BOJ nunca usa frases-modelo (ficava sempre "0 frases-modelo · 0 fragmentos", uma entrada confusa a duplicar o cartão dedicado acima) — só o Relatório de Ocorrências, por agora. */}
          {configuracoes
            ?.filter((c) => c.id !== 'boletim-organizacao-jogo')
            .map((c) => (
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
    </div>
  )
}
