import type { Campo, ReferenciaCampo } from './campo'
import { resolverCampo } from './campo'
import type { ReferenciaCondicao } from './condicao'
import { slugificar } from './formatacao'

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

export interface Bullet {
  texto: string
  descricao?: string
  condicao?: ReferenciaCondicao
  slideAlternativo?: SlideAlternativo
  seccao?: string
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
}

export interface Slide {
  id?: string
  ordem: number
  tema: string
  tipo?: 'apenas-dados'
  pessoa?: PessoaSlide
  condicao?: ReferenciaCondicao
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
