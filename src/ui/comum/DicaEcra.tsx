import { useEffect, useState } from 'react'
import { dicaEcraVista, marcarDicaEcraVista } from '@/adapters/storage/preferencias'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { LucideIcon } from 'lucide-react'

export interface ItemDicaEcra {
  Icone: LucideIcon
  titulo: string
  descricao: string
}

interface DicaEcraProps {
  /** Único por ecrã (ex.: "modo-jogo") — identifica a linha em `preferenciasApp.dicasEcraVistas`. */
  ecraId: string
  titulo: string
  itens: ItemDicaEcra[]
}

/**
 * Explicação automática das opções de um ecrã, mostrada só na primeira vez que o delegado o abre
 * (ver `adapters/storage/preferencias.ts`) — nunca mais depois de fechada. Complementa o tour de
 * boas-vindas (`TourInicial.tsx`, visão geral da app inteira): esta é a explicação de UM ecrã em
 * concreto, no momento em que o delegado o vê pela primeira vez.
 */
export function DicaEcra({ ecraId, titulo, itens }: DicaEcraProps) {
  const [visivel, setVisivel] = useState(false)

  useEffect(() => {
    let cancelado = false
    dicaEcraVista(ecraId).then((vista) => {
      if (!cancelado && !vista) setVisivel(true)
    })
    return () => {
      cancelado = true
    }
  }, [ecraId])

  function fechar() {
    setVisivel(false)
    marcarDicaEcraVista(ecraId)
  }

  return (
    <Dialog open={visivel} onOpenChange={(aberto) => !aberto && fechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3.5">
          {itens.map((item) => (
            <div key={item.titulo} className="flex items-start gap-3">
              <span className="bg-secondary text-secondary-foreground flex size-9 shrink-0 items-center justify-center rounded-full">
                <item.Icone className="size-4.5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium">{item.titulo}</p>
                <p className="text-muted-foreground text-sm">{item.descricao}</p>
              </div>
            </div>
          ))}
        </div>
        <Button onClick={fechar} className="mt-1 w-full">
          Entendi
        </Button>
      </DialogContent>
    </Dialog>
  )
}
