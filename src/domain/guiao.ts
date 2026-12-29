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

/**
 * Substitui `texto`/`descricao` do bullet quando o campo `campoId` está marcado "N/A"
 * (`ValorCampo.estado === 'nao-aplicavel'`) neste jogo — mesma ideia de `TextoAlternativoBullet`,
 * mas a condição não é uma `CondicaoJogo` (sim/não derivado), é o próprio estado do campo. Ex.:
 * "Relembrar minutos da identificação e formação no túnel" passa a só falar de formação quando
 * "Minutos para identificação" é N/A — pedido do utilizador: "deve desaparecer do bullet quando
 * seleciono N/A". Avaliadas por ordem, a primeira cujo campo esteja N/A vence; nenhuma corresponder
 * mantém `bullet.texto`/`descricao` normais.
 */
export interface TextoQuandoNaoAplicavelBullet {
  campoId: string
  texto: string
  descricao?: string
}

/**
 * Substitui `texto`/`descricao` do bullet quando o campo de texto `campoId` já tem resposta neste
 * jogo (`estado: 'preenchido'` e texto não vazio) — o inverso de `TextoQuandoNaoAplicavelBullet`.
 * Sem resposta (campo por preencher, só sugerido a partir da ficha da equipa, ou em branco), o
 * bullet fica exatamente como está em `texto`/`descricao`. Só para campos `tipo: 'texto'`. Ex.:
 * "Alteração de ordem pública, equipa de arbitragem?" passa à pergunta completa, sem a descrição
 * de sugestões, quando a resposta já foi recolhida no pré-jogo e só falta confirmá-la.
 */
export interface TextoQuandoPreenchidoBullet {
  campoId: string
  texto: string
  descricao?: string
}

/**
 * Acrescenta `frase` ao fim do `texto` já resolvido do bullet (depois de `textosQuandoNaoAplicavel`/
 * `textoAlternativo`, nunca em vez deles) quando a condição resolve "sim" — ao contrário dos dois
 * anteriores (que TROCAM o texto), este ACRESCENTA, sempre com um espaço a separar, tal e qual
 * `frase` estiver escrita (nunca acrescenta pontuação nenhuma por conta própria). Ex.: `frase:
 * "(e Pausas Hidratação)"`, só quando o jogo tem pausas para hidratação.
 */
export interface FraseAdicionalBullet {
  condicao: ReferenciaCondicao
  frase: string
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
  textosQuandoNaoAplicavel?: TextoQuandoNaoAplicavelBullet[]
  textoQuandoPreenchido?: TextoQuandoPreenchidoBullet
  fraseAdicionalQuandoSim?: FraseAdicionalBullet
  seccao?: string
  /** Nota solta a mostrar antes deste bullet, sem número próprio — não pertence a este nem ao bullet anterior. */
  notaAntes?: string
  /**
   * Campos do slide (`Slide.campos`) a mostrar logo a seguir a este bullet, em vez de no
   * painel/coluna normal de campos — só relevante em modo de apresentação (`ModoApresentacao.tsx`;
   * a Reunião normal, `EcraReuniao.tsx`, continua a mostrar estes campos na sua caixa habitual, sem
   * ligar a isto). Existe para associar campos de contexto (ex.: jornada, competição) ao bullet a
   * que pertencem, em vez de ficarem todos juntos e sem relação visível com o resto do slide.
   */
  camposApos?: CampoInlineBullet[]
}

