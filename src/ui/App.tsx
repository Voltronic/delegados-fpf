import { useEffect, useState } from 'react'
import { importarSeedSeNecessario } from '@/adapters/storage/seedImport'
import { ListaJogos } from '@/ui/jogos/ListaJogos'
import { EcraJogo } from '@/ui/jogo/EcraJogo'
import { EcraConfiguracao } from '@/ui/configuracao/EcraConfiguracao'

export function App() {
  const [pronto, setPronto] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [jogoAbertoId, setJogoAbertoId] = useState<string | null>(null)
  const [mostrarConfiguracao, setMostrarConfiguracao] = useState(false)

  useEffect(() => {
    importarSeedSeNecessario()
      .then(() => setPronto(true))
      .catch((e: unknown) => {
        console.error('Falha ao importar configuração inicial', e)
        setErro(e instanceof Error ? e.message : 'Falha ao importar configuração inicial')
      })
  }, [])

  if (erro) {
    return (
      <div className="flex min-h-svh items-center justify-center p-4">
        <p className="text-destructive text-sm">{erro}</p>
      </div>
    )
  }

  if (!pronto) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <p className="text-muted-foreground text-sm">A preparar…</p>
      </div>
    )
  }

  if (jogoAbertoId) {
    return <EcraJogo jogoId={jogoAbertoId} onFechar={() => setJogoAbertoId(null)} />
  }

  if (mostrarConfiguracao) {
    return <EcraConfiguracao onVoltar={() => setMostrarConfiguracao(false)} />
  }

  return <ListaJogos onAbrirJogo={setJogoAbertoId} onAbrirConfiguracao={() => setMostrarConfiguracao(true)} />
}
