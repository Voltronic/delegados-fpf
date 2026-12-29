import {
  ROTULOS_MOMENTO_ACAO,
  valorTemConteudo,
  type Campo,
  type EntradaAcaoComMomento,
  type EstadoSimNaoMalUsado,
  type MomentoAcao,
  type ValorAssistencia,
  type ValorCampo,
  type ValorCorreuComTexto,
  type ValorEntregueComTexto,
  type ValorEnviadoComTexto,
  type ValorMediaLocal,
  type ValorMvp,
  type ValorObtidoComJogadorTreinador,
  type ValorOcorreuComTexto,
  type ValorPoliciamento,
  type ValorSimNaoComJogadores,
  type ValorSimNaoComNumero,
  type ValorSimNaoComNumerosPorParte,
  type ValorSimNaoComTexto,
  type ValorSimNaoComTextoSeNao,
  type ValorSimNaoMalUsado,
  type ValorSimReuniaoComNumero,
} from '@/domain/campo'
import { formatarAssuntoEmail } from '@/domain/formatacao'
import { AnexosCampo } from './AnexosCampo'
import { BotaoEnviarEmail } from './BotaoEnviarEmail'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useConfirmarEliminar } from './useConfirmarEliminar'
import { Plus, Trash2 } from 'lucide-react'

interface InputValorCampoProps {
  campo: Campo
  valor: ValorCampo['valor'] | undefined
  onAlterar: (valor: ValorCampo['valor']) => void
  /** Necessário só em `tipo: 'entregue-com-texto'` com `campo.maxAnexos` definido (`AnexosCampo`, novos anexos ficam ligados a este jogo). */
  jogoId: string
  /** Só usado em `tipo: 'entregue-com-texto'` com `campo.emailDestino` — compõe o assunto do email junto com `campo.assuntoEmail`. */
  nomeCompeticao?: string
  /** Só usado em `tipo: 'mvp'`, para identificar a equipa do jogador pelo nome do clube. */
  nomeEquipaVisitada?: string
  nomeEquipaVisitante?: string
}

/**
 * Aviso genérico para quando escolher uma opção (Sim/Anomalia/Entregue/...) revela um campo extra
 * obrigatório e esse campo ainda não está preenchido — mesma frase já usada em `CampoPendente.tsx`
 * ao tentar gravar, aqui mostrado em tempo real, em qualquer sítio onde este componente apareça
 * (painel de Pendentes e ecrãs de Reunião), não só ao gravar.
 */
function AvisoCampoIncompleto() {
  return <p className="text-destructive text-sm">Falta preencher informação obrigatória deste campo.</p>
}

interface ListaDeValoresProps {
  valores: string[]
  tipo: 'texto' | 'numero'
  onAlterar: (valores: string[]) => void
}

export function ListaDeValores({ valores, tipo, onAlterar }: ListaDeValoresProps) {
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<number>(
    (index) => onAlterar(valores.filter((_, i) => i !== index)),
    { titulo: 'Remover linha?' },
  )

  function alterarLinha(index: number, novoValor: string) {
    onAlterar(valores.map((v, i) => (i === index ? novoValor : v)))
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
          <Button type="button" variant="ghost" size="icon" aria-label="Remover linha" onClick={() => pedirConfirmacao(index)}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="gap-1 self-start" onClick={() => onAlterar([...valores, ''])}>
        <Plus className="size-4" />
        Adicionar
      </Button>
      {dialogo}
    </div>
  )
}

const MOMENTOS_ACAO: MomentoAcao[] = ['antes', 'intervalo', 'decorrer', 'apos']

interface ListaDeAcoesComMomentoProps {
  entradas: EntradaAcaoComMomento[]
  onAlterar: (entradas: EntradaAcaoComMomento[]) => void
}

