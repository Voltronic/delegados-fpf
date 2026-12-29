import type { Campo, ValorCampo } from './campo'
import { valorTemConteudo, estadoNegativoCampo } from './campo'
import type { ItemVerificacao } from './desporto'
import { ROTULOS_DESFECHO_PONTO_VALIDAR } from './jogo'
import type { PontoValidar, RegistoBoj, Verificacao } from './jogo'

/**
 * Entrada manual do Debriefing final — um tema que o delegado quer falar na reunião com as forças
 * de segurança/clubes mas que não veio de nenhum registo automático (`ItemDebriefing`). Só texto,
 * sem anexos — pedido explícito, "adicionar algum tema a falar que não esteja na lista".
 */
export interface TemaDebriefing {
  id: string
  jogoId: string
  texto: string
  criadoEm: string
}

/**
 * Estado de um item do Debriefing (automático ou manual) — `oculto` quando o delegado o remove da
 * lista (nunca volta a aparecer, mesmo que os dados de origem não mudem); `falado` quando marcado
 * no "Modo reunião"; `ordem` quando o delegado reordena a lista por arrasto (sem isto, a ordem é a
 * "natural" — por origem, depois cronológica — nunca persistida). `id` é sempre `${jogoId}:${itemId}`
 * (chave composta como chave primária, para "definir estado" ser sempre um `put` idempotente, sem
 * precisar de procurar a linha existente).
 */
export interface EstadoItemDebriefing {
  id: string
  jogoId: string
  itemId: string
  oculto?: boolean
  falado?: boolean
  ordem?: number
}

/**
 * Ordena qualquer lista de itens do Debriefing (ocorrências ou problemas) pela `ordem` já
 * persistida (`EstadoItemDebriefing`) — itens sem `ordem` própria (nunca arrastados) ficam depois
 * dos que já têm, preservando entre si a ordem "natural" recebida (`sort` é estável), tal como
 * `ordenarDocumentos`/`atribuirOrdemSequencial` (`domain/documento.ts`) já fazem para "Documentos".
 */
export function ordenarPorEstadoDebriefing<T>(itens: readonly T[], itemId: (item: T) => string, estados: readonly EstadoItemDebriefing[]): T[] {
  const ordemPorId = new Map(estados.filter((e) => e.ordem !== undefined).map((e) => [e.itemId, e.ordem as number]))
  return [...itens].sort((a, b) => (ordemPorId.get(itemId(a)) ?? Number.MAX_SAFE_INTEGER) - (ordemPorId.get(itemId(b)) ?? Number.MAX_SAFE_INTEGER))
}

/** Nova `ordem` (itemId → índice) depois de arrastar um item para uma nova posição — recebe a lista já na ordem final pretendida (ex.: resultado de `arrayMove` do dnd-kit) e atribui `ordem` sequencial a TODOS os itens, não só ao que foi arrastado (mesmo padrão de `atribuirOrdemSequencial`, `domain/documento.ts`). */
export function atribuirOrdemSequencialDebriefing(idsNaOrdemFinal: readonly string[]): { itemId: string; ordem: number }[] {
  return idsNaOrdemFinal.map((itemId, i) => ({ itemId, ordem: i }))
}

export function idEstadoItemDebriefing(jogoId: string, itemId: string): string {
  return `${jogoId}:${itemId}`
}

export type OrigemItemDebriefing = 'registoBoj' | 'verificacao' | 'pontoValidar' | 'confirmacaoPos' | 'campo'

/** Um item calculado a partir de dados já registados no jogo — nunca guardado por si só (recalculado sempre a partir de `ContextoItensDebriefing`), só o `EstadoItemDebriefing` (oculto/falado) é persistido, por `id`. */
export interface ItemDebriefing {
  id: string
  origem: OrigemItemDebriefing
  texto: string
}

export interface ContextoItensDebriefing {
  bibliotecaCampos: readonly Campo[]
  valoresCampos: readonly ValorCampo[]
  verificacoes: readonly Verificacao[]
  catalogoVerificacoes: readonly ItemVerificacao[]
  pontosValidar: readonly PontoValidar[]
  registosBoj: readonly RegistoBoj[]
}

