import { useEffect, useState } from 'react'
import { importarPacoteConfiguracao, lerPacoteConfiguracao } from '@/adapters/ficheiros/dfpfconf'
import type { PacoteConfiguracao } from '@/adapters/ficheiros/dfpfconf'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'

interface EcraImportarConfiguracaoProps {
  /** Conteúdo já lido do `.dfpfconf` — de onde veio (intent nativo, seletor de ficheiros) é irrelevante aqui. */
  conteudo: string | null
  erroLeitura: string | null
  onConcluido: () => void
}

type Estado =
  | { fase: 'a-ler' }
  | { fase: 'erro'; mensagem: string }
  | { fase: 'pronto'; pacote: PacoteConfiguracao }
  | { fase: 'a-importar' }
  | { fase: 'concluido' }

/**
 * Aberto ao receber um `.dfpfconf` — mesmo padrão do `.dfpf` (`EcraImportarJogo.tsx`): intent
 * nativo (`App.tsx`) ou seletor de ficheiros manual (`EcraConfiguracao.tsx`). Ao contrário do
 * `.dfpf`, não há duplicado a resolver — só existe uma configuração de cada vez, por isso a única
 * confirmação é "sobrescrever configuração ao importar .dfpfconf" (lista fechada do CLAUDE.md).
 */
export function EcraImportarConfiguracao({ conteudo, erroLeitura, onConcluido }: EcraImportarConfiguracaoProps) {
  const [estado, setEstado] = useState<Estado>({ fase: 'a-ler' })

  useEffect(() => {
    if (erroLeitura || !conteudo) {
      setEstado({ fase: 'erro', mensagem: erroLeitura ?? 'Não foi possível ler o ficheiro.' })
      return
    }
    try {
      setEstado({ fase: 'pronto', pacote: lerPacoteConfiguracao(conteudo) })
    } catch (e) {
      setEstado({ fase: 'erro', mensagem: e instanceof Error ? e.message : 'Ficheiro inválido.' })
    }
  }, [conteudo, erroLeitura])

  async function confirmar(pacote: PacoteConfiguracao) {
    setEstado({ fase: 'a-importar' })
    await importarPacoteConfiguracao(pacote)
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
              <CardTitle>Substituir toda a configuração?</CardTitle>
              <CardDescription>
                Desportos, condições, campos, competições, guiões, frases, documentos (e as pastas onde estão organizados) e
                regulamentos — tudo o que está configurado neste dispositivo é substituído pelo conteúdo do ficheiro. Os jogos já
                criados não são afetados.
              </CardDescription>
            </CardHeader>
            <CardFooter className="flex gap-2">
              <Button variant="outline" onClick={onConcluido} className="flex-1">
                Cancelar
              </Button>
              <Button onClick={() => confirmar(estado.pacote)} className="flex-1">
                Substituir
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
                Configuração importada
              </CardTitle>
            </CardHeader>
            <CardFooter>
              <Button onClick={onConcluido} className="w-full">
                Fechar
              </Button>
            </CardFooter>
          </>
        )}
      </Card>
    </div>
  )
}
