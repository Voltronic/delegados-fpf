import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

interface OpcoesConfirmarEliminar {
  titulo?: string
  descricao?: ReactNode
}

/**
 * Estado + diálogo partilhados por todos os botões de eliminar da app — nenhum apaga de imediato
 * (regra 7 do `CLAUDE.md`, toda eliminação de dados persistidos exige confirmação explícita).
 * `pedirConfirmacao(alvo)` abre o diálogo para esse alvo; `dialogo` é o JSX a renderizar uma vez
 * no componente que usa o hook (fica escondido enquanto `alvo` for `null`).
 */
export function useConfirmarEliminar<T>(onConfirmar: (alvo: T) => void, opcoes?: OpcoesConfirmarEliminar) {
  const [alvo, setAlvo] = useState<T | null>(null)

  const dialogo = (
    <AlertDialog open={alvo !== null} onOpenChange={(aberto) => !aberto && setAlvo(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{opcoes?.titulo ?? 'Eliminar?'}</AlertDialogTitle>
          <AlertDialogDescription>{opcoes?.descricao ?? 'Não pode ser desfeito.'}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (alvo !== null) onConfirmar(alvo)
              setAlvo(null)
            }}
          >
            Eliminar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )

  return { pedirConfirmacao: setAlvo, dialogo }
}
