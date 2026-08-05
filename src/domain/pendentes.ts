import { avaliarCondicao } from './condicaoJogo'
import { resolverCampo } from './campo'
import type {
  Campo,
  MomentoCampo,
  ValorAssistencia,
  ValorCampo,
  ValorMediaLocal,
  ValorMvp,
  ValorPoliciamento,
  ValorSimNaoComJogadores,
  ValorSimNaoComNumero,
  ValorSimNaoComTexto,
  ValorSimNaoMalUsado,
  ValorSimReuniaoComNumero,
} from './campo'
import type { Competicao } from './competicao'
import type { ItemVerificacao } from './desporto'
import type { Guiao } from './guiao'
import type { CondicaoJogo, PontoValidar, Verificacao } from './jogo'

export type CategoriaPendente = 'campos-guiao' | 'campos-competicao' | 'procedimentos' | 'pontos-validar' | 'verificacoes'

export interface ItemPendente {
  id: string
  categoria: CategoriaPendente
  descricao: string
  bloqueiaFecho: boolean
  /** Só definido para `campos-guiao`/`campos-competicao` — permite preencher o campo diretamente a partir do painel de pendentes. */
  campo?: Campo
  /** Quando se preenche — só definido junto com `campo`; campos do guião sem `momento` próprio assumem 'pre'. */
  momento?: MomentoCampo
  /** Só definida em campos `ambito: 'por-equipa'` — cada equipa é um pendente independente, uma não espera pela outra. */
  equipa?: 'visitada' | 'visitante'
  /** Quando `true`, este pendente não é para declarar o campo — é para confirmar, uma a uma, como correram as entradas já declaradas. Sempre `momento: 'pos'`, mesmo que o campo em si seja de outro momento. */
  confirmacaoPos?: boolean
  /** Só definido para `categoria: 'pontos-validar'` — permite editar o desfecho diretamente a partir do painel de pendentes. */
  pontoValidar?: PontoValidar
  /** Só definido para `categoria: 'verificacoes'` — permite marcar OK/Anomalia/N/A diretamente a partir do painel de pendentes. */
  itemVerificacao?: ItemVerificacao
  /** Só definido para `categoria: 'campos-guiao'` — tema do slide de onde o campo veio, para subdividir a lista no painel de pendentes. */
  slideTema?: string
}

export interface ParametrosPendentes {
  guiao: Guiao
  competicao: Competicao
  bibliotecaCampos: Campo[]
  valoresCampos: ValorCampo[]
  verificacoes: Verificacao[]
  catalogoVerificacoes: ItemVerificacao[]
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
  if (campo.tipo === 'presenca') {
    if (v.valor === false) return true
    return v.valor === true && !!v.nome && v.nome.trim() !== ''
  }
  if (campo.tipo === 'assistencia') {
    const valor = v.valor as ValorAssistencia | null
    return valor !== null && typeof valor === 'object' && valor.total !== null
  }
  if (campo.tipo === 'mvp') {
    const valor = v.valor as ValorMvp | null
    if (!valor || typeof valor !== 'object') return false
    return (
      !!valor.numeroJogador?.trim() &&
      !!valor.nomeJogador?.trim() &&
      valor.equipaJogador !== null &&
      !!valor.minutoSms?.trim() &&
      !!valor.entregueA?.trim() &&
      valor.cerimoniaConforme !== null
    )
  }
  if (campo.tipo === 'sim-nao-mal-usado') {
    const valor = v.valor as ValorSimNaoMalUsado | null
    if (!valor || typeof valor !== 'object') return false
    if (valor.estado === 'mal-usado') return !!valor.descricao?.trim()
    return valor.estado === 'sim' || valor.estado === 'nao'
  }
  if (campo.tipo === 'sim-nao-com-texto') {
    const valor = v.valor as ValorSimNaoComTexto | null
    if (!valor || typeof valor !== 'object') return false
    if (valor.estado === 'sim') return !!valor.texto?.trim()
    return valor.estado === 'nao'
  }
  if (campo.tipo === 'sim-nao-com-numero') {
    const valor = v.valor as ValorSimNaoComNumero | null
    if (!valor || typeof valor !== 'object') return false
    if (valor.estado === 'sim') return valor.numero !== null
    return valor.estado === 'nao'
  }
  if (campo.tipo === 'sim-reuniao-com-numero') {
    const valor = v.valor as ValorSimReuniaoComNumero | null
    if (!valor || typeof valor !== 'object') return false
    if (valor.estado === 'sim') return valor.numero !== null
    return valor.estado === 'reuniao'
  }
  if (campo.tipo === 'policiamento') {
    const valor = v.valor as ValorPoliciamento | null
    if (!valor || typeof valor !== 'object') return false
    if (valor.estado === 'sim') return !!valor.forcaPolicial && valor.numEfetivos !== null
    return valor.estado === 'nao'
  }
  if (campo.tipo === 'media-local') {
    const valor = v.valor as ValorMediaLocal | null
    if (!valor || typeof valor !== 'object') return false
    if (valor.estado === 'sim') return !!valor.media?.trim() && !!valor.local?.trim()
    return valor.estado === 'nao'
  }
  if (campo.tipo === 'sim-nao-com-jogadores') {
    const valor = v.valor as ValorSimNaoComJogadores | null
    if (!valor || typeof valor !== 'object') return false
    if (valor.estado === 'sim') {
      return (
        !!valor.jogadorVisitada1?.trim() &&
        !!valor.jogadorVisitada2?.trim() &&
        !!valor.jogadorVisitante1?.trim() &&
        !!valor.jogadorVisitante2?.trim()
      )
    }
    return valor.estado === 'nao'
  }
  return v.valor !== null && v.valor !== undefined && v.valor !== ''
}

