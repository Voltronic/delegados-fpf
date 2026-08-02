import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Trash2 } from 'lucide-react'

interface ItemComEtiqueta {
  id: string
  etiqueta: string
}

interface EditorListaLinhasProps<T extends ItemComEtiqueta> {
  itens: T[]
  onAlterar: (itens: T[]) => void
  criarItem: () => T
  campoExtra?: (item: T, atualizar: (parcial: Partial<T>) => void) => React.ReactNode
  placeholder?: string
}

export function EditorListaLinhas<T extends ItemComEtiqueta>({
  itens,
  onAlterar,
  criarItem,
  campoExtra,
  placeholder = 'Nova etiqueta…',
}: EditorListaLinhasProps<T>) {
  function atualizarLinha(id: string, parcial: Partial<T>) {
    onAlterar(itens.map((item) => (item.id === id ? { ...item, ...parcial } : item)))
  }

  function remover(id: string) {
    onAlterar(itens.filter((item) => item.id !== id))
  }

  return (
    <div className="flex flex-col gap-2">
      {itens.map((item) => (
        <div key={item.id} className="flex items-center gap-2">
          <Input
            value={item.etiqueta}
            onChange={(e) => atualizarLinha(item.id, { etiqueta: e.target.value } as Partial<T>)}
            placeholder={placeholder}
            className="flex-1"
          />
          {campoExtra?.(item, (parcial) => atualizarLinha(item.id, parcial))}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Remover linha"
            onClick={() => remover(item.id)}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => onAlterar([...itens, criarItem()])}>
        Adicionar
      </Button>
    </div>
  )
}
