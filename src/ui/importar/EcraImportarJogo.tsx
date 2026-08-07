import { useEffect, useState } from 'react'
import { db } from '@/adapters/storage/db'
import { importarPacoteJogo, lerFicheiroDfpfRecebido, lerPacoteJogo } from '@/adapters/ficheiros/dfpf'
import type { PacoteJogo } from '@/adapters/ficheiros/dfpf'
import type { Jogo } from '@/domain/jogo'
import { formatarDataHora } from '@/domain/formatacao'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'

interface EcraImportarJogoProps {
  uri: string
  onConcluido: () => void
}

type Estado =
  | { fase: 'a-ler' }
  | { fase: 'erro'; mensagem: string }
  | { fase: 'pronto'; pacote: PacoteJogo; nomeCompeticao: string; jogoLocal: Jogo | undefined }
  | { fase: 'a-importar' }
  | { fase: 'concluido' }

/**
 * Aberto ao receber um `.dfpf` (`App.tsx`, via `ouvirRececaoDfpf`). Duplicado (mesmo `id` de jogo
 * já existe neste dispositivo) é uma das três exceções da lista fechada de confirmações — nunca
 * decide sozinho qual versão manter, mostra sempre as duas horas de atualização.
 */
export function EcraImportarJogo({ uri, onConcluido }: EcraImportarJogoProps) {
  const [estado, setEstado] = useState<Estado>({ fase: 'a-ler' })

  useEffect(() => {
    ;(async () => {
      const ficheiro = await lerFicheiroDfpfRecebido(uri)
      if (ficheiro.erroLeitura || !ficheiro.conteudo) {
        setEstado({ fase: 'erro', mensagem: ficheiro.erroLeitura ?? 'Não foi possível ler o ficheiro.' })
        return
      }
      try {
        const pacote = lerPacoteJogo(ficheiro.conteudo)
        const competicao = await db.competicoes.get(pacote.jogo.competicaoId)
        if (!competicao) {
          setEstado({
            fase: 'erro',
            mensagem:
              'Este jogo pertence a uma competição que não existe neste dispositivo — configura-a primeiro (Configuração → Competições) antes de importar.',
          })
          return
        }
        const jogoLocal = await db.jogos.get(pacote.jogo.id)
        setEstado({ fase: 'pronto', pacote, nomeCompeticao: competicao.nome, jogoLocal })
      } catch (e) {
        setEstado({ fase: 'erro', mensagem: e instanceof Error ? e.message : 'Ficheiro inválido.' })
      }
    })()
  }, [uri])

  async function confirmar(pacote: PacoteJogo) {
    setEstado({ fase: 'a-importar' })
    await importarPacoteJogo(pacote)
    setEstado({ fase: 'concluido' })
  }

  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <Card className="w-full max-w-md">
        {estado.fase === 'a-ler' && (
          <CardContent className="text-muted-foreground py-10 text-center text-sm">A ler o ficheiro…</CardContent>
        )}

        {estado.fase === 'erro' && (
          <>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="text-destructive size-5" />
                Não foi possível importar
              </CardTitle>
              <CardDescription>{estado.mensagem}</CardDescription>
            </CardHeader>
            <CardFooter>
              <Button onClick={onConcluido} className="w-full">
                Fechar
              </Button>
            </CardFooter>
          </>
        )}

        {estado.fase === 'pronto' && (
          <>
            <CardHeader>
              <CardTitle>Importar jogo?</CardTitle>
              <CardDescription>
                {estado.nomeCompeticao}
                {estado.pacote.jogo.numero ? ` · Nº ${estado.pacote.jogo.numero}` : ''}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p className="text-sm">
                {estado.pacote.nomeClubeVisitado} — {estado.pacote.nomeClubeVisitante}
                <br />
                {formatarDataHora(estado.pacote.jogo.dataHora)}
              </p>

              {estado.jogoLocal && (
                <div className="bg-muted flex flex-col gap-1.5 rounded-lg p-3 text-sm">
                  <p className="flex items-center gap-1.5 font-medium">
                    <AlertTriangle className="size-4 shrink-0" />
                    Já existe este jogo neste dispositivo.
                  </p>
                  <p>Versão local: atualizada às {formatarDataHora(estado.jogoLocal.atualizadoEm)}</p>
                  <p>Versão recebida: atualizada às {formatarDataHora(estado.pacote.jogo.atualizadoEm)}</p>
                  <p className="text-muted-foreground">
                    {estado.pacote.jogo.atualizadoEm > estado.jogoLocal.atualizadoEm
                      ? 'A versão recebida é mais recente.'
                      : 'A versão local é mais recente.'}
                  </p>
                </div>
              )}
            </CardContent>
            <CardFooter className="flex gap-2">
              <Button variant="outline" onClick={onConcluido} className="flex-1">
                {estado.jogoLocal ? 'Manter o atual' : 'Cancelar'}
              </Button>
              <Button onClick={() => confirmar(estado.pacote)} className="flex-1">
                {estado.jogoLocal ? 'Substituir pelo recebido' : 'Importar'}
              </Button>
            </CardFooter>
          </>
        )}

        {estado.fase === 'a-importar' && (
          <CardContent className="text-muted-foreground py-10 text-center text-sm">A importar…</CardContent>
        )}

        {estado.fase === 'concluido' && (
          <>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="size-5 text-green-600" />
                Jogo importado
              </CardTitle>
            </CardHeader>
            <CardFooter>
              <Button onClick={onConcluido} className="w-full">
                Voltar aos jogos
              </Button>
            </CardFooter>
          </>
        )}
      </Card>
    </div>
  )
}