/**
 * `herdaDeVerificacao` é um atalho: fazer a verificação (OK/Anomalia/N/A) já chega, não é preciso
 * responder ao campo também — "para não preencher duas vezes" (`docs/ARRANQUE.md`). Mas nem sempre
 * há tempo/oportunidade de passar pela secção de Verificações antes do jogo; responder ao campo
 * diretamente (ex.: no painel de Pendentes) também tem de bastar. Por isso é um OU, nunca substitui
 * a resposta direta — só a torna dispensável quando a verificação já foi feita.
 */
export function campoPreenchido(campo: Campo, valores: ValorCampo[], verificacoes: Verificacao[]): boolean {
  if (campo.herdaDeVerificacao && verificacoes.some((v) => v.item === campo.herdaDeVerificacao)) return true
  if (campo.ambito === 'por-equipa') {
    const visitada = valores.find((v) => v.campoId === campo.id && v.equipa === 'visitada')
    const visitante = valores.find((v) => v.campoId === campo.id && v.equipa === 'visitante')
    return valorTemConteudo(campo, visitada) && valorTemConteudo(campo, visitante)
  }
  const valor = valores.find((v) => v.campoId === campo.id && v.equipa === undefined)
  return valorTemConteudo(campo, valor)
}

/**
 * Um campo `ambito: 'por-equipa'` (sem `herdaDeVerificacao`, que não é por equipa) vira dois
 * pendentes independentes, um por equipa — preencher o da visitada não espera pelo da visitante.
 * Sem isto, `campoPreenchido` (tudo-ou-nada, usado também na apresentação da reunião onde as
 * duas equipas aparecem juntas no mesmo cartão) fazia o painel de Pendentes esconder as duas
 * equipas de um campo só quando ambas estavam preenchidas — a equipa já respondida ficava presa
 * na lista à espera da outra.
 */
