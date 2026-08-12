import type { TipoCampo, ValorAssistencia } from './campo'

export const TIPOS_CAMPO: { valor: TipoCampo; etiqueta: string }[] = [
  { valor: 'texto', etiqueta: 'Texto' },
  { valor: 'numero', etiqueta: 'Número' },
  { valor: 'sim-nao', etiqueta: 'Sim / Não' },
  { valor: 'limpo-sujo', etiqueta: 'Limpo / Sujo' },
  { valor: 'sim-nao-naoutilizado', etiqueta: 'Sim / Não / Não utilizado' },
  { valor: 'sim-nao-mal-usado', etiqueta: 'Sim / Não / Mal usado' },
  { valor: 'sim-nao-com-texto', etiqueta: 'Sim / Não com detalhe' },
  { valor: 'sim-nao-com-numero', etiqueta: 'Sim / Não com número' },
  { valor: 'sim-reuniao-com-numero', etiqueta: 'Sim / Reunião com número' },
  { valor: 'selecao', etiqueta: 'Seleção' },
  { valor: 'presenca', etiqueta: 'Presença' },
  { valor: 'escala-qualitativa', etiqueta: 'Escala qualitativa' },
  { valor: 'lista-repetivel', etiqueta: 'Lista repetível' },
  { valor: 'lista-numerica-com-soma', etiqueta: 'Lista numérica com soma' },
  { valor: 'assistencia', etiqueta: 'Assistência (total + visitantes)' },
  { valor: 'mvp', etiqueta: 'MVP (jogador + cerimónia)' },
  { valor: 'policiamento', etiqueta: 'Policiamento (força + efetivos)' },
  { valor: 'media-local', etiqueta: 'Media (tipo + local)' },
  { valor: 'sim-nao-com-jogadores', etiqueta: 'Sim / Não com jogadores (2+2)' },
  { valor: 'entregue-com-texto', etiqueta: 'Entregue / Não entregue com motivo' },
  { valor: 'combinado-nao-combinado', etiqueta: 'Combinado / Não combinado' },
  { valor: 'obtido-com-jogador-treinador', etiqueta: 'Obtido / Não obtido com jogador + treinador (2+2)' },
]

export function nomeFoto(numero: number): string {
  return `foto_${numero}`
}

/** "Antes do jogo"/"Após o jogo" são fixos; "Tempo atual" mostra o `tempo` guardado (ex.: "23:45"), não o rótulo do botão. */
export function formatarMomentoOcorrencia(momento: 'pre' | 'jogo' | 'pos' | undefined, tempo: string): string {
  if (momento === 'pre') return 'Antes do jogo'
  if (momento === 'pos') return 'Após o jogo'
  if (momento === 'jogo') return tempo || 'Tempo atual'
  return tempo
}

/**
 * Assunto de email do jogo: "{competição} | {tipo} | {visitada} X {visitante}" — `tipo` identifica
 * o conteúdo (ex.: "LINEUP INICIAL"/"LINEUP FINAL", "BOJ"), o resto é sempre o mesmo modelo,
 * qualquer que seja a competição ou o desporto.
 */
export function formatarAssuntoEmail(nomeCompeticao: string, tipo: string, nomeEquipaVisitada: string, nomeEquipaVisitante: string): string {
  return `${nomeCompeticao} | ${tipo} | ${nomeEquipaVisitada} X ${nomeEquipaVisitante}`
}

export function slugificar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function normalizarParaPesquisa(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

/** Verdadeiro se `termo` aparece em qualquer um de `campos` (sem distinguir maiúsculas/acentos). Termo vazio corresponde sempre. */
export function correspondePesquisa(termo: string, campos: (string | null | undefined)[]): boolean {
  const termoNormalizado = normalizarParaPesquisa(termo).trim()
  if (!termoNormalizado) return true
  const textoPesquisavel = normalizarParaPesquisa(campos.filter((c): c is string => !!c).join(' '))
  return textoPesquisavel.includes(termoNormalizado)
}

/** "100 (50)" com adeptos visitantes, só "100" sem eles — nunca "100 (—)" nem parênteses vazios. */
export function formatarAssistencia(valor: ValorAssistencia | null | undefined): string {
  if (!valor || valor.total === null) return ''
  if (valor.visitantes === null) return `${valor.total}`
  return `${valor.total} (${valor.visitantes})`
}

/**
 * Aplica o formato oficial do número do jogo (000.00.000.0 — grupos de 3, 2, 3 e 1 dígitos,
 * separados por ponto) à medida que se escreve — só dígitos contam, o resto (pontos, letras)
 * é ignorado e reconstruído nas posições certas. Nunca ultrapassa os 9 dígitos totais.
 */
export function formatarNumeroJogoInput(valor: string): string {
  const digitos = valor.replace(/\D/g, '').slice(0, 9)
  return [digitos.slice(0, 3), digitos.slice(3, 5), digitos.slice(5, 8), digitos.slice(8, 9)].filter((parte) => parte !== '').join('.')
}

export function formatarDataHora(iso: string): string {
  if (!iso) return ''
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return iso
  return new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(data)
}

/** Só a data, sem hora — usado no cabeçalho do BOJ ("Data do jogo"), separado de "Hora do Jogo" (`formatarHora`). */
export function formatarData(iso: string): string {
  if (!iso) return ''
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return iso
  return new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(data)
}

/** Só a hora, sem data — usado no cabeçalho do BOJ ("Hora do Jogo"), separado de "Data do jogo" (`formatarData`). */
export function formatarHora(iso: string): string {
  if (!iso) return ''
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return iso
  return new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit' }).format(data)
}
