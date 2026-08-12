import type { CabecalhoBoj } from './boletim'
import type { FraseModelo } from './fraseModelo'

/** Escala de cada secção do RO — "qualitativa" reaproveita os mesmos 4 níveis do BOJ (`EscalaQualitativa`); "sim-nao" é só Sim/Não (ex.: "Segurança — Incidentes do Público"). */
export type EscalaSecaoRo = 'qualitativa' | 'sim-nao'
export type EstadoSimNaoRo = 'sim' | 'nao'
export const ROTULOS_ESCALA_SIM_NAO: Record<EstadoSimNaoRo, string> = { sim: 'Sim', nao: 'Não' }

/**
 * Secção "de folha" do RO — sempre por-equipa no formulário oficial (todas as 6 secções do seed
 * têm "Equipa Visitada"/"Equipa Visitante" separadas), mas o tipo fica preparado para uma secção
 * de jogo inteiro também, tal como o BOJ tem secções por-equipa e outras não.
 */
export interface SeccaoRo {
  id: string
  titulo: string
  /** Nome curto para caber em espaços apertados (dropdown de tema, badge) — `titulo` é o oficial, usado no cabeçalho da secção no wizard/relatório. */
  etiquetaCurta: string
  escala: EscalaSecaoRo
  porEquipa: boolean
}

export interface ConfiguracaoRo {
  id: string
  nome: string
  cabecalho: CabecalhoBoj[]
  seccoes: SeccaoRo[]
  fechoPadrao: string
  /**
   * Biblioteca de frases-modelo — já editável hoje em Configuração > Relatórios (adicionar, editar,
   * remover, duplicar), montada pelo adaptador de armazenamento a partir do campo `frasesModelo` da
   * própria linha de configuração (nunca da cópia congelada dentro do ficheiro de seed original —
   * essa fica desatualizada assim que o utilizador editar a biblioteca).
   */
  frasesModelo: FraseModelo[]
}

/**
 * Todas as secções "de folha" do RO, com as `porEquipa` já expandidas em duas (visitada/visitante)
 * — cada uma vira um passo independente do wizard, tal como as secções por-equipa do BOJ
 * ("Preparação do jogo — Equipa Visitada"), só que aqui as duas equipas contam sempre, não só a
 * visitada.
 */
export interface SeccaoFolhaRo {
  id: string
  /** Id da `SeccaoRo` de origem, sem o sufixo de equipa — usado para filtrar frasesModelo pela secção certa. */
  seccaoBaseId: string
  titulo: string
  escala: EscalaSecaoRo
  equipa?: 'visitada' | 'visitante'
}

export function seccoesFolhaRo(config: ConfiguracaoRo): SeccaoFolhaRo[] {
  return config.seccoes.flatMap((seccao): SeccaoFolhaRo[] => {
    if (!seccao.porEquipa) return [{ id: seccao.id, seccaoBaseId: seccao.id, titulo: seccao.titulo, escala: seccao.escala }]
    return [
      { id: `${seccao.id}:visitada`, seccaoBaseId: seccao.id, titulo: `${seccao.titulo} — Equipa Visitada`, escala: seccao.escala, equipa: 'visitada' },
      { id: `${seccao.id}:visitante`, seccaoBaseId: seccao.id, titulo: `${seccao.titulo} — Equipa Visitante`, escala: seccao.escala, equipa: 'visitante' },
    ]
  })
}
