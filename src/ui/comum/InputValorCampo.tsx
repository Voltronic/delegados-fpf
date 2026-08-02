import type { Campo, ValorCampo } from '@/domain/campo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Trash2 } from 'lucide-react'

interface InputValorCampoProps {
  campo: Campo
  valor: ValorCampo['valor'] | undefined
  onAlterar: (valor: ValorCampo['valor']) => void
}

interface ListaDeValoresProps {
  valores: string[]
  tipo: 'texto' | 'numero'
  onAlterar: (valores: string[]) => void
}

export function ListaDeValores({ valores, tipo, onAlterar }: ListaDeValoresProps) {
  function alterarLinha(index: number, novoValor: string) {
    onAlterar(valores.map((v, i) => (i === index ? novoValor : v)))
  }

  function remover(index: number) {
    onAlterar(valores.filter((_, i) => i !== index))
  }

  return (
    <div className="flex flex-col gap-2">
      {valores.map((v, index) => (
        <div key={index} className="flex items-center gap-2">
          <Input
            type={tipo === 'numero' ? 'number' : 'text'}
            value={v}
            onChange={(e) => alterarLinha(index, e.target.value)}
            className="flex-1"
          />
          <Button type="button" variant="ghost" size="icon" aria-label="Remover linha" onClick={() => remover(index)}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="gap-1 self-start" onClick={() => onAlterar([...valores, ''])}>
        <Plus className="size-4" />
        Adicionar
      </Button>
    </div>
  )
}

export function InputValorCampo({ campo, valor, onAlterar }: InputValorCampoProps) {
  switch (campo.tipo) {
    case 'texto':
      return <Input value={(valor as string) ?? ''} onChange={(e) => onAlterar(e.target.value)} />

    case 'numero':
      return (
        <Input
          type="number"
          value={valor === null || valor === undefined ? '' : (valor as number)}
          onChange={(e) => onAlterar(e.target.value === '' ? null : Number(e.target.value))}
        />
      )

    case 'sim-nao':
    case 'presenca': {
      const rotulos = campo.tipo === 'presenca' ? (['Presente', 'Ausente'] as const) : (['Sim', 'Não'] as const)
      return (
        <div className="flex gap-2">
          <Button type="button" size="sm" variant={valor === true ? 'default' : 'outline'} onClick={() => onAlterar(true)}>
            {rotulos[0]}
          </Button>
          <Button type="button" size="sm" variant={valor === false ? 'default' : 'outline'} onClick={() => onAlterar(false)}>
            {rotulos[1]}
          </Button>
        </div>
      )
    }

    case 'sim-nao-naoutilizado':
      return (
        <div className="flex gap-2">
          <Button type="button" size="sm" variant={valor === 'sim' ? 'default' : 'outline'} onClick={() => onAlterar('sim')}>
            Sim
          </Button>
          <Button type="button" size="sm" variant={valor === 'nao' ? 'default' : 'outline'} onClick={() => onAlterar('nao')}>
            Não
          </Button>
          <Button
            type="button"
            size="sm"
            variant={valor === 'nao-utilizado' ? 'default' : 'outline'}
            onClick={() => onAlterar('nao-utilizado')}
          >
            Não utilizado
          </Button>
        </div>
      )

    case 'selecao':
    case 'escala-qualitativa':
      return (
        <Select value={(valor as string) ?? ''} onValueChange={onAlterar}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Escolher…" />
          </SelectTrigger>
          <SelectContent>
            {(campo.opcoes ?? []).map((opcao) => (
              <SelectItem key={opcao} value={opcao}>
                {opcao}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )

    case 'lista-repetivel':
      return <ListaDeValores valores={(valor as string[]) ?? []} tipo="texto" onAlterar={onAlterar} />

    case 'lista-numerica-com-soma': {
      const valores = (valor as string[]) ?? []
      const total = valores.reduce((soma, v) => soma + (Number(v) || 0), 0)
      return (
        <div className="flex flex-col gap-2">
          <ListaDeValores valores={valores} tipo="numero" onAlterar={onAlterar} />
          <p className="text-sm font-medium">Total: {total}</p>
        </div>
      )
    }

    default:
      return null
  }
}
