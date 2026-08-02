import { avaliarCondicao } from './condicaoJogo'
import { resolverCampoObrigatorio } from './campo'
import type { Campo, MomentoCampo, ValorCampo } from './campo'
import type { Competicao } from './competicao'
import type { Guiao } from './guiao'
import type { CondicaoJogo, PontoValidar, Verificacao } from './jogo'

export type CategoriaPendente = 'campos-guiao' | 'campos-competicao' | 'pontos-validar' | 'dependentes-confirmacao'

export interface ItemPendente {
  id: string
  categoria: CategoriaPendente
  descricao: string
  bloqueiaFecho: boolean
  /** Só definido para `campos-guiao`/`campos-competicao` — permite preencher o campo diretamente a partir do painel de pendentes. */
  campo?: Campo
  /** Quando se preenche — só definido junto com `campo`; campos do guião sem `momento` próprio assumem 'pre'. */
  momento?: MomentoCampo
}

export interface ParametrosPendentes {
  guiao: Guiao
  competicao: Competicao
  bibliotecaCampos: Campo[]
  valoresCampos: ValorCampo[]
  verificacoes: Verificacao[]
  pontosValidar: PontoValidar[]
  condicoesJogo: CondicaoJogo[]
}

/**
 * Não basta `estado === 'preenchido'` — `definirValorCampo` grava esse estado em qualquer escrita,
 * mesmo incompleta (ex.: marcar "Presente" antes de escrever o nome, ou "+ Adicionar" numa lista
 * antes de escrever a entrada). Verifica também o conteúdo real, por tipo de campo.
 */
function valorTemConteudo(campo: Campo, v: ValorCampo | undefined): boolean {
  if (!v) return false
  if (v.estado === 'nao-aplicavel') return true
  if (v.estado !== 'preenchido') return false

  if (campo.tipo === 'lista-repetivel' || campo.tipo === 'lista-numerica-com-soma') {
    return Array.isArray(v.valor) && v.valor.some((item) => item.trim() !== '')
  }
  if (campo.tipo === 'presenca' && campo.capturaNome && v.valor === true) {
    return !!v.nome && v.nome.trim() !== ''
  }
  return v.valor !== null && v.valor !== undefined && v.valor !== ''
}

export function campoPreenchido(campo: Campo, valores: ValorCampo[], verificacoes: Verificacao[]): boolean {
  if (campo.herdaDeVerificacao) {
    return verificacoes.some((v) => v.item === campo.herdaDeVerificacao)
  }
  if (campo.ambito === 'por-equipa') {
    const visitada = valores.find((v) => v.campoId === campo.id && v.equipa === 'visitada')
    const visitante = valores.find((v) => v.campoId === campo.id && v.equipa === 'visitante')
    return valorTemConteudo(campo, visitada) && valorTemConteudo(campo, visitante)
  }
  const valor = valores.find((v) => v.campoId === campo.id && v.equipa === undefined)
  return valorTemConteudo(campo, valor)
}

function pendenteCampo(idPrefixo: string, campo: Campo, etiqueta: string, p: ParametrosPendentes): ItemPendente | null {
  const estadoCondicao = avaliarCondicao(campo.condicao, p.condicoesJogo)
  if (estadoCondicao === 'nao') return null
  if (campoPreenchido(campo, p.valoresCampos, p.verificacoes)) return null

  const categoria: CategoriaPendente = estadoCondicao === 'indeterminado' ? 'dependentes-confirmacao' : 'campos-guiao'
  return {
    id: `${idPrefixo}:${campo.id}`,
    categoria,
    descricao: etiqueta,
    bloqueiaFecho: categoria !== 'dependentes-confirmacao',
    campo,
    momento: campo.momento ?? 'pre',
  }
}

export function calcularPendentes(p: ParametrosPendentes): ItemPendente[] {
  const pendentes: ItemPendente[] = []

  for (const slide of p.guiao.slides) {
    for (const campo of slide.campos) {
      const item = pendenteCampo('guiao', campo, `${slide.tema} — ${campo.etiqueta}`, p)
      if (item) pendentes.push(item)
    }
  }

  for (const ref of p.competicao.camposObrigatorios) {
    const campo = resolverCampoObrigatorio(ref, p.bibliotecaCampos)
    if (!campo) continue

    const item = pendenteCampo('competicao', campo, campo.etiqueta, p)
    if (item) {
      pendentes.push({ ...item, categoria: item.categoria === 'campos-guiao' ? 'campos-competicao' : item.categoria })
    }
  }

  for (const ponto of p.pontosValidar) {
    if (ponto.desfecho) continue
    pendentes.push({
      id: `ponto:${ponto.id}`,
      categoria: 'pontos-validar',
      descricao: ponto.descricao,
      bloqueiaFecho: true,
    })
  }

  return pendentes
}

export function agruparPendentesPorCategoria(pendentes: ItemPendente[]): Record<CategoriaPendente, ItemPendente[]> {
  return {
    'campos-guiao': pendentes.filter((p) => p.categoria === 'campos-guiao'),
    'campos-competicao': pendentes.filter((p) => p.categoria === 'campos-competicao'),
    'pontos-validar': pendentes.filter((p) => p.categoria === 'pontos-validar'),
    'dependentes-confirmacao': pendentes.filter((p) => p.categoria === 'dependentes-confirmacao'),
  }
}

/** Só os campos preenchíveis agora (`campos-guiao`/`campos-competicao`), agrupados por quando se preenchem. */
export function agruparCamposPorMomento(pendentes: ItemPendente[]): Record<MomentoCampo, ItemPendente[]> {
  const campos = pendentes.filter((p) => p.categoria === 'campos-guiao' || p.categoria === 'campos-competicao')
  return {
    pre: campos.filter((p) => p.momento === 'pre'),
    jogo: campos.filter((p) => p.momento === 'jogo'),
    pos: campos.filter((p) => p.momento === 'pos'),
  }
}