/** Um campo referenciado em `Bullet.camposApos` — ver aí. */
export interface CampoInlineBullet {
  campoId: string
  /** Ocupa a largura toda da grelha do modo de apresentação em vez de só 1 coluna — para campos de texto livre mais longos (ex.: curiosidade), que ficam espremidos numa coluna estreita. */
  larga?: boolean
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

/**
 * `bullet.texto`/`bullet.descricao`, trocados pelo `textoAlternativo` quando a condição resolver
 * "sim", ou pelo primeiro `textosQuandoNaoAplicavel` cujo campo esteja marcado N/A neste jogo
 * (`ValorCampo.estado === 'nao-aplicavel'`) — usado ao resolver os slides, para a UI nunca ter de
 * saber que a troca existe. `textosQuandoNaoAplicavel` vem primeiro: um campo N/A é um facto já
 * confirmado sobre este jogo, mais específico do que uma `CondicaoJogo` genérica. Depois
 * `textoQuandoPreenchido` (campo de texto já respondido), e só a seguir `textoAlternativo`. Por fim,
 * `fraseAdicionalQuandoSim` ACRESCENTA ao texto já resolvido (nunca troca) quando a sua condição
 * resolver "sim" — pode combinar-se com qualquer um dos dois de cima.
 */
export function textoResolvidoBullet(
  bullet: Bullet,
  condicoesJogo: CondicaoJogo[],
  valoresCampos: readonly ValorCampo[] = [],
): { texto: string; descricao?: string } {
  const naoAplicavel = bullet.textosQuandoNaoAplicavel?.find((t) =>
    valoresCampos.some((v) => v.campoId === t.campoId && v.equipa === undefined && v.estado === 'nao-aplicavel'),
  )
  const preenchido =
    bullet.textoQuandoPreenchido &&
    valoresCampos.some(
      (v) =>
        v.campoId === bullet.textoQuandoPreenchido!.campoId &&
        v.equipa === undefined &&
        v.estado === 'preenchido' &&
        typeof v.valor === 'string' &&
        v.valor.trim() !== '',
    )
      ? bullet.textoQuandoPreenchido
      : undefined
  const resolvido = naoAplicavel
    ? { texto: naoAplicavel.texto, descricao: naoAplicavel.descricao }
    : preenchido
      ? { texto: preenchido.texto, descricao: preenchido.descricao }
      : bullet.textoAlternativo && avaliarCondicao(bullet.textoAlternativo.condicao, condicoesJogo) === 'sim'
        ? { texto: bullet.textoAlternativo.texto, descricao: bullet.textoAlternativo.descricao }
        : { texto: bullet.texto, descricao: bullet.descricao }

  if (bullet.fraseAdicionalQuandoSim && avaliarCondicao(bullet.fraseAdicionalQuandoSim.condicao, condicoesJogo) === 'sim') {
    return { ...resolvido, texto: `${resolvido.texto.trim()} ${bullet.fraseAdicionalQuandoSim.frase}` }
  }
  return resolvido
}

export interface OrdemAlternativaSlide {
  condicao: ReferenciaCondicao
  ordem: number
  nota?: string
}

export interface PessoaSlide {
  etiqueta: string
  /**
   * Rótulo a mostrar antes do nome, uma vez capturado (ex.: "Nome do Comandante: João Silva") —
   * por omissão usa `etiqueta`. Existe para separar um texto de placeholder mais descritivo
   * ("Nome / responsável", mostrado enquanto ninguém está capturado) de um rótulo mais curto uma
   * vez preenchido ("Nome"), sem ter de repetir a parte "/ responsável" ao lado de um nome real.
   */
  etiquetaComNome?: string
  descricao?: string
  obrigatorio?: boolean
  multiplo?: boolean
  /** Id de um `Campo` de presença (algures no guião) cujo(s) nome(s) capturado(s) substituem o texto estático. */
  campoOrigem?: string
  /**
   * Como `campoOrigem`, mas combinando os nomes de vários campos de presença numa só linha (ex.:
   * árbitro principal + 4.º árbitro) — cada um só entra se estiver marcado Presente com nome, tal
   * como já acontece com `campoOrigem`. Usar em vez de `campoOrigem`, não junto. Cada entrada tem a
   * sua própria etiqueta (ex.: "Nome do árbitro" / "Nome do 4.º árbitro") — sem isto não há como
   * distinguir quem é quem quando os dois nomes aparecem juntos na mesma linha.
   */
  camposOrigem?: { campoId: string; etiqueta: string }[]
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
  /** Nota solta a mostrar depois do último bullet do slide — mesma ideia de `Bullet.notaAntes`, mas para o fim do slide em vez do início de um bullet específico. */
  notaFinal?: string
  /**
   * Id de uma `Condicao` com `capturaTexto` — mostra o texto livre capturado (`CondicaoJogo.texto`)
   * como conteúdo principal do slide, ao estilo de `avisoDestacado`. Ao contrário de qualquer outra
   * visibilidade de slide (que por omissão fica visível até resolver "não" — nunca esconder em
   * silêncio, regra 7 do CLAUDE.md), um slide com `notaCondicao` fica ESCONDIDO por omissão: só
   * aparece quando o texto capturado não estiver vazio — pedido do utilizador: "só deve aparecer se
   * for definida uma nota introdutória, caso contrário não aparece". Faz sentido só aqui porque o
   * conteúdo do slide É o texto — sem ele não há nada para mostrar, ao contrário de um slide
   * condicional normal (que já tem bullets/campos próprios, só a pergunta é que decide se mostra).
   */
  notaCondicao?: string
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

/** Um nome já capturado, junto do rótulo que o identifica — nome do clube (pessoa por-equipa) ou o rótulo da própria pessoa/campo de origem. `undefined` só quando não há ambiguidade nenhuma a resolver (nunca acontece hoje, mas o tipo fica preparado). */
export interface SegmentoNomePessoa {
  etiqueta?: string
  nome: string
}

function segmentosDeNomes(
  nomes: { equipa?: 'visitada' | 'visitante'; nome: string }[],
  etiquetaSemEquipa: string | undefined,
  nomeEquipaVisitada: string,
  nomeEquipaVisitante: string,
): SegmentoNomePessoa[] {
  return nomes.map((n) => ({
    etiqueta: n.equipa ? (n.equipa === 'visitada' ? nomeEquipaVisitada : nomeEquipaVisitante) : etiquetaSemEquipa,
    nome: n.nome,
  }))
}

/**
 * Como `nomesCapturados` (`domain/campo.ts`), mas quem foi marcado "Ausente" também aparece —
 * `nome: 'Ausente'` em vez de ficar de fora em silêncio (pedido do utilizador: "quando um clube
 * não tem diretor de comunicação, em vez de aparecer o nome, deve dizer Ausente" — o mesmo pedido
 * cobre o Diretor de Campo e o Gestor de Segurança da equipa visitada). Quem ainda não respondeu
 * continua de fora, tal como sempre — nunca presumir uma resposta que não foi dada (regra 7).
 *
 * Exceção pedida pelo utilizador: o Gestor de Segurança da equipa visitante nunca aparece aqui,
 * presente ou ausente — não é responsabilidade da equipa visitante.
 *
 * Só usada em `segmentosPessoaApresentacao` — pedido explícito do utilizador, "tudo isto era
 * apenas em modo de apresentação": a Reunião normal (`textoPessoa`/`segmentosPessoa`,
 * `EcraReuniao.tsx`) continua a usar `nomesCapturados` normal, sem "Ausente" nenhum e a mostrar as
 * duas equipas do Gestor de Segurança — só o modo de apresentação (`ModoApresentacao.tsx`) é que
 * usa esta versão.
 */
function nomesOuAusentes(campo: Campo, valoresCampos: readonly ValorCampo[]): { equipa?: 'visitada' | 'visitante'; nome: string }[] {
  if (campo.ambito === 'por-equipa') {
    return (['visitada', 'visitante'] as const).flatMap((equipa) => {
      if (campo.id === 'gestor-seguranca' && equipa === 'visitante') return []
      const v = valoresCampos.find((c) => c.campoId === campo.id && c.equipa === equipa)
      if (v?.valor === true && v.nome) return [{ equipa, nome: v.nome }]
      if (v?.valor === false) return [{ equipa, nome: 'Ausente' }]
      return []
    })
  }
  const v = valoresCampos.find((c) => c.campoId === campo.id && c.equipa === undefined)
  if (v?.valor === true && v.nome) return [{ nome: v.nome }]
  if (v?.valor === false) return [{ nome: 'Ausente' }]
  return []
}

function segmentosPessoaComResolucao(
  guiao: Guiao,
  slide: Slide,
  bibliotecaCampos: readonly Campo[],
  valoresCampos: readonly ValorCampo[],
  condicoesJogo: CondicaoJogo[],
  nomeEquipaVisitada: string,
  nomeEquipaVisitante: string,
  resolverNomes: (campo: Campo, valoresCampos: readonly ValorCampo[]) => { equipa?: 'visitada' | 'visitante'; nome: string }[],
): SegmentoNomePessoa[] {
  const pessoa = slide.pessoa!

  if (pessoa.camposOrigem) {
    return pessoa.camposOrigem.flatMap(({ campoId, etiqueta }) => {
      const campo = encontrarCampoPorId(guiao, campoId, bibliotecaCampos)
      return campo ? segmentosDeNomes(nomesCapturados(campo, valoresCampos), etiqueta, nomeEquipaVisitada, nomeEquipaVisitante) : []
    })
  }

  const campoOrigem = pessoa.campoOrigem ? encontrarCampoPorId(guiao, pessoa.campoOrigem, bibliotecaCampos) : undefined
  const condicaoNao = !!campoOrigem && avaliarCondicao(campoOrigem.condicao, condicoesJogo) === 'nao'
  const nomes = campoOrigem && !condicaoNao ? resolverNomes(campoOrigem, valoresCampos) : []
  return segmentosDeNomes(nomes, pessoa.etiquetaComNome ?? pessoa.etiqueta, nomeEquipaVisitada, nomeEquipaVisitante)
}

/**
 * Como `textoPessoa`, mas devolve os nomes já separados do rótulo que os identifica — para o modo
 * Apresentação poder pôr só o nome a negrito, nunca o rótulo. `[]` quando ainda não há nome nenhum
 * capturado (nesse caso o chamador usa `textoPessoa` para o texto de placeholder/`textoQuandoNao`).
 */
export function segmentosPessoa(
  guiao: Guiao,
  slide: Slide,
  bibliotecaCampos: readonly Campo[],
  valoresCampos: readonly ValorCampo[],
  condicoesJogo: CondicaoJogo[],
  nomeEquipaVisitada: string,
  nomeEquipaVisitante: string,
): SegmentoNomePessoa[] {
  return segmentosPessoaComResolucao(
    guiao,
    slide,
    bibliotecaCampos,
    valoresCampos,
    condicoesJogo,
    nomeEquipaVisitada,
    nomeEquipaVisitante,
    nomesCapturados,
  )
}

/**
 * Como `segmentosPessoa`, mas só para o modo de apresentação (`ModoApresentacao.tsx`) — pedido
 * explícito do utilizador, "tudo isto era apenas em modo de apresentação": quem foi marcado
 * "Ausente" aparece como tal (`nomesOuAusentes`, em vez de ficar de fora em silêncio), e o Gestor
 * de Segurança da equipa visitante nunca aparece — mas só aqui, nunca na Reunião normal
 * (`textoPessoa`/`segmentosPessoa`, `EcraReuniao.tsx`, que continuam sem isto).
 */
export function segmentosPessoaApresentacao(
  guiao: Guiao,
  slide: Slide,
  bibliotecaCampos: readonly Campo[],
  valoresCampos: readonly ValorCampo[],
  condicoesJogo: CondicaoJogo[],
  nomeEquipaVisitada: string,
  nomeEquipaVisitante: string,
): SegmentoNomePessoa[] {
  return segmentosPessoaComResolucao(
    guiao,
    slide,
    bibliotecaCampos,
    valoresCampos,
    condicoesJogo,
    nomeEquipaVisitada,
    nomeEquipaVisitante,
    nomesOuAusentes,
  )
}

/**
 * Texto a mostrar por baixo do tema de um slide com `pessoa` — nome(s) já capturado(s) no(s) campo(s)
 * de origem, cada um com o respetivo rótulo (`segmentosPessoa`), ou a etiqueta por omissão enquanto
 * não há nome nenhum. Quando o campo de origem tem `condicao` e esta resolve a "não", ignora
 * qualquer nome já capturado (deixou de se aplicar) e usa `pessoa.textoQuandoNao` em vez disso, se
 * definido — só se aplica com `campoOrigem` (singular).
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
  const segmentos = segmentosPessoa(guiao, slide, bibliotecaCampos, valoresCampos, condicoesJogo, nomeEquipaVisitada, nomeEquipaVisitante)
  if (segmentos.length > 0) return segmentos.map((s) => (s.etiqueta ? `${s.etiqueta}: ${s.nome}` : s.nome)).join(' · ')

  if (!pessoa.camposOrigem && pessoa.campoOrigem) {
    const campoOrigem = encontrarCampoPorId(guiao, pessoa.campoOrigem, bibliotecaCampos)
    const condicaoNao = !!campoOrigem && avaliarCondicao(campoOrigem.condicao, condicoesJogo) === 'nao'
    if (condicaoNao && pessoa.textoQuandoNao) return pessoa.textoQuandoNao
  }
  return `${pessoa.etiqueta}${pessoa.multiplo ? ' (várias pessoas)' : ''}${pessoa.obrigatorio ? ' · obrigatório' : ''}`
}
