import type { Campo, ValorAssistencia, ValorCampo, ValorMvp } from '@/domain/campo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Trash2 } from 'lucide-react'

interface InputValorCampoProps {
  campo: Campo
  valor: ValorCampo['valor'] | undefined
  onAlterar: (valor: ValorCampo['valor']) => void
  /** Só usado quando `campo.opcoesDeCampo` está definido — valores atuais desse outro campo. */
  opcoesDeCampo?: string[]
  /** Só usado em `tipo: 'mvp'`, para identificar a equipa do jogador pelo nome do clube. */
  nomeEquipaVisitada?: string
  nomeEquipaVisitante?: string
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

interface ListaDeOpcoesDeCampoProps {
  valoresSelecionados: string[]
  opcoesDisponiveis: string[]
  onAlterar: (valores: string[]) => void
}

/** Como `ListaDeValores`, mas em vez de texto livre escolhe-se de entre os valores já escritos noutro campo (ex.: "Ações do clube"). */
function ListaDeOpcoesDeCampo({ valoresSelecionados, opcoesDisponiveis, onAlterar }: ListaDeOpcoesDeCampoProps) {
  const porEscolher = opcoesDisponiveis.filter((o) => !valoresSelecionados.includes(o))

  function remover(valor: string) {
    onAlterar(valoresSelecionados.filter((v) => v !== valor))
  }

  return (
    <div className="flex flex-col gap-2">
      {valoresSelecionados.map((valor) => (
        <div key={valor} className="flex items-center gap-2">
          <span className="flex-1 text-sm">{valor}</span>
          <Button type="button" variant="ghost" size="icon" aria-label="Remover" onClick={() => remover(valor)}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
      {porEscolher.length > 0 ? (
        <Select value="" onValueChange={(v) => onAlterar([...valoresSelecionados, v])}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Adicionar…" />
          </SelectTrigger>
          <SelectContent>
            {porEscolher.map((opcao) => (
              <SelectItem key={opcao} value={opcao}>
                {opcao}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <p className="text-muted-foreground text-xs">
          {opcoesDisponiveis.length === 0 ? 'Ainda sem ações registadas em "Ações do clube".' : 'Todas as ações já foram associadas.'}
        </p>
      )}
    </div>
  )
}

export function InputValorCampo({
  campo,
  valor,
  onAlterar,
  opcoesDeCampo,
  nomeEquipaVisitada = 'Visitada',
  nomeEquipaVisitante = 'Visitante',
}: InputValorCampoProps) {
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
      if (campo.opcoesDeCampo) {
        return (
          <ListaDeOpcoesDeCampo
            valoresSelecionados={(valor as string[]) ?? []}
            opcoesDisponiveis={opcoesDeCampo ?? []}
            onAlterar={onAlterar}
          />
        )
      }
      return <ListaDeValores valores={(valor as string[]) ?? []} tipo="texto" onAlterar={onAlterar} />

    case 'assistencia': {
      const atual = (valor as ValorAssistencia | undefined) ?? { total: null, visitantes: null }
      function numeroOuNull(texto: string): number | null {
        return texto === '' ? null : Number(texto)
      }
      return (
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <span className="text-muted-foreground text-xs">Total de adeptos</span>
            <Input
              type="number"
              value={atual.total === null ? '' : atual.total}
              onChange={(e) => onAlterar({ ...atual, total: numeroOuNull(e.target.value) })}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-muted-foreground text-xs">Adeptos visitantes</span>
            <Input
              type="number"
              value={atual.visitantes === null ? '' : atual.visitantes}
              onChange={(e) => onAlterar({ ...atual, visitantes: numeroOuNull(e.target.value) })}
            />
          </div>
        </div>
      )
    }

    case 'mvp': {
      const vazio: ValorMvp = {
        numeroJogador: null,
        nomeJogador: null,
        equipaJogador: null,
        minutoSms: null,
        entregueA: null,
        cerimoniaConforme: null,
      }
      const atual = (valor as ValorMvp | undefined) ?? vazio
      function alterar(alteracao: Partial<ValorMvp>) {
        onAlterar({ ...atual, ...alteracao })
      }
      return (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <Label className="text-muted-foreground text-xs">Número do jogador</Label>
              <Input
                type="number"
                value={atual.numeroJogador ?? ''}
                onChange={(e) => alterar({ numeroJogador: e.target.value === '' ? null : e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-muted-foreground text-xs">Nome do jogador</Label>
              <Input value={atual.nomeJogador ?? ''} onChange={(e) => alterar({ nomeJogador: e.target.value || null })} />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <Label className="text-muted-foreground text-xs">Equipa do jogador</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={atual.equipaJogador === 'visitada' ? 'default' : 'outline'}
                onClick={() => alterar({ equipaJogador: 'visitada' })}
              >
                {nomeEquipaVisitada}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={atual.equipaJogador === 'visitante' ? 'default' : 'outline'}
                onClick={() => alterar({ equipaJogador: 'visitante' })}
              >
                {nomeEquipaVisitante}
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <Label className="text-muted-foreground text-xs">Minuto de receção do SMS</Label>
            <Input value={atual.minutoSms ?? ''} onChange={(e) => alterar({ minutoSms: e.target.value || null })} />
          </div>
          <div className="flex flex-col gap-1">
            <Label className="text-muted-foreground text-xs">A quem foi entregue o troféu</Label>
            <Input value={atual.entregueA ?? ''} onChange={(e) => alterar({ entregueA: e.target.value || null })} />
          </div>
          <div className="flex flex-col gap-1">
            <Label className="text-muted-foreground text-xs">Cerimónia decorreu conforme o estabelecido</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={atual.cerimoniaConforme === true ? 'default' : 'outline'}
                onClick={() => alterar({ cerimoniaConforme: true })}
              >
                Sim
              </Button>
              <Button
                type="button"
                size="sm"
                variant={atual.cerimoniaConforme === false ? 'default' : 'outline'}
                onClick={() => alterar({ cerimoniaConforme: false })}
              >
                Não
              </Button>
            </div>
          </div>
        </div>
      )
    }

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
