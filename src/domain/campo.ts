import type { ReferenciaCondicao } from './condicao'
import type { CampoObrigatorioCompeticao } from './competicao'
import type { Guiao } from './guiao'
import { formatarDataHora } from './formatacao'

export type TipoCampo =
  | 'texto'
  | 'numero'
  | 'sim-nao'
  | 'sim-nao-naoutilizado'
  | 'selecao'
  | 'presenca'
  | 'escala-qualitativa'
  | 'lista-repetivel'
  | 'lista-numerica-com-soma'

export type AmbitoCampo = 'jogo' | 'por-equipa'
export type MomentoCampo = 'pre' | 'jogo' | 'pos'

export interface Campo {
  id: string
  etiqueta: string
  tipo: TipoCampo
  obrigatorio?: boolean
  ambito?: AmbitoCampo
  momento?: MomentoCampo
  opcoes?: string[]
  confirmacaoPos?: boolean
  condicao?: ReferenciaCondicao
  herdaDeVerificacao?: string
  permiteDefinirNaReuniao?: boolean
  descricao?: string
  capturaNome?: boolean
  /** Quando definido, o valor inicial vem de um campo do `Jogo` (preenchido ao criar o jogo, não em runtime). */
  preenchimentoAutomatico?: 'numero' | 'dataHora' | 'estadio' | 'competicao' | 'jornada' | 'equipaVisitada' | 'equipaVisitante'
}

/**
 * Junta o campo base da biblioteca com os overrides da competição (override
 * vence quando definido). `null` quando o `campoRef` não existe na
 * biblioteca — falha graciosa, um erro de seed não deve rebentar os pendentes.
 */
export function resolverCampoObrigatorio(ref: CampoObrigatorioCompeticao, biblioteca: readonly Campo[]): Campo | null {
  const base = biblioteca.find((c) => c.id === ref.campoRef)
  if (!base) return null
  return {
    ...base,
    momento: ref.momento,
    obrigatorio: ref.obrigatorio ?? base.obrigatorio,
    ambito: ref.ambito ?? base.ambito,
    tipo: (ref.tipo as TipoCampo | undefined) ?? base.tipo,
    descricao: ref.descricao ?? base.descricao,
    herdaDeVerificacao: ref.herdaDeVerificacao ?? base.herdaDeVerificacao,
    confirmacaoPos: ref.confirmacaoPos ?? base.confirmacaoPos,
    condicao: ref.condicao ?? base.condicao,
  }
}

export type EstadoValorCampo = 'preenchido' | 'pendente' | 'a-definir-na-reuniao' | 'nao-aplicavel'

export interface ValorCampo {
  id: string
  jogoId: string
  campoId: string
  equipa?: 'visitada' | 'visitante'
  valor: string | number | boolean | string[] | null
  nome?: string
  estado: EstadoValorCampo
}

/** Nome(s) já capturado(s) para um campo de presença — um por equipa se `ambito: 'por-equipa'`, senão só um. */
export function nomesCapturados(campo: Campo, valoresCampos: readonly ValorCampo[]): { equipa?: 'visitada' | 'visitante'; nome: string }[] {
  if (campo.ambito === 'por-equipa') {
    return (['visitada', 'visitante'] as const).flatMap((equipa) => {
      const nome = valoresCampos.find((v) => v.campoId === campo.id && v.equipa === equipa)?.nome
      return nome ? [{ equipa, nome }] : []
    })
  }
  const nome = valoresCampos.find((v) => v.campoId === campo.id && v.equipa === undefined)?.nome
  return nome ? [{ nome }] : []
}

export interface DadosBaseJogo {
  numero: string
  dataHora: string
  estadio: string
  competicao: string
  jornada: string
  equipaVisitada: string
  equipaVisitante: string
}

const ORIGEM_PREENCHIMENTO: Record<NonNullable<Campo['preenchimentoAutomatico']>, keyof DadosBaseJogo> = {
  numero: 'numero',
  dataHora: 'dataHora',
  estadio: 'estadio',
  competicao: 'competicao',
  jornada: 'jornada',
  equipaVisitada: 'equipaVisitada',
  equipaVisitante: 'equipaVisitante',
}

/** Campos com `preenchimentoAutomatico` já vêm preenchidos com dados do próprio jogo, sem repetir a pergunta na reunião. */
export function valoresIniciaisDoJogo(guiao: Guiao, dados: DadosBaseJogo): { campoId: string; valor: string }[] {
  const valores: { campoId: string; valor: string }[] = []
  for (const slide of guiao.slides) {
    for (const campo of slide.campos) {
      if (!campo.preenchimentoAutomatico) continue
      const origem = ORIGEM_PREENCHIMENTO[campo.preenchimentoAutomatico]
      const valor = origem === 'dataHora' ? formatarDataHora(dados.dataHora) : dados[origem]
      valores.push({ campoId: campo.id, valor })
    }
  }
  return valores
}
