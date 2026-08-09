import type { Campo, ReferenciaCampo, ValorCampo } from './campo'
import { nomesCapturados, resolverCampo } from './campo'
import { avaliarCondicao } from './condicaoJogo'
import type { ReferenciaCondicao } from './condicao'
import { slugificar } from './formatacao'
import type { CondicaoJogo } from './jogo'

/** Procura um `Campo` pelo id (campoRef) em todos os slides do guião, resolvido contra a biblioteca partilhada. */
export function encontrarCampoPorId(guiao: Guiao, campoId: string, biblioteca: readonly Campo[]): Campo | undefined {
  for (const slide of guiao.slides) {
    const ref = slide.campos.find((c) => c.campoRef === campoId)
    if (ref) return resolverCampo(ref, biblioteca) ?? undefined
  }
  return undefined
}

export interface SlideAlternativo {
  condicao: ReferenciaCondicao
  slide: string
  /** Onde entra a lista de bullets do slide destino, relativamente aos bullets próprios desse slide — 'depois' (por omissão) para não alterar o comportamento já testado dos outros usos. */
  posicao?: 'antes' | 'depois'
}

/** Substitui `texto`/`descricao` do bullet quando a condição resolve "sim" — ex.: um protocolo especial muda o que fica escrito, sem duplicar o bullet nem esconder/mostrar um segundo. */
export interface TextoAlternativoBullet {
  condicao: ReferenciaCondicao
  texto: string
  descricao?: string
}

export interface Bullet {
  /**
   * Identificador estável, derivado do texto original uma única vez (`atribuirIdsBullets`) e
   * depois disso fixo para sempre — mesmo que `texto` seja editado mais tarde, ou o bullet mude
   * de posição/slide. Usado por `DestaqueBulletCampo` para associar um campo a "aquele bullet",
   * nunca a uma posição numérica (que pode mudar por reordenação ou por bullets condicionais).
   */
  id?: string
  texto: string
  descricao?: string
  condicao?: ReferenciaCondicao
  slideAlternativo?: SlideAlternativo
  textoAlternativo?: TextoAlternativoBullet
  seccao?: string
  /** Nota solta a mostrar antes deste bullet, sem número próprio — não pertence a este nem ao bullet anterior. */
  notaAntes?: string
}

/**
 * Associação (por guião) entre um campo da Reunião e o bullet a que pertence — definida na
 * Reunião normal, usada só no modo apresentação: sem linha para um campo, esse campo aparece
 * sempre; com linha, só aparece enquanto o bullet `bulletId` estiver em destaque. Existe para
 * reduzir quantos campos aparecem ao mesmo tempo no painel lateral da apresentação (um ecrã de
 * tablet só cabe tantos sem sair dos limites). Por guião, não por jogo — definir ou alterar uma
 * vez aplica-se a todos os jogos desse desporto, já criados ou futuros (pedido explícito: sem
 * isto, era preciso repetir a mesma configuração em cada jogo novo).
 */
export interface DestaqueBulletCampo {
  id: string
  guiaoId: string
  campoId: string
  bulletId: string
}

/** `bullet.texto`/`bullet.descricao`, trocados pelo `textoAlternativo` quando a condição resolver "sim" — usado ao resolver os slides, para a UI nunca ter de saber que a troca existe. */
export function textoResolvidoBullet(bullet: Bullet, condicoesJogo: CondicaoJogo[]): { texto: string; descricao?: string } {
  if (bullet.textoAlternativo && avaliarCondicao(bullet.textoAlternativo.condicao, condicoesJogo) === 'sim') {
    return { texto: bullet.textoAlternativo.texto, descricao: bullet.textoAlternativo.descricao }
  }
  return { texto: bullet.texto, descricao: bullet.descricao }
}

export interface OrdemAlternativaSlide {
  condicao: ReferenciaCondicao
  ordem: number
  nota?: string
}

export interface PessoaSlide {
  etiqueta: string
  descricao?: string
  obrigatorio?: boolean
  multiplo?: boolean
  /** Id de um `Campo` de presença (algures no guião) cujo(s) nome(s) capturado(s) substituem o texto estático. */
  campoOrigem?: string
  /**
   * Como `campoOrigem`, mas combinando os nomes de vários campos de presença numa só linha (ex.:
   * árbitro principal + 4.º árbitro) — cada um só entra se estiver marcado Presente com nome, tal
   * como já acontece com `campoOrigem`. Usar em vez de `campoOrigem`, não junto.
   */
  camposOrigem?: string[]
  /**
   * Texto a mostrar em vez do nome quando a condição do campo de origem resolve a "não" (ex.:
   * "Garantido pelas equipas médicas dos clubes") — evita mostrar um nome já capturado antes de a
   * condição ter sido respondida "não", que deixou de fazer sentido. Só relevante com `campoOrigem`
   * cujo `Campo` tenha `condicao`; sem `textoQuandoNao`, cai na etiqueta por omissão como sempre.
   */
  textoQuandoNao?: string
}

