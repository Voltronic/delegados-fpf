import { useEffect, useState } from 'react'
import { importarSeedSeNecessario } from '@/adapters/storage/seedImport'
import { ListaJogos } from '@/ui/jogos/ListaJogos'
import { EcraJogo } from '@/ui/jogo/EcraJogo'
import { EcraConfiguracao } from '@/ui/configuracao/EcraConfiguracao'
import { EcraDocumentos } from '@/ui/documentos/EcraDocumentos'
import logoFpf from '@/assets/fpf-logo.png'

export function App() {
  const [pronto, setPronto] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [jogoAbertoId, setJogoAbertoId] = useState<string | null>(null)
  const [mostrarConfiguracao, setMostrarConfiguracao] = useState(false)
  const [mostrarDocumentos, setMostrarDocumentos] = useState(false)

  useEffect(() => {
    // Mínimo de 1.5s no ecrã de arranque, mesmo quando a importação do seed é instantânea (só
    // acontece na primeira vez) — para o brasão da FPF aparecer sempre, não só na instalação inicial.
    const duracaoMinima = new Promise((resolve) => setTimeout(resolve, 1500))
    Promise.all([importarSeedSeNecessario(), duracaoMinima])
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
      <div className="bg-background flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
        <img src={logoFpf} alt="" className="h-36 w-auto" />
        <h1 className="text-xl font-semibold tracking-tight text-balance">Federação Portuguesa de Futebol</h1>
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

  if (mostrarDocumentos) {
    return <EcraDocumentos onVoltar={() => setMostrarDocumentos(false)} />
  }

  return (
    <ListaJogos
      onAbrirJogo={setJogoAbertoId}
      onAbrirConfiguracao={() => setMostrarConfiguracao(true)}
      onAbrirDocumentos={() => setMostrarDocumentos(true)}
    />
  )
}
