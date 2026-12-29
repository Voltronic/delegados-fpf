import { avaliarCondicao } from './condicaoJogo'
import { resolverCampo } from './campo'
import type { Campo, ValorCampo } from './campo'
import { aplicavelACompeticao } from './desporto'
import type { ItemVerificacao } from './desporto'
import { textoResolvidoBullet } from './guiao'
import type { Bullet, Guiao, Slide } from './guiao'
import type { CondicaoJogo } from './jogo'

export interface SlideResolvido {
  slide: Slide
  bullets: Bullet[]
  /** `slide.campos` (referências) já resolvidos contra a biblioteca partilhada — refs sem correspondência ficam de fora. */
  campos: Campo[]
  ordemFinal: number
}

/**
 * Ids únicos de todas as condições referenciadas em qualquer slide, bullet ou campo do guião —
 * e, quando fornecido, também no catálogo de verificações do desporto (ex.: "Existe Observador",
 * que só condiciona uma verificação, não aparece em slide/bullet nenhum do guião).
 */
export function condicoesReferenciadas(guiao: Guiao, catalogoVerificacoes: ItemVerificacao[] = []): string[] {
  const ids = new Set<string>()
  for (const slide of guiao.slides) {
    if (slide.condicao) ids.add(slide.condicao.id)
    if (slide.notaCondicao) ids.add(slide.notaCondicao)
    if (slide.ordemAlternativa) ids.add(slide.ordemAlternativa.condicao.id)
    for (const bullet of slide.bullets) {
      if (bullet.condicao) ids.add(bullet.condicao.id)
      if (bullet.slideAlternativo) ids.add(bullet.slideAlternativo.condicao.id)
      if (bullet.textoAlternativo) ids.add(bullet.textoAlternativo.condicao.id)
      if (bullet.fraseAdicionalQuandoSim) ids.add(bullet.fraseAdicionalQuandoSim.condicao.id)
    }
    for (const campo of slide.campos) {
      if (campo.condicao) ids.add(campo.condicao.id)
    }
  }
  for (const item of catalogoVerificacoes) {
    if (item.condicao) ids.add(item.condicao.id)
    if (item.etiquetaAlternativa) ids.add(item.etiquetaAlternativa.condicao.id)
  }
  return [...ids]
}

/**
 * Um slide sem `ordemAlternativa` usa `condicao` como visibilidade simples
 * (escondido só quando resolve a "não" — indeterminado nunca esconde). Um
 * slide COM `ordemAlternativa` nunca desaparece — `condicao` deixa de ser
 * visibilidade e passa a só decidir qual das duas posições usar; a posição
 * por omissão (`slide.ordem`) vale sempre que a alternativa não resolver a
 * "sim" (inclui "não" e "indeterminado").
 *
 * Os bullets de TODOS os slides são avaliados para migração, incluindo os
 * de slides que ficaram escondidos — é assim que as perguntas da Força
 * Policial chegam ao Gestor de Segurança quando não há policiamento.
 *
 * `competicoes` (quando definido num slide) é sempre um corte definitivo — ao contrário de
 * `condicao`, a competição do jogo já é conhecida desde a criação, não há "indeterminado" a
 * respeitar (regra 7 não se aplica aqui, não é uma pergunta ainda por confirmar).
 */
export function resolverSlides(
  guiao: Guiao,
  condicoesJogo: CondicaoJogo[],
  bibliotecaCampos: readonly Campo[],
  competicaoId: string,
  valoresCampos: readonly ValorCampo[] = [],
): SlideResolvido[] {
  const porId = new Map(guiao.slides.filter((s): s is Slide & { id: string } => s.id !== undefined).map((s) => [s.id, s]))

  const visiveis = guiao.slides.filter((slide) => {
    if (!aplicavelACompeticao(slide, competicaoId)) return false
    if (slide.notaCondicao && !condicoesJogo.find((c) => c.condicaoId === slide.notaCondicao)?.texto?.trim()) return false
    if (slide.ordemAlternativa) return true
    return avaliarCondicao(slide.condicao, condicoesJogo) !== 'nao'
  })
  const setVisiveis = new Set(visiveis)
  const idsVisiveis = new Set(visiveis.filter((s): s is Slide & { id: string } => s.id !== undefined).map((s) => s.id))

  const bulletsAntesPorSlide = new Map<Slide, Bullet[]>(visiveis.map((s) => [s, []]))
  const bulletsPropiosPorSlide = new Map<Slide, Bullet[]>(visiveis.map((s) => [s, []]))
  const bulletsDepoisPorSlide = new Map<Slide, Bullet[]>(visiveis.map((s) => [s, []]))

  // Três passagens: bullets próprios primeiro (por slide, na ordem do guião), depois os
  // migrados — cada um antes ou depois dos próprios, consoante `slideAlternativo.posicao`
  // (por omissão 'depois'). Só a posição relativa aos bullets próprios é controlada; entre
  // migrados da mesma posição, mantém-se a ordem dos slides de origem no guião.
  for (const origem of guiao.slides) {
    for (const bullet of origem.bullets) {
      if (avaliarCondicao(bullet.condicao, condicoesJogo) === 'nao') continue
      const migra = bullet.slideAlternativo && avaliarCondicao(bullet.slideAlternativo.condicao, condicoesJogo) === 'sim'
      if (!migra && setVisiveis.has(origem)) bulletsPropiosPorSlide.get(origem)?.push(bullet)
    }
  }
  for (const origem of guiao.slides) {
    for (const bullet of origem.bullets) {
      if (avaliarCondicao(bullet.condicao, condicoesJogo) === 'nao') continue
      const migra = bullet.slideAlternativo && avaliarCondicao(bullet.slideAlternativo.condicao, condicoesJogo) === 'sim'
      if (!migra) continue
      const destino = porId.get(bullet.slideAlternativo!.slide)
      const alvo = destino && idsVisiveis.has(destino.id) ? destino : setVisiveis.has(origem) ? origem : undefined
      if (!alvo) continue
      const mapa = bullet.slideAlternativo!.posicao === 'antes' ? bulletsAntesPorSlide : bulletsDepoisPorSlide
      mapa.get(alvo)?.push(bullet)
    }
  }

  const resolvidos: SlideResolvido[] = visiveis.map((slide) => {
    const usaAlternativa = slide.ordemAlternativa && avaliarCondicao(slide.ordemAlternativa.condicao, condicoesJogo) === 'sim'
    return {
      slide,
      bullets: [
        ...(bulletsAntesPorSlide.get(slide) ?? []),
        ...(bulletsPropiosPorSlide.get(slide) ?? []),
        ...(bulletsDepoisPorSlide.get(slide) ?? []),
      ].map((bullet) => ({ ...bullet, ...textoResolvidoBullet(bullet, condicoesJogo, valoresCampos) })),
      campos: slide.campos
        .flatMap((ref) => resolverCampo(ref, bibliotecaCampos) ?? [])
        .filter((campo) => avaliarCondicao(campo.condicao, condicoesJogo) !== 'nao'),
      ordemFinal: usaAlternativa ? slide.ordemAlternativa!.ordem : slide.ordem,
    }
  })

  return resolvidos.sort((a, b) => a.ordemFinal - b.ordemFinal)
}