export interface Slide {
  id?: string
  ordem: number
  tema: string
  tipo?: 'apenas-dados'
  pessoa?: PessoaSlide
  condicao?: ReferenciaCondicao
  /** Quando definido, o slide só aparece em jogos de uma destas competições — ver `aplicavelACompeticao` em `domain/desporto.ts`. */
  competicoes?: string[]
  ordemAlternativa?: OrdemAlternativaSlide
  avisoDestacado?: string
  bullets: Bullet[]
  campos: ReferenciaCampo[]
}

export interface Guiao {
  id: string
  nome: string
  desportoId: string
  slides: Slide[]
}

/**
 * Dá um id a todos os slides que ainda não têm (derivado do tema) — sem
 * isto, um bullet não consegue migrar de forma fiável para um slide que
 * nunca precisou de ser referenciado por id até agora.
 */
export function atribuirIdsSlides(slides: Slide[]): Slide[] {
  const idsUsados = new Set(slides.filter((s) => s.id).map((s) => s.id!))
  return slides.map((slide) => {
    if (slide.id) return slide
    const base = slugificar(slide.tema) || 'slide'
    let id = base
    let sufixo = 2
    while (idsUsados.has(id)) {
      id = `${base}-${sufixo}`
      sufixo += 1
    }
    idsUsados.add(id)
    return { ...slide, id }
  })
}

/**
 * Dá um id a todos os bullets que ainda não têm (derivado do texto atual, no momento em que é
 * atribuído — nunca recalculado depois disso, mesmo que o texto mude mais tarde). Únicos em todo
 * o guião, não só dentro do slide — um bullet pode migrar de slide (`slideAlternativo`), por isso
 * `DestaqueBulletCampo.bulletId` nunca precisa de saber em que slide o bullet está agora.
 */
export function atribuirIdsBullets(slides: Slide[]): Slide[] {
  const idsUsados = new Set(slides.flatMap((s) => s.bullets.filter((b) => b.id).map((b) => b.id!)))
  return slides.map((slide) => ({
    ...slide,
    bullets: slide.bullets.map((bullet) => {
      if (bullet.id) return bullet
      const base = slugificar(bullet.texto) || 'bullet'
      let id = base
      let sufixo = 2
      while (idsUsados.has(id)) {
        id = `${base}-${sufixo}`
        sufixo += 1
      }
      idsUsados.add(id)
      return { ...bullet, id }
    }),
  }))
}

function formatarNomes(
  nomes: { equipa?: 'visitada' | 'visitante'; nome: string }[],
  nomeEquipaVisitada: string,
  nomeEquipaVisitante: string,
): string {
  return nomes
    .map((n) => (n.equipa ? `${n.equipa === 'visitada' ? nomeEquipaVisitada : nomeEquipaVisitante}: ${n.nome}` : n.nome))
    .join(' · ')
}

/**
 * Texto a mostrar por baixo do tema de um slide com `pessoa` — nome(s) já capturado(s) no(s) campo(s)
 * de origem, ou a etiqueta por omissão enquanto não há nome nenhum. Quando o campo de origem tem
 * `condicao` e esta resolve a "não", ignora qualquer nome já capturado (deixou de se aplicar) e usa
 * `pessoa.textoQuandoNao` em vez disso, se definido — só se aplica com `campoOrigem` (singular).
 */
export function textoPessoa(
  guiao: Guiao,
  slide: Slide,
  bibliotecaCampos: readonly Campo[],
  valoresCampos: readonly ValorCampo[],
  condicoesJogo: CondicaoJogo[],
  nomeEquipaVisitada: string,
  nomeEquipaVisitante: string,
): string {
  const pessoa = slide.pessoa!

  if (pessoa.camposOrigem) {
    const nomes = pessoa.camposOrigem
      .map((id) => encontrarCampoPorId(guiao, id, bibliotecaCampos))
      .filter((c): c is Campo => !!c)
      .flatMap((campo) => nomesCapturados(campo, valoresCampos))
    if (nomes.length > 0) return formatarNomes(nomes, nomeEquipaVisitada, nomeEquipaVisitante)
    return `${pessoa.etiqueta}${pessoa.multiplo ? ' (várias pessoas)' : ''}${pessoa.obrigatorio ? ' · obrigatório' : ''}`
  }

  const campoOrigem = pessoa.campoOrigem ? encontrarCampoPorId(guiao, pessoa.campoOrigem, bibliotecaCampos) : undefined
  const condicaoNao = !!campoOrigem && avaliarCondicao(campoOrigem.condicao, condicoesJogo) === 'nao'
  const nomes = campoOrigem && !condicaoNao ? nomesCapturados(campoOrigem, valoresCampos) : []
  if (nomes.length > 0) return formatarNomes(nomes, nomeEquipaVisitada, nomeEquipaVisitante)
  if (condicaoNao && pessoa.textoQuandoNao) return pessoa.textoQuandoNao
  return `${pessoa.etiqueta}${pessoa.multiplo ? ' (várias pessoas)' : ''}${pessoa.obrigatorio ? ' · obrigatório' : ''}`
}
