import { Button } from '@/components/ui/button'
import { Delete } from 'lucide-react'

interface TecladoNumericoProps {
  valor: string
  onAlterar: (valor: string) => void
  maxDigitos?: number
}

/**
 * Teclado numérico próprio no ecrã (nunca o do sistema — PLANO.md secção 5), botões grandes para
 * uso de pé com uma mão. Puramente controlado: quem o usa decide o que fazer com `valor` (guardar,
 * confirmar, etc.) — este componente só edita a string de dígitos.
 */
export function TecladoNumerico({ valor, onAlterar, maxDigitos = 3 }: TecladoNumericoProps) {
  function tocar(digito: string) {
    if (valor.length >= maxDigitos) return
    onAlterar(valor + digito)
  }

  return (
    <div className="grid grid-cols-3 gap-2">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
        <Button key={d} type="button" variant="outline" className="h-11 text-base" onClick={() => tocar(d)}>
          {d}
        </Button>
      ))}
      <Button type="button" variant="outline" className="h-11 text-base" onClick={() => onAlterar('')} aria-label="Limpar">
        <Delete className="size-4" />
      </Button>
      <Button type="button" variant="outline" className="h-11 text-base" onClick={() => tocar('0')}>
        0
      </Button>
      <Button
        type="button"
        variant="outline"
        className="h-11 text-base"
        onClick={() => onAlterar(valor.slice(0, -1))}
        disabled={!valor}
        aria-label="Apagar último dígito"
      >
        ⌫
      </Button>
    </div>
  )
}
