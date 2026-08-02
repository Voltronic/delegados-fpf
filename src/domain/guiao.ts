import type { Campo } from './campo'
import type { ReferenciaCondicao } from './condicao'
import { slugificar } from './formatacao'

/** Procura um `Campo` pelo id em todos os slides do guião (o campo pode estar em qualquer slide, tipicamente "Dados do jogo"). */
export function encontrarCampoPorId(guiao: Guiao, campoId: string): Campo | undefined {
  for (const slide of guiao.slides) {
    const campo = slide.campos.find((c) => c.id === campoId)
    if (campo) return campo
  }
  return undefined
}

export interface SlideAlternativo {
  condicao: ReferenciaCondicao
  slide: string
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
  campos: Campo[]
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