/**
 * Tudo o que "não correu como deveria" neste jogo, para o delegado mencionar no Debriefing final —
 * registos do BOJ (sempre, tal como já entram no BOJ — decisão confirmada com o utilizador),
 * verificações com anomalia, validações não resolvidas (`'mantem-se'`/`'agravou-se'`, nunca
 * `'resolvido'`), campos cujo estado é o "sad path" do seu tipo (`estadoNegativoCampo`, o mesmo
 * critério já usado para o BOJ) e confirmações de pós-jogo marcadas `'problema'`/`'nao-ocorreu'`
 * (`confirmacoesAcoes` de uma lista, ou `confirmacaoComposta` de um campo composto).
 */
export function itensAutomaticosDebriefing(contexto: ContextoItensDebriefing): ItemDebriefing[] {
  const registos: ItemDebriefing[] = contexto.registosBoj.map((r) => ({
    id: `registoBoj:${r.id}`,
    origem: 'registoBoj',
    texto: r.anomalia ? `Anomalia: ${r.descricao}` : r.descricao,
  }))

  const verificacoesAnomalia: ItemDebriefing[] = contexto.verificacoes
    .filter((v) => v.estado === 'anomalia')
    .map((v) => {
      const item = contexto.catalogoVerificacoes.find((i) => i.id === v.item)
      return { id: `verificacao:${v.id}`, origem: 'verificacao', texto: `${item?.etiqueta ?? v.item}: ${v.nota ?? 'anomalia registada'}` }
    })

  const pontosNaoResolvidos: ItemDebriefing[] = contexto.pontosValidar
    .filter((p) => p.desfecho === 'mantem-se' || p.desfecho === 'agravou-se')
    .map((p) => ({ id: `pontoValidar:${p.id}`, origem: 'pontoValidar', texto: `${p.descricao} (${ROTULOS_DESFECHO_PONTO_VALIDAR[p.desfecho!]})` }))

  const camposNegativos: ItemDebriefing[] = []
  const confirmacoesProblema: ItemDebriefing[] = []

  for (const valorCampo of contexto.valoresCampos) {
    const campo = contexto.bibliotecaCampos.find((c) => c.id === valorCampo.campoId)
    if (!campo) continue

    if (valorTemConteudo(campo, valorCampo)) {
      const textoNegativo = estadoNegativoCampo(campo, valorCampo.valor)
      if (textoNegativo) camposNegativos.push({ id: `campo:${valorCampo.id}`, origem: 'campo', texto: textoNegativo })
    }

    for (const [entrada, confirmacao] of Object.entries(valorCampo.confirmacoesAcoes ?? {})) {
      if (confirmacao.estado !== 'problema' && confirmacao.estado !== 'nao-ocorreu') continue
      const rotulo = confirmacao.estado === 'problema' ? 'Problema' : 'Não ocorreu'
      confirmacoesProblema.push({
        id: `confirmacaoPos:${valorCampo.id}:${entrada}`,
        origem: 'confirmacaoPos',
        texto: `${campo.etiqueta} — ${entrada}: ${rotulo}${confirmacao.nota?.trim() ? ` — ${confirmacao.nota.trim()}` : ''}`,
      })
    }

    const composta = valorCampo.confirmacaoComposta
    if (composta && (composta.estado === 'problema' || composta.estado === 'nao-ocorreu')) {
      const rotulo = composta.estado === 'problema' ? 'Problema' : 'Não ocorreu'
      confirmacoesProblema.push({
        id: `confirmacaoPos:${valorCampo.id}:composta`,
        origem: 'confirmacaoPos',
        texto: `${campo.etiqueta}: ${rotulo}${composta.nota?.trim() ? ` — ${composta.nota.trim()}` : ''}`,
      })
    }
  }

  return [...registos, ...verificacoesAnomalia, ...pontosNaoResolvidos, ...camposNegativos, ...confirmacoesProblema]
}
