import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import {
  exportarFicheiroTeste,
  ouvirRececaoDfpf,
  type FicheiroDfpfRecebido,
} from '@/adapters/ficheiros/dfpf'
import { Button } from '@/components/ui/button'

export function EspigaoPartilha() {
  const [recebido, setRecebido] = useState<FicheiroDfpfRecebido | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const disponivel = Capacitor.getPlatform() === 'android'

  useEffect(() => {
    if (!disponivel) return
    const handlePromise = ouvirRececaoDfpf(setRecebido)
    return () => {
      handlePromise.then((h) => h.remove())
    }
  }, [disponivel])

  async function exportar() {
    setErro(null)
    try {
      await exportarFicheiroTeste()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao partilhar o ficheiro')
    }
  }

  return (
    <div className="flex flex-col gap-3 p-4">
      <p className="text-sm text-muted-foreground">
        {disponivel
          ? 'Toca para gerar um .dfpf de teste e abrir o menu de partilha nativo.'
          : 'Partilha e receção só existem em Android empacotado.'}
      </p>

      <Button onClick={exportar} disabled={!disponivel}>
        Exportar e partilhar .dfpf de teste
      </Button>

      {erro && <p className="text-destructive">{erro}</p>}

      <div className="rounded border p-3 text-sm">
        <p className="font-medium">Último .dfpf recebido</p>
        {!recebido && <p className="text-muted-foreground">Nenhum ainda — toca num .dfpf recebido no telemóvel.</p>}
        {recebido && (
          <>
            <p className="break-all">{recebido.uri}</p>
            {recebido.erroLeitura && <p className="text-destructive">{recebido.erroLeitura}</p>}
            {recebido.conteudo && <pre className="whitespace-pre-wrap">{recebido.conteudo}</pre>}
          </>
        )}
      </div>
    </div>
  )
}