/** Como `ListaDeValores`, mas cada entrada leva também o momento em que aconteceu (ex.: "Ações do clube"/"Ações da FPF") — quatro botões por linha, `momento` fica por escolher até o delegado tocar num deles. */
function ListaDeAcoesComMomento({ entradas, onAlterar }: ListaDeAcoesComMomentoProps) {
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<number>(
    (index) => onAlterar(entradas.filter((_, i) => i !== index)),
    { titulo: 'Remover linha?' },
  )

  function alterarLinha(index: number, alteracao: Partial<EntradaAcaoComMomento>) {
    onAlterar(entradas.map((e, i) => (i === index ? { ...e, ...alteracao } : e)))
  }

  return (
    <div className="flex flex-col gap-3">
      {entradas.map((entrada, index) => (
        <div key={index} className="flex flex-col gap-2 rounded-md border p-2">
          <div className="flex items-center gap-2">
            <Input
              value={entrada.texto}
              onChange={(e) => alterarLinha(index, { texto: e.target.value })}
              placeholder="Descreve a ação…"
              className="flex-1"
            />
            <Button type="button" variant="ghost" size="icon" aria-label="Remover linha" onClick={() => pedirConfirmacao(index)}>
              <Trash2 className="size-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-1">
            {MOMENTOS_ACAO.map((momento) => (
              <Button
                key={momento}
                type="button"
                size="sm"
                variant={entrada.momento === momento ? 'default' : 'outline'}
                onClick={() => alterarLinha(index, { momento })}
              >
                {ROTULOS_MOMENTO_ACAO[momento]}
              </Button>
            ))}
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-1 self-start"
        onClick={() => onAlterar([...entradas, { texto: '', momento: null }])}
      >
        <Plus className="size-4" />
        Adicionar
      </Button>
      {dialogo}
    </div>
  )
}


export function InputValorCampo({
  campo,
  valor,
  onAlterar,
  jogoId,
  nomeCompeticao,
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
    case 'presenca':
    case 'limpo-sujo':
    case 'combinado-nao-combinado': {
      const rotulos =
        campo.tipo === 'presenca'
          ? (['Presente', 'Ausente'] as const)
          : campo.tipo === 'limpo-sujo'
            ? (['Limpo', 'Sujo'] as const)
            : campo.tipo === 'combinado-nao-combinado'
              ? (['Combinado', 'Não combinado'] as const)
              : (['Sim', 'Não'] as const)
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

    case 'sim-nao-mal-usado': {
      const vazio: { estado: EstadoSimNaoMalUsado | null; descricao: string | null } = { estado: null, descricao: null }
      const atual = (valor as ValorSimNaoMalUsado | undefined) ?? vazio
      function alterarEstado(estado: EstadoSimNaoMalUsado) {
        onAlterar({ estado, descricao: estado === 'mal-usado' ? atual.descricao : null })
      }
      return (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={atual.estado === 'sim' ? 'default' : 'outline'} onClick={() => alterarEstado('sim')}>
              Sim
            </Button>
            <Button type="button" size="sm" variant={atual.estado === 'nao' ? 'default' : 'outline'} onClick={() => alterarEstado('nao')}>
              Não
            </Button>
            <Button
              type="button"
              size="sm"
              variant={atual.estado === 'mal-usado' ? 'default' : 'outline'}
              onClick={() => alterarEstado('mal-usado')}
            >
              Mal usado
            </Button>
          </div>
          {atual.estado === 'mal-usado' && (
            <div className="flex flex-col gap-1">
              <Textarea
                placeholder="Descreve a situação…"
                value={atual.descricao ?? ''}
                onChange={(e) => onAlterar({ estado: 'mal-usado', descricao: e.target.value })}
                className="text-sm"
              />
              {!valorTemConteudo(campo, { valor: atual as ValorCampo['valor'], estado: 'preenchido' }) && <AvisoCampoIncompleto />}
            </div>
          )}
        </div>
      )
    }

    case 'sim-nao-com-texto': {
      const vazio: { estado: 'sim' | 'nao' | null; texto: string | null } = { estado: null, texto: null }
      const atual = (valor as ValorSimNaoComTexto | undefined) ?? vazio
      function alterarEstado(estado: 'sim' | 'nao') {
        onAlterar({ estado, texto: estado === 'sim' ? atual.texto : null })
      }
      return (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={atual.estado === 'sim' ? 'default' : 'outline'} onClick={() => alterarEstado('sim')}>
              Sim
            </Button>
            <Button type="button" size="sm" variant={atual.estado === 'nao' ? 'default' : 'outline'} onClick={() => alterarEstado('nao')}>
              Não
            </Button>
          </div>
          {atual.estado === 'sim' && (
            <div className="flex flex-col gap-1">
              <Input
                placeholder={campo.descricao || 'Detalhe…'}
                value={atual.texto ?? ''}
                onChange={(e) => onAlterar({ estado: 'sim', texto: e.target.value })}
              />
              {!valorTemConteudo(campo, { valor: atual as ValorCampo['valor'], estado: 'preenchido' }) && <AvisoCampoIncompleto />}
            </div>
          )}
        </div>
      )
    }

    case 'sim-nao-com-numero': {
      const vazio: { estado: 'sim' | 'nao' | null; numero: number | null } = { estado: null, numero: null }
      const atual = (valor as ValorSimNaoComNumero | undefined) ?? vazio
      function alterarEstado(estado: 'sim' | 'nao') {
        onAlterar({ estado, numero: estado === 'sim' ? atual.numero : null })
      }
      return (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={atual.estado === 'sim' ? 'default' : 'outline'} onClick={() => alterarEstado('sim')}>
              Sim
            </Button>
            <Button type="button" size="sm" variant={atual.estado === 'nao' ? 'default' : 'outline'} onClick={() => alterarEstado('nao')}>
              Não
            </Button>
          </div>
          {atual.estado === 'sim' && (
            <div className="flex flex-col gap-1">
              <Input
                type="number"
                placeholder={campo.descricao || 'Detalhe…'}
                value={atual.numero === null ? '' : atual.numero}
                onChange={(e) => onAlterar({ estado: 'sim', numero: e.target.value === '' ? null : Number(e.target.value) })}
              />
              {!valorTemConteudo(campo, { valor: atual as ValorCampo['valor'], estado: 'preenchido' }) && <AvisoCampoIncompleto />}
            </div>
          )}
        </div>
      )
    }

    case 'sim-reuniao-com-numero': {
      const vazio: { estado: 'sim' | 'reuniao' | null; numero: number | null } = { estado: null, numero: null }
      const atual = (valor as ValorSimReuniaoComNumero | undefined) ?? vazio
      function alterarEstado(estado: 'sim' | 'reuniao') {
        onAlterar({ estado, numero: estado === 'sim' ? atual.numero : null })
      }
      return (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={atual.estado === 'sim' ? 'default' : 'outline'} onClick={() => alterarEstado('sim')}>
              Sim
            </Button>
            <Button type="button" size="sm" variant={atual.estado === 'reuniao' ? 'default' : 'outline'} onClick={() => alterarEstado('reuniao')}>
              Reunião
            </Button>
          </div>
          {atual.estado === 'sim' && (
            <div className="flex flex-col gap-1">
              <Input
                type="number"
                placeholder={campo.descricao || 'Detalhe…'}
                value={atual.numero === null ? '' : atual.numero}
                onChange={(e) => onAlterar({ estado: 'sim', numero: e.target.value === '' ? null : Number(e.target.value) })}
              />
              {!valorTemConteudo(campo, { valor: atual as ValorCampo['valor'], estado: 'preenchido' }) && <AvisoCampoIncompleto />}
            </div>
          )}
        </div>
      )
    }

    case 'sim-nao-com-numeros-por-parte': {
      const vazio: { estado: 'sim' | 'nao' | null; numero1: number | null; numero2: number | null } = {
        estado: null,
        numero1: null,
        numero2: null,
      }
      const atual = (valor as ValorSimNaoComNumerosPorParte | undefined) ?? vazio
      // Ao passar a "Sim" pela primeira vez (números ainda por preencher), entra já com os valores
      // por omissão (30/75, pedido do utilizador) — só quando o delegado ainda não tinha escrito
      // nada, nunca substitui um número já lá posto.
      function alterarEstado(estado: 'sim' | 'nao') {
        onAlterar(
          estado === 'sim'
            ? { estado, numero1: atual.numero1 ?? 30, numero2: atual.numero2 ?? 75 }
            : { estado, numero1: null, numero2: null },
        )
      }
      return (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={atual.estado === 'sim' ? 'default' : 'outline'} onClick={() => alterarEstado('sim')}>
              Sim
            </Button>
            <Button type="button" size="sm" variant={atual.estado === 'nao' ? 'default' : 'outline'} onClick={() => alterarEstado('nao')}>
              Não
            </Button>
          </div>
          {atual.estado === 'sim' && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-xs">Minutos da 1.ª parte</span>
                <Input
                  type="number"
                  value={atual.numero1 === null ? '' : atual.numero1}
                  onChange={(e) => onAlterar({ estado: 'sim', numero1: e.target.value === '' ? null : Number(e.target.value), numero2: atual.numero2 })}
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-xs">Minutos da 2.ª parte</span>
                <Input
                  type="number"
                  value={atual.numero2 === null ? '' : atual.numero2}
                  onChange={(e) => onAlterar({ estado: 'sim', numero1: atual.numero1, numero2: e.target.value === '' ? null : Number(e.target.value) })}
                />
              </div>
              {!valorTemConteudo(campo, { valor: atual as ValorCampo['valor'], estado: 'preenchido' }) && <AvisoCampoIncompleto />}
            </div>
          )}
        </div>
      )
    }

    case 'policiamento': {
      const vazio: { estado: 'sim' | 'nao' | null; forcaPolicial: string | null; numEfetivos: number | null } = {
        estado: null,
        forcaPolicial: null,
        numEfetivos: null,
      }
      const atual = (valor as ValorPoliciamento | undefined) ?? vazio
      function alterarEstado(estado: 'sim' | 'nao') {
        onAlterar(estado === 'sim' ? { estado, forcaPolicial: atual.forcaPolicial, numEfetivos: atual.numEfetivos } : { estado, forcaPolicial: null, numEfetivos: null })
      }
      return (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={atual.estado === 'sim' ? 'default' : 'outline'} onClick={() => alterarEstado('sim')}>
              Sim
            </Button>
            <Button type="button" size="sm" variant={atual.estado === 'nao' ? 'default' : 'outline'} onClick={() => alterarEstado('nao')}>
              Não
            </Button>
          </div>
          {atual.estado === 'sim' && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-xs">PSP / GNR</span>
                <Select
                  value={atual.forcaPolicial ?? ''}
                  onValueChange={(v) => onAlterar({ estado: 'sim', forcaPolicial: v, numEfetivos: atual.numEfetivos })}
                >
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
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-xs">N.º de efetivos</span>
                <Input
                  type="number"
                  value={atual.numEfetivos === null ? '' : atual.numEfetivos}
                  onChange={(e) =>
                    onAlterar({
                      estado: 'sim',
                      forcaPolicial: atual.forcaPolicial,
                      numEfetivos: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                />
              </div>
              {!valorTemConteudo(campo, { valor: atual as ValorCampo['valor'], estado: 'preenchido' }) && <AvisoCampoIncompleto />}
            </div>
          )}
        </div>
      )
    }

    case 'media-local': {
      const vazio: { estado: 'sim' | 'nao' | null; media: string | null; local: string | null } = {
        estado: null,
        media: null,
        local: null,
      }
      const atual = (valor as ValorMediaLocal | undefined) ?? vazio
      function alterarEstado(estado: 'sim' | 'nao') {
        onAlterar(estado === 'sim' ? { estado, media: atual.media, local: atual.local } : { estado, media: null, local: null })
      }
      return (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={atual.estado === 'sim' ? 'default' : 'outline'} onClick={() => alterarEstado('sim')}>
              Sim
            </Button>
            <Button type="button" size="sm" variant={atual.estado === 'nao' ? 'default' : 'outline'} onClick={() => alterarEstado('nao')}>
              Não
            </Button>
          </div>
          {atual.estado === 'sim' && (
            <div className="flex flex-col gap-2">
              <Input
                placeholder="Media (Flash Interview? Super Flash? Pré-Jogo?…)"
                value={atual.media ?? ''}
                onChange={(e) => onAlterar({ estado: 'sim', media: e.target.value, local: atual.local })}
              />
              <Input
                placeholder="Local"
                value={atual.local ?? ''}
                onChange={(e) => onAlterar({ estado: 'sim', media: atual.media, local: e.target.value })}
              />
              {!valorTemConteudo(campo, { valor: atual as ValorCampo['valor'], estado: 'preenchido' }) && <AvisoCampoIncompleto />}
            </div>
          )}
        </div>
      )
    }

    case 'sim-nao-com-jogadores': {
      const vazio: {
        estado: 'sim' | 'nao' | null
        jogadorVisitada1: string | null
        jogadorVisitada2: string | null
        jogadorVisitante1: string | null
        jogadorVisitante2: string | null
      } = {
        estado: null,
        jogadorVisitada1: null,
        jogadorVisitada2: null,
        jogadorVisitante1: null,
        jogadorVisitante2: null,
      }
      const atual = (valor as ValorSimNaoComJogadores | undefined) ?? vazio
      function alterarEstado(estado: 'sim' | 'nao') {
        onAlterar(
          estado === 'sim'
            ? {
                estado,
                jogadorVisitada1: atual.jogadorVisitada1,
                jogadorVisitada2: atual.jogadorVisitada2,
                jogadorVisitante1: atual.jogadorVisitante1,
                jogadorVisitante2: atual.jogadorVisitante2,
              }
            : { estado, jogadorVisitada1: null, jogadorVisitada2: null, jogadorVisitante1: null, jogadorVisitante2: null },
        )
      }
      return (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={atual.estado === 'sim' ? 'default' : 'outline'} onClick={() => alterarEstado('sim')}>
              Sim
            </Button>
            <Button type="button" size="sm" variant={atual.estado === 'nao' ? 'default' : 'outline'} onClick={() => alterarEstado('nao')}>
              Não
            </Button>
          </div>
          {atual.estado === 'sim' && (
            <>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-xs">{nomeEquipaVisitada} — jogador 1</span>
                <Input
                  value={atual.jogadorVisitada1 ?? ''}
                  onChange={(e) =>
                    onAlterar({
                      estado: 'sim',
                      jogadorVisitada1: e.target.value,
                      jogadorVisitada2: atual.jogadorVisitada2,
                      jogadorVisitante1: atual.jogadorVisitante1,
                      jogadorVisitante2: atual.jogadorVisitante2,
                    })
                  }
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-xs">{nomeEquipaVisitada} — jogador 2</span>
                <Input
                  value={atual.jogadorVisitada2 ?? ''}
                  onChange={(e) =>
                    onAlterar({
                      estado: 'sim',
                      jogadorVisitada1: atual.jogadorVisitada1,
                      jogadorVisitada2: e.target.value,
                      jogadorVisitante1: atual.jogadorVisitante1,
                      jogadorVisitante2: atual.jogadorVisitante2,
                    })
                  }
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-xs">{nomeEquipaVisitante} — jogador 1</span>
                <Input
                  value={atual.jogadorVisitante1 ?? ''}
                  onChange={(e) =>
                    onAlterar({
                      estado: 'sim',
                      jogadorVisitada1: atual.jogadorVisitada1,
                      jogadorVisitada2: atual.jogadorVisitada2,
                      jogadorVisitante1: e.target.value,
                      jogadorVisitante2: atual.jogadorVisitante2,
                    })
                  }
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-xs">{nomeEquipaVisitante} — jogador 2</span>
                <Input
                  value={atual.jogadorVisitante2 ?? ''}
                  onChange={(e) =>
                    onAlterar({
                      estado: 'sim',
                      jogadorVisitada1: atual.jogadorVisitada1,
                      jogadorVisitada2: atual.jogadorVisitada2,
                      jogadorVisitante1: atual.jogadorVisitante1,
                      jogadorVisitante2: e.target.value,
                    })
                  }
                />
              </div>
            </div>
            {!valorTemConteudo(campo, { valor: atual as ValorCampo['valor'], estado: 'preenchido' }) && <AvisoCampoIncompleto />}
            </>
          )}
        </div>
      )
    }

    case 'obtido-com-jogador-treinador': {
      const vazio: {
        estado: 'obtido' | 'nao-obtido' | null
        jogadorVisitada: string | null
        treinadorVisitada: string | null
        jogadorVisitante: string | null
        treinadorVisitante: string | null
      } = {
        estado: null,
        jogadorVisitada: null,
        treinadorVisitada: null,
        jogadorVisitante: null,
        treinadorVisitante: null,
      }
      const atual = (valor as ValorObtidoComJogadorTreinador | undefined) ?? vazio
      function alterarEstado(estado: 'obtido' | 'nao-obtido') {
        onAlterar(
          estado === 'obtido'
            ? {
                estado,
                jogadorVisitada: atual.jogadorVisitada,
                treinadorVisitada: atual.treinadorVisitada,
                jogadorVisitante: atual.jogadorVisitante,
                treinadorVisitante: atual.treinadorVisitante,
              }
            : { estado, jogadorVisitada: null, treinadorVisitada: null, jogadorVisitante: null, treinadorVisitante: null },
        )
      }
      return (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={atual.estado === 'obtido' ? 'default' : 'outline'} onClick={() => alterarEstado('obtido')}>
              Obtido
            </Button>
            <Button
              type="button"
              size="sm"
              variant={atual.estado === 'nao-obtido' ? 'default' : 'outline'}
              onClick={() => alterarEstado('nao-obtido')}
            >
              Não obtido
            </Button>
          </div>
          {atual.estado === 'obtido' && (
            <>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-xs">{nomeEquipaVisitada} — Jogador</span>
                <Input
                  value={atual.jogadorVisitada ?? ''}
                  onChange={(e) =>
                    onAlterar({
                      estado: 'obtido',
                      jogadorVisitada: e.target.value,
                      treinadorVisitada: atual.treinadorVisitada,
                      jogadorVisitante: atual.jogadorVisitante,
                      treinadorVisitante: atual.treinadorVisitante,
                    })
                  }
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-xs">{nomeEquipaVisitada} — Treinador</span>
                <Input
                  value={atual.treinadorVisitada ?? ''}
                  onChange={(e) =>
                    onAlterar({
                      estado: 'obtido',
                      jogadorVisitada: atual.jogadorVisitada,
                      treinadorVisitada: e.target.value,
                      jogadorVisitante: atual.jogadorVisitante,
                      treinadorVisitante: atual.treinadorVisitante,
                    })
                  }
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-xs">{nomeEquipaVisitante} — Jogador</span>
                <Input
                  value={atual.jogadorVisitante ?? ''}
                  onChange={(e) =>
                    onAlterar({
                      estado: 'obtido',
                      jogadorVisitada: atual.jogadorVisitada,
                      treinadorVisitada: atual.treinadorVisitada,
                      jogadorVisitante: e.target.value,
                      treinadorVisitante: atual.treinadorVisitante,
                    })
                  }
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-xs">{nomeEquipaVisitante} — Treinador</span>
                <Input
                  value={atual.treinadorVisitante ?? ''}
                  onChange={(e) =>
                    onAlterar({
                      estado: 'obtido',
                      jogadorVisitada: atual.jogadorVisitada,
                      treinadorVisitada: atual.treinadorVisitada,
                      jogadorVisitante: atual.jogadorVisitante,
                      treinadorVisitante: e.target.value,
                    })
                  }
                />
              </div>
            </div>
            {!valorTemConteudo(campo, { valor: atual as ValorCampo['valor'], estado: 'preenchido' }) && <AvisoCampoIncompleto />}
            </>
          )}
        </div>
      )
    }

    case 'entregue-com-texto': {
      const vazio: { estado: 'entregue' | 'nao-entregue' | null; motivo: string | null; anexos: string[] | undefined } = {
        estado: null,
        motivo: null,
        anexos: undefined,
      }
      const atual = (valor as ValorEntregueComTexto | undefined) ?? vazio
      function alterarEstado(estado: 'entregue' | 'nao-entregue') {
        onAlterar({ estado, motivo: estado === 'nao-entregue' ? atual.motivo : null, anexos: atual.anexos })
      }
      return (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={atual.estado === 'entregue' ? 'default' : 'outline'} onClick={() => alterarEstado('entregue')}>
              Entregue
            </Button>
            <Button
              type="button"
              size="sm"
              variant={atual.estado === 'nao-entregue' ? 'default' : 'outline'}
              onClick={() => alterarEstado('nao-entregue')}
            >
              Não entregue
            </Button>
          </div>
          {atual.estado === 'nao-entregue' && (
            <div className="flex flex-col gap-1">
              <Input
                placeholder="Motivo…"
                value={atual.motivo ?? ''}
                onChange={(e) => onAlterar({ estado: 'nao-entregue', motivo: e.target.value, anexos: atual.anexos })}
              />
              {!valorTemConteudo(campo, { valor: atual as ValorCampo['valor'], estado: 'preenchido' }) && <AvisoCampoIncompleto />}
            </div>
          )}
          {atual.estado === 'entregue' && !!campo.maxAnexos && (
            <AnexosCampo
              jogoId={jogoId}
              campoId={campo.id}
              etiquetaBase={campo.etiqueta}
              anexoIds={atual.anexos ?? []}
              max={campo.maxAnexos}
              onAlterar={(anexos) => onAlterar({ estado: 'entregue', motivo: null, anexos })}
            />
          )}
          {atual.estado === 'entregue' && campo.emailDestino && (
            <BotaoEnviarEmail
              destinatario={campo.emailDestino}
              assunto={
                campo.assuntoEmail && nomeCompeticao
                  ? formatarAssuntoEmail(nomeCompeticao, campo.assuntoEmail, nomeEquipaVisitada, nomeEquipaVisitante)
                  : (campo.assuntoEmail ?? campo.etiqueta)
              }
              anexoIds={atual.anexos ?? []}
            />
          )}
        </div>
      )
    }

    case 'sim-nao-com-texto-se-nao': {
      const vazio: { estado: 'sim' | 'nao' | null; motivo: string | null } = { estado: null, motivo: null }
      const atual = (valor as ValorSimNaoComTextoSeNao | undefined) ?? vazio
      function alterarEstado(estado: 'sim' | 'nao') {
        onAlterar({ estado, motivo: estado === 'nao' ? atual.motivo : null })
      }
      return (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={atual.estado === 'sim' ? 'default' : 'outline'} onClick={() => alterarEstado('sim')}>
              Sim
            </Button>
            <Button type="button" size="sm" variant={atual.estado === 'nao' ? 'default' : 'outline'} onClick={() => alterarEstado('nao')}>
              Não
            </Button>
          </div>
          {atual.estado === 'nao' && (
            <div className="flex flex-col gap-1">
              <Input
                placeholder="Motivo…"
                value={atual.motivo ?? ''}
                onChange={(e) => onAlterar({ estado: 'nao', motivo: e.target.value })}
              />
              {!valorTemConteudo(campo, { valor: atual as ValorCampo['valor'], estado: 'preenchido' }) && <AvisoCampoIncompleto />}
            </div>
          )}
        </div>
      )
    }

    case 'enviado-com-texto': {
      const vazio: { estado: 'enviado' | 'nao-enviado' | null; motivo: string | null } = { estado: null, motivo: null }
      const atual = (valor as ValorEnviadoComTexto | undefined) ?? vazio
      function alterarEstado(estado: 'enviado' | 'nao-enviado') {
        onAlterar({ estado, motivo: estado === 'nao-enviado' ? atual.motivo : null })
      }
      return (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={atual.estado === 'enviado' ? 'default' : 'outline'} onClick={() => alterarEstado('enviado')}>
              Enviado
            </Button>
            <Button
              type="button"
              size="sm"
              variant={atual.estado === 'nao-enviado' ? 'default' : 'outline'}
              onClick={() => alterarEstado('nao-enviado')}
            >
              Não enviado
            </Button>
          </div>
          {atual.estado === 'nao-enviado' && (
            <div className="flex flex-col gap-1">
              <Input
                placeholder="Motivo…"
                value={atual.motivo ?? ''}
                onChange={(e) => onAlterar({ estado: 'nao-enviado', motivo: e.target.value })}
              />
              {!valorTemConteudo(campo, { valor: atual as ValorCampo['valor'], estado: 'preenchido' }) && <AvisoCampoIncompleto />}
            </div>
          )}
        </div>
      )
    }

    case 'ocorreu-com-texto': {
      const vazio: { estado: 'ocorreu' | 'nao-ocorreu' | null; motivo: string | null } = { estado: null, motivo: null }
      const atual = (valor as ValorOcorreuComTexto | undefined) ?? vazio
      function alterarEstado(estado: 'ocorreu' | 'nao-ocorreu') {
        onAlterar({ estado, motivo: estado === 'nao-ocorreu' ? atual.motivo : null })
      }
      return (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={atual.estado === 'ocorreu' ? 'default' : 'outline'} onClick={() => alterarEstado('ocorreu')}>
              Ocorreu
            </Button>
            <Button
              type="button"
              size="sm"
              variant={atual.estado === 'nao-ocorreu' ? 'default' : 'outline'}
              onClick={() => alterarEstado('nao-ocorreu')}
            >
              Não ocorreu
            </Button>
          </div>
          {atual.estado === 'nao-ocorreu' && (
            <div className="flex flex-col gap-1">
              <Input
                placeholder="Motivo…"
                value={atual.motivo ?? ''}
                onChange={(e) => onAlterar({ estado: 'nao-ocorreu', motivo: e.target.value })}
              />
              {!valorTemConteudo(campo, { valor: atual as ValorCampo['valor'], estado: 'preenchido' }) && <AvisoCampoIncompleto />}
            </div>
          )}
        </div>
      )
    }

    case 'correu-com-texto': {
      const vazio: { estado: 'bem' | 'com-problemas' | null; motivo: string | null } = { estado: null, motivo: null }
      const atual = (valor as ValorCorreuComTexto | undefined) ?? vazio
      function alterarEstado(estado: 'bem' | 'com-problemas') {
        onAlterar({ estado, motivo: estado === 'com-problemas' ? atual.motivo : null })
      }
      return (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={atual.estado === 'bem' ? 'default' : 'outline'} onClick={() => alterarEstado('bem')}>
              Bem
            </Button>
            <Button
              type="button"
              size="sm"
              variant={atual.estado === 'com-problemas' ? 'default' : 'outline'}
              onClick={() => alterarEstado('com-problemas')}
            >
              Com problemas
            </Button>
          </div>
          {atual.estado === 'com-problemas' && (
            <div className="flex flex-col gap-1">
              <Input
                placeholder="Descreve o problema…"
                value={atual.motivo ?? ''}
                onChange={(e) => onAlterar({ estado: 'com-problemas', motivo: e.target.value })}
              />
              {!valorTemConteudo(campo, { valor: atual as ValorCampo['valor'], estado: 'preenchido' }) && <AvisoCampoIncompleto />}
            </div>
          )}
        </div>
      )
    }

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

    case 'lista-repetivel-com-momento':
      return <ListaDeAcoesComMomento entradas={(valor as EntradaAcaoComMomento[]) ?? []} onAlterar={onAlterar} />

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
        smsRecebido: null,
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

      const camposDeclaracao = (
        <>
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
        </>
      )

      // "Receber SMS do MVP" (durante o jogo): gate Recebido/Não recebido, sem cerimónia — ainda
      // não se sabe como correu. "MVP atribuído" (pós-jogo, sem gate — como sempre foi): tudo à
      // vista, incluindo cerimónia; os 4 campos já costumam vir preenchidos do gate acima, mesmo
      // registo (`campoId` partilhado, não há cópia nenhuma a fazer).
      if (campo.momento === 'jogo') {
        return (
          <div className="flex flex-col gap-3">
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={atual.smsRecebido === true ? 'default' : 'outline'}
                onClick={() => alterar({ smsRecebido: true })}
              >
                Recebido
              </Button>
              <Button
                type="button"
                size="sm"
                variant={atual.smsRecebido === false ? 'default' : 'outline'}
                onClick={() =>
                  onAlterar({
                    ...atual,
                    smsRecebido: false,
                    numeroJogador: null,
                    nomeJogador: null,
                    equipaJogador: null,
                    minutoSms: null,
                    entregueA: null,
                  })
                }
              >
                Não recebido
              </Button>
            </div>
            {atual.smsRecebido === true && (
              <div className="flex flex-col gap-2">
                {camposDeclaracao}
                {!valorTemConteudo(campo, { valor: atual as ValorCampo['valor'], estado: 'preenchido' }) && <AvisoCampoIncompleto />}
              </div>
            )}
          </div>
        )
      }

      return (
        <div className="flex flex-col gap-3">
          {camposDeclaracao}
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