function pendenteCampo(idPrefixo: string, campo: Campo, etiqueta: string, p: ParametrosPendentes, slideTema?: string): ItemPendente[] {
  const estadoCondicao = avaliarCondicao(campo.condicao, p.condicoesJogo)
  if (estadoCondicao === 'nao') return []

  // Indeterminado: a condição em si já aparece, acionável, na secção "Condições da Reunião" do
  // painel de Pendentes — mas o campo continua visível e preenchível na Reunião (regra 7, nunca
  // esconde em silêncio), por isso continua a aparecer também aqui, só sem bloquear o fecho
  // enquanto a condição não é mesmo confirmada a "sim".
  const categoria: CategoriaPendente = campo.universal ? 'procedimentos' : 'campos-guiao'
  const base = {
    categoria,
    descricao: etiqueta,
    bloqueiaFecho: estadoCondicao !== 'indeterminado',
    campo,
    momento: campo.momento ?? 'pre',
    slideTema,
  }

  if (campo.ambito === 'por-equipa' && !campo.herdaDeVerificacao) {
    return (['visitada', 'visitante'] as const).flatMap((equipa) => {
      const valor = p.valoresCampos.find((v) => v.campoId === campo.id && v.equipa === equipa)
      if (valorTemConteudo(campo, valor)) return []
      return [{ ...base, id: `${idPrefixo}:${campo.id}:${equipa}`, equipa }]
    })
  }

  if (campoPreenchido(campo, p.valoresCampos, p.verificacoes)) return []
  return [{ ...base, id: `${idPrefixo}:${campo.id}` }]
}

/**
 * Campos `confirmacaoPos: true` declaram-se num momento (pré-jogo, ou durante o jogo — ex.:
 * Controlo Antidopagem, só se sabe a meio do jogo) mas confirmam-se sempre no pós-jogo, nunca
 * antes. Duas formas: `lista-repetivel` ("Ações do clube", "Ação de promoção de jogo") confirma
 * cada entrada uma a uma (conforme/problema/não ocorreu); qualquer outro tipo composto com
 * `estado: 'sim' | 'nao'` (ex.: `sim-nao-com-jogadores`) confirma uma vez só, como um todo — sem
 * sentido perguntar "como correu" quando a resposta foi "não" (nada aconteceu para confirmar).
 * Só aparece depois de haver algo declarado e desaparece assim que confirmado.
 */
function pendenteConfirmacaoPos(idPrefixo: string, campo: Campo, etiqueta: string, p: ParametrosPendentes, slideTema?: string): ItemPendente[] {
  if (!campo.confirmacaoPos) return []
  const estadoCondicao = avaliarCondicao(campo.condicao, p.condicoesJogo)
  if (estadoCondicao === 'nao') return []

  const valor = p.valoresCampos.find((v) => v.campoId === campo.id && v.equipa === undefined)
  if (!valor || valor.estado !== 'preenchido') return []

  if (Array.isArray(valor.valor)) {
    const entradas = valor.valor.filter((item) => item.trim() !== '')
    if (entradas.length === 0) return []
    const confirmacoes = valor.confirmacoesAcoes ?? {}
    if (entradas.every((entrada) => confirmacoes[entrada])) return []
  } else if (valor.valor && typeof valor.valor === 'object' && 'estado' in valor.valor) {
    const estadoComposto = (valor.valor as { estado: unknown }).estado
    if (estadoComposto === 'nao') return []
    if (!valorTemConteudo(campo, valor)) return []
    if (valor.confirmacaoComposta) return []
  } else {
    return []
  }

  const categoria: CategoriaPendente = campo.universal ? 'procedimentos' : 'campos-guiao'
  return [
    {
      id: `${idPrefixo}:${campo.id}:confirmacao-pos`,
      categoria,
      descricao: `${etiqueta} — confirmar como correu`,
      bloqueiaFecho: estadoCondicao !== 'indeterminado',
      campo,
      momento: 'pos',
      confirmacaoPos: true,
      slideTema,
    },
  ]
}

