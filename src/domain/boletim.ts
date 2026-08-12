import type { ReferenciaCondicao } from './condicao'

export type EscalaQualitativa = 'excelente' | 'bom' | 'satisfatorio' | 'insatisfatorio'

/** Rótulos fixos da escala qualitativa do BOJ — vocabulário do próprio relatório, não configurável por seed (como `ROTULOS_NAO_APLICAVEL` em `domain/campo.ts`). */
export const ROTULOS_ESCALA_QUALITATIVA: Record<EscalaQualitativa, string> = {
  excelente: 'Excelente',
  bom: 'Bom',
  satisfatorio: 'Satisfatório',
  insatisfatorio: 'Insatisfatório',
}

export interface CabecalhoBoj {
  id: string
  etiqueta: string
  momento?: 'pre' | 'jogo' | 'pos'
}

/**
 * Fonte automática de uma secção qualitativa (decisão 2 — "Condições do Relvado/Piso" e
 * "Condições do Estádio/Pavilhão") — agrega o que já foi registado noutro sítio, nunca pede uma
 * resposta nova. `verificacaoPorPapel` procura o item do catálogo de verificações do desporto com
 * esse `ItemVerificacao.papel` — nunca por id fixo (o id varia por desporto: `relvado` no futebol,
 * `pavimento` no futsal, `areia` no futebol de praia — regra 4 do `CLAUDE.md`, nada de ramificar por
 * desporto). `verificacoesRestantes` agrega todas as verificações do jogo NÃO reclamadas por
 * nenhuma secção `verificacaoPorPapel` (usado por "Condições do Estádio/Pavilhão" — tudo o resto
 * além da superfície de jogo). `pontosValidar`/`registosBoj` agregam todos os registos do jogo
 * desse tipo, sem filtro nenhum — a secção existe precisamente para os juntar.
 */
export type OrigemAgregadaBoj =
  | { tipo: 'verificacaoPorPapel'; papel: 'superficie-jogo' }
  | { tipo: 'verificacoesRestantes' }
  | { tipo: 'pontosValidar' }
  | { tipo: 'registosBoj' }

/** Secção respondida diretamente por `Campo`s da biblioteca partilhada (decisão 1) — resolvidos e formatados por `resumoValorCampo`. */
export interface SeccaoCampos {
  tipo: 'campos'
  id: string
  titulo: string
  campos: string[]
  observacoes?: boolean
}

/** Secção calculada a partir de `Verificacao`/`PontoValidar`/`RegistoBoj` — nunca um `Campo` (decisão 2). */
export interface SeccaoAgregada {
  tipo: 'agregada'
  id: string
  titulo: string
  alimentadoPor: OrigemAgregadaBoj[]
}

/**
 * Secção de texto livre, sem `Campo`/pendente próprio — o texto sugerido de arranque compõe-se a
 * partir de `camposReferenciados` (ids de `Campo` já existentes na biblioteca, relevantes ao tema),
 * mas continua sempre editável por cima; `comEscala` mostra também o seletor de escala qualitativa
 * junto ao texto (decisão 3 — "Preparação do jogo"/"Organização da imprensa").
 */
export interface SeccaoTextoLivre {
  tipo: 'texto-livre'
  id: string
  titulo: string
  comEscala?: boolean
  camposReferenciados?: string[]
}

export type ItemSeccaoBoj = SeccaoCampos | SeccaoTextoLivre

export interface SeccaoComSubseccoes {
  tipo: 'subseccoes'
  id: string
  titulo: string
  subseccoes: ItemSeccaoBoj[]
}

export type SeccaoBoj = SeccaoCampos | SeccaoAgregada | SeccaoComSubseccoes

/**
 * Um `{{placeholder}}` de um bloco, ligado a um `Campo` da biblioteca partilhada. `subCampo`
 * extrai um dos campos de um valor composto (ex.: `forcaPolicial`/`numEfetivos` de um campo
 * `policiamento`, `nomeJogador` de um `mvp`) — sem isto, usa o valor formatado inteiro (o
 * equivalente simples de `resumoValorCampo`, para tipos de um valor só).
 */
export interface ReferenciaPlaceholder {
  campoId: string
  subCampo?: string
}

/**
 * Origem do texto de um bloco de "Outros comentários" — `manual` fica sempre em branco para o
 * delegado escrever, sem sugestão nenhuma; `camposNomeados` liga cada `{{placeholder}}` do
 * `modelo`/`subFrase` a um `Campo` (ou sub-campo) da biblioteca partilhada.
 */
export type OrigemBlocoBoj = { tipo: 'manual' } | { tipo: 'camposNomeados'; campos: Record<string, ReferenciaPlaceholder> }

/** Um bloco do recapitulativo "Outros comentários" — texto composto por `preencherModelo` a partir de `modelo`/`subFrase`. */
export interface BlocoOutrosComentarios {
  id: string
  origem: OrigemBlocoBoj
  modelo: string
  subFrase?: string
}

/**
 * Um item do bloco fixo "Informações adicionais" (`PLANO.md` secção 7) — condicionado por
 * `condicao`/`competicoes`, nunca por um `if` no código (regra 4 do `CLAUDE.md`); reaproveita
 * `avaliarCondicao` (`domain/condicaoJogo.ts`) e `aplicavelACompeticao` (`domain/desporto.ts`).
 */
export interface InformacaoAdicionalBoj {
  id: string
  titulo: string
  origem: OrigemBlocoBoj
  modelo: string
  subFrase?: string
  condicao?: ReferenciaCondicao
  competicoes?: string[]
  /** Repete por equipa (visitada/visitante) quando `'por-equipa'` — ex.: "Elementos de organização de jogo", "Ranking Puro Futebol". */
  ambito?: 'jogo' | 'por-equipa'
  /** Só usado por `elementos-organizacao` — rótulos das funções, uma linha `subFrase` por função presente, tratado de forma própria pelo motor (estrutura fixa do BOJ, não configurável campo a campo). */
  funcoes?: string[]
}

export interface ConfiguracaoBoj {
  id: string
  nome: string
  cabecalho: CabecalhoBoj[]
  seccoes: SeccaoBoj[]
  outrosComentarios: {
    blocos: BlocoOutrosComentarios[]
    informacoesAdicionais: InformacaoAdicionalBoj[]
  }
}

export function seccaoPorId(config: ConfiguracaoBoj, id: string): SeccaoBoj | undefined {
  return config.seccoes.find((s) => s.id === id)
}

/** Todas as secções "de folha" (para percorrer no wizard) — achata as `subseccoes` de `SeccaoComSubseccoes`, mantendo a ordem. */
export function seccoesFolha(config: ConfiguracaoBoj): (SeccaoCampos | SeccaoAgregada | SeccaoTextoLivre)[] {
  const folhas: (SeccaoCampos | SeccaoAgregada | SeccaoTextoLivre)[] = []
  for (const seccao of config.seccoes) {
    if (seccao.tipo === 'subseccoes') folhas.push(...seccao.subseccoes)
    else folhas.push(seccao)
  }
  return folhas
}