export function calcularPendentes(p: ParametrosPendentes): ItemPendente[] {
  const pendentes: ItemPendente[] = []

  // Um campo da biblioteca pode ser referenciado pelo guião e pela competição ao mesmo tempo
  // (ex.: Diretor de Comunicação) — aparecem como dois pendentes distintos, de propósito: podem
  // vir a servir finalidades diferentes (ex.: um para a apresentação da reunião, outro para o
  // BOJ desta competição). Não são duas perguntas por responder — é o mesmo `ValorCampo`
  // (mesmo `campo.id`), por isso responder de um lado marca ambos como preenchidos.
  for (const slide of p.guiao.slides) {
    for (const ref of slide.campos) {
      const campo = resolverCampo(ref, p.bibliotecaCampos)
      if (!campo) continue
      const etiqueta = `${slide.tema} — ${campo.etiqueta}`
      pendentes.push(...pendenteCampo('guiao', campo, etiqueta, p, slide.tema))
      pendentes.push(...pendenteConfirmacaoPos('guiao', campo, etiqueta, p, slide.tema))
    }
  }

  for (const ref of p.competicao.camposObrigatorios) {
    const campo = resolverCampo(ref, p.bibliotecaCampos)
    if (!campo) continue

    for (const item of [...pendenteCampo('competicao', campo, campo.etiqueta, p), ...pendenteConfirmacaoPos('competicao', campo, campo.etiqueta, p)]) {
      pendentes.push({ ...item, categoria: item.categoria === 'campos-guiao' ? 'campos-competicao' : item.categoria })
    }
  }

  // Campos `universal: true` (ex.: Controlo Antidopagem) não vêm de um guião nem de uma
  // competição — existem em todos os jogos, sempre, sem precisar de ser referenciados em lado
  // nenhum. Vivem na categoria "Procedimentos", à parte de "Campos da Reunião"/"Campos da competição".
  for (const campo of p.bibliotecaCampos.filter((c) => c.universal)) {
    pendentes.push(...pendenteCampo('universal', campo, campo.etiqueta, p))
    pendentes.push(...pendenteConfirmacaoPos('universal', campo, campo.etiqueta, p))
  }

  for (const ponto of p.pontosValidar) {
    if (ponto.desfecho) continue
    pendentes.push({
      id: `ponto:${ponto.id}`,
      categoria: 'pontos-validar',
      descricao: ponto.descricao,
      bloqueiaFecho: true,
      pontoValidar: ponto,
    })
  }

  for (const item of p.catalogoVerificacoes) {
    if (avaliarCondicao(item.condicao, p.condicoesJogo) === 'nao') continue
    if (p.verificacoes.some((v) => v.item === item.id)) continue
    pendentes.push({
      id: `verificacao:${item.id}`,
      categoria: 'verificacoes',
      descricao: item.etiqueta,
      bloqueiaFecho: true,
      itemVerificacao: item,
    })
  }

  return pendentes
}

/**
 * Só para `categoria: 'campos-guiao'` — agrupa pelo slide de origem (`slideTema`), preservando a
 * ordem de primeira aparição (a mesma ordem dos slides no guião, já que `calcularPendentes`
 * percorre `guiao.slides` por ordem). Um item sem `slideTema` (não deveria acontecer, mas sem
 * garantia estrutural) cai num grupo `null` à parte, para nunca desaparecer da lista.
 */
export function agruparCamposGuiaoPorSlide(itens: ItemPendente[]): { tema: string | null; itens: ItemPendente[] }[] {
  const grupos = new Map<string | null, ItemPendente[]>()
  for (const item of itens) {
    const chave = item.slideTema ?? null
    const grupo = grupos.get(chave)
    if (grupo) grupo.push(item)
    else grupos.set(chave, [item])
  }
  return [...grupos.entries()].map(([tema, itens]) => ({ tema, itens }))
}

export function agruparPendentesPorCategoria(pendentes: ItemPendente[]): Record<CategoriaPendente, ItemPendente[]> {
  return {
    'campos-guiao': pendentes.filter((p) => p.categoria === 'campos-guiao'),
    'campos-competicao': pendentes.filter((p) => p.categoria === 'campos-competicao'),
    procedimentos: pendentes.filter((p) => p.categoria === 'procedimentos'),
    'pontos-validar': pendentes.filter((p) => p.categoria === 'pontos-validar'),
    verificacoes: pendentes.filter((p) => p.categoria === 'verificacoes'),
  }
}

/** Só os campos preenchíveis agora (`campos-guiao`/`campos-competicao`/`procedimentos`), agrupados por quando se preenchem. */
export function agruparCamposPorMomento(pendentes: ItemPendente[]): Record<MomentoCampo, ItemPendente[]> {
  const campos = pendentes.filter(
    (p) => p.categoria === 'campos-guiao' || p.categoria === 'campos-competicao' || p.categoria === 'procedimentos',
  )
  return {
    pre: campos.filter((p) => p.momento === 'pre'),
    jogo: campos.filter((p) => p.momento === 'jogo'),
    pos: campos.filter((p) => p.momento === 'pos'),
  }
}
