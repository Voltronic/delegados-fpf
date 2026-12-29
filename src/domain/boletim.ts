export type EscalaQualitativa = 'excelente' | 'bom' | 'satisfatorio' | 'insatisfatorio'

/** Rótulos fixos da escala qualitativa do BOJ — vocabulário do próprio relatório, não configurável por seed (como `ROTULOS_NAO_APLICAVEL` em `domain/campo.ts`). */
export const ROTULOS_ESCALA_QUALITATIVA: Record<EscalaQualitativa, string> = {
  excelente: 'Excelente',
  bom: 'Bom',
  satisfatorio: 'Satisfatório',
  insatisfatorio: 'Insatisfatório',
}

/**
 * Numera as linhas de um bloco de relatório (BOJ ou RO) — cada bloco é uma lista fechada de factos,
 * por isso a numeração recomeça sempre em 1 a cada bloco, nunca corrida ao longo do documento
 * inteiro (pedido do utilizador). Calculado aqui, no momento de compor o documento/pré-visualização
 * final — nunca guardado dentro do texto editável da secção (`SeccaoTextoRelatorio.texto`), para a
 * numeração nunca desalinhar quando o delegado acrescenta, apaga ou reordena uma linha a meio da
 * edição no wizard. Partilhado entre `geracaoBoj.ts` e `geracaoRo.ts`.
 */
export function numerarBloco(texto: string): string {
  const linhas = texto.split('\n').filter((linha) => linha.trim() !== '')
  return linhas.map((linha, indice) => `${indice + 1}. ${linha}`).join('\n')
}

export interface CabecalhoBoj {
  id: string
  etiqueta: string
  momento?: 'pre' | 'jogo' | 'pos'
}

/**
 * Um campo referenciado por uma secção do BOJ (`SeccaoTextoLivre.camposReferenciados`,
 * `SeccaoAgregada.camposReferenciados`) — cada entrada é um id de `Campo` (etiqueta e valor inteiro,
 * como sempre) ou, para um campo composto com vários sub-valores relevantes por si só (ex.:
 * Assistência total vs. de adeptos visitantes), uma `ReferenciaPlaceholder` com `subCampo` — cada uma
 * vira a sua própria linha, com `etiqueta` a sobrepor a etiqueta do `Campo` quando o rótulo tem de
 * ser outro (nunca duas linhas "Assistência: …", uma delas tem de dizer "de Adeptos Visitantes").
 * `apenasSeSim`/`apenasSeNao` (campos com noção de resposta positiva/negativa — `sim-nao`, ou
 * qualquer composto com `estado` tipo `'sim'|'entregue'|'enviado'|'ocorreu'|'bem'|'obtido'` vs.
 * `'nao'|'nao-entregue'|...`) omitem a linha consoante o sentido da resposta — ex.: "Iluminação" só
 * interessa ao BOJ quando foi mesmo ligada (`apenasSeSim`), "Pedir troféu" só quando NÃO foi
 * entregue (`apenasSeNao`) — "Não" ou "Entregue" (conforme o caso) não são factos a reportar
 * (pedido do utilizador). `competicoes`, à semelhança de `TemplateOutrosComentariosBoj.competicoes`, omite
 * a linha fora das competições listadas (`aplicavelACompeticao`) — sem isto, não há como restringir
 * um campo universal (ex.: "Pedir troféu", condicionado só pelo MVP, nunca por competição) a um
 * subconjunto de competições dentro do BOJ. `equipa` escolhe, para um campo com `ambito: 'por-equipa'`,
 * de que equipa vem o valor (default `'visitada'`, a equipa que o delegado observa — só a organização
 * da equipa visitante nunca é avaliada pelo delegado, por isso a maioria dos campos por-equipa nem
 * chega a precisar disto; existe para o raro caso de um bloco querer especificamente o lado visitante).
 * `verEm`, dentro das competições listadas, troca a linha inteira por um apontador `"etiqueta: Ver
 * {bloco}"` em vez do valor — usado quando a mesma informação já aparece, por inteiro, noutro bloco
 * (ex.: o template numerado de Outros Comentários da Liga 3) e não faz sentido duplicá-la; fora dessas
 * competições o campo gera a linha normalmente. `verEm.competicoes` omitido aplica-se a TODAS as
 * competições (ex.: "Diretor de Comunicação" em "Organização da imprensa", que agora aponta sempre
 * para "Outros comentários" — campo fixo universal, ver `ConfiguracaoBoj.outrosComentarios.camposFixos`).
 * `excluirCompeticoes` é o inverso de `competicoes` — omite a linha SÓ dentro das competições listadas,
 * mostra em todas as outras; usado pelos campos fixos de "Outros comentários" quando uma competição
 * específica já mostra o mesmo dado através do seu próprio template numerado (ex.: "Diretor de
 * Comunicação" fica de fora dos campos fixos da Liga 3/BPI, que já o têm em "1. Presenças").
 */
/**
 * Uma condição referenciada por `SeccaoTextoLivre.condicoesReferenciadas`/
 * `ItemNumeradoBoj.condicoesReferenciadas` — uma linha "etiqueta: Sim/Não" a partir do estado de uma
 * `CondicaoJogo` (`domain/condicaoJogo.ts`), omitida enquanto a condição não estiver respondida,
 * nunca "Sim"/"Não" adivinhado. `verEm`, à semelhança de `ReferenciaCampoBoj.verEm`, troca a linha por
 * um apontador "etiqueta: Ver {bloco}" dentro das competições listadas (omitido = todas) — usado
 * quando a mesma condição já aparece por inteiro no template numerado de "Outros comentários" dessa
 * competição (ex.: "Protocolo multibolas", repetido em "Preparação do jogo" e no item "Multibolas" da
 * Liga BPI). `comNomes` troca "Sim"/"Não" pelos nomes capturados na condição (`CondicaoJogo.nomes`,
 * só quando `Condicao.capturaNomes` — ex.: "Presença relevante a referir", `domain/condicao.ts`) —
 * omitida se "sim" mas sem nenhum nome, tal como um campo sem valor.
 */
export interface ReferenciaCondicaoBoj {
  condicaoId: string
  etiqueta: string
  verEm?: { competicoes?: string[]; bloco: string }
  comNomes?: boolean
}

export type ReferenciaCampoBoj =
  | string
  | (ReferenciaPlaceholder & {
      etiqueta?: string
      apenasSeSim?: boolean
      apenasSeNao?: boolean
      competicoes?: string[]
      excluirCompeticoes?: string[]
      equipa?: 'visitada' | 'visitante'
      verEm?: { competicoes?: string[]; bloco: string }
    })

/**
 * Fonte automática de uma secção qualitativa (decisão 2 — "Condições do Relvado/Piso" e
 * "Condições do Estádio/Pavilhão") — agrega o que já foi registado noutro sítio, nunca pede uma
 * resposta nova. `verificacaoPorPapel` procura o item do catálogo de verificações do desporto com
 * esse `ItemVerificacao.papel` — nunca por id fixo (o id varia por desporto: `relvado` no futebol,
 * `pavimento` no futsal, `areia` no futebol de praia — regra 4 do `CLAUDE.md`, nada de ramificar por
 * desporto). `verificacoesRestantes` agrega todas as verificações do jogo NÃO reclamadas por
 * nenhuma secção `verificacaoPorPapel` (usado por "Condições do Estádio/Pavilhão" — tudo o resto
 * além da superfície de jogo). `pontosValidar`/`registosBoj` agregam todos os registos do jogo
 * desse tipo, sem filtro nenhum — a secção existe precisamente para os juntar. `verificacoesPorItens`
 * agrega só os itens do catálogo com esses ids exatos (ex.: "Organização Comercial" — marcas
 * concorrentes, publicidade das competições — verificados na vistoria, não uma pergunta à parte);
 * esses itens ficam também excluídos de `verificacoesRestantes`, tal como os de `superficie-jogo`.
 * `sempreMostrar` (só em `verificacaoPorPapel`/`verificacoesPorItens`) mostra sempre uma linha com o
 * estado da verificação, esteja "OK" ou "Anomalia" — por omissão (`false`/omitido), só entra linha
 * quando há anomalia (comportamento de sempre). `rotuloOk` sobrepõe o texto usado quando está "OK"
 * (por omissão, `ROTULOS_ESCALA_QUALITATIVA.excelente`, "Excelente" — usado para estados de
 * qualidade, ex.: superfície de jogo); ex.: "Marcas concorrentes" é uma verificação de
 * presença/ausência, não de qualidade — `rotuloOk: 'Não'` faz a linha ler "Não" em vez de
 * "Excelente" quando não há marcas concorrentes. `camposReferenciados` insere, nesta posição exata
 * da lista, as linhas de `SeccaoAgregada.camposReferenciados` — permite intercalar campos entre
 * verificações "sempre visíveis" e verificações "só se anomalia" pela ordem que a secção pedir,
 * nunca todas as verificações primeiro e só depois os campos. `verEm` (só em `verificacaoPorPapel`),
 * dentro das competições listadas, troca a linha por um apontador "etiqueta: Ver {bloco}" em vez do
 * estado — mesmo mecanismo de `ReferenciaCampoBoj.verEm`, usado quando a mesma verificação já aparece
 * por inteiro no template numerado de "Outros comentários" dessa competição (ex.: "Relvado e
 * marcações", repetido no item "Relvado" da Liga Next Gen).
 */
export type OrigemAgregadaBoj =
  | { tipo: 'verificacaoPorPapel'; papel: 'superficie-jogo'; sempreMostrar?: boolean; rotuloOk?: string; verEm?: { competicoes: string[]; bloco: string } }
  | { tipo: 'verificacoesRestantes' }
  | { tipo: 'verificacoesPorItens'; itens: string[]; sempreMostrar?: boolean; rotuloOk?: string }
  | { tipo: 'pontosValidar' }
  | { tipo: 'registosBoj' }
  | { tipo: 'camposReferenciados' }

/**
 * Secção calculada a partir de `Verificacao`/`PontoValidar`/`RegistoBoj` (decisão 2) — mas pode
 * também intercalar linhas de `Campo` (`camposReferenciados`, resolvidas onde `alimentadoPor` tiver
 * uma entrada `{ tipo: 'camposReferenciados' }`), quando a secção precisa mesmo de ambos (ex.:
 * "Condições do Relvado/Piso": verificações da superfície + campos como "Rega"/"Piso FPF").
 */
export interface SeccaoAgregada {
  tipo: 'agregada'
  id: string
  titulo: string
  alimentadoPor: OrigemAgregadaBoj[]
  camposReferenciados?: ReferenciaCampoBoj[]
}

/**
 * Secção de texto livre — nenhum campo do BOJ tem `Campo`/pendente próprio (nem os "diretos" como
 * "Lotação Esgotada", nem os agregados): tudo se responde diretamente no wizard, com ajuda de
 * duas fontes opcionais — `camposReferenciados` compõe uma sugestão de arranque a partir de ids de
 * `Campo` genuinamente já recolhidos noutro sítio da app (guião, procedimentos existentes), e o
 * wizard oferece também um painel de candidatos a inserir (registos do BOJ, pontos a validar,
 * campos obrigatórios da competição, feedback negativo — ver `candidatosInsercaoBoj` em
 * `geracaoBoj.ts`); o texto continua sempre editável por cima de qualquer sugestão. `comEscala`
 * mostra também o seletor de escala qualitativa junto ao texto (Condições, Preparação do
 * jogo/Organização da imprensa).
 */
export interface SeccaoTextoLivre {
  tipo: 'texto-livre'
  id: string
  titulo: string
  comEscala?: boolean
  camposReferenciados?: ReferenciaCampoBoj[]
  /**
   * Linhas compostas diretamente do estado de uma `CondicaoJogo` (ex.: "Requisitos médicos
   * mínimos: Sim/Não", derivado de "Emergência médica por entidade externa" — nunca uma pergunta
   * própria no wizard, é sempre a mesma resposta já dada nas condições da reunião). Omitida
   * enquanto a condição não estiver respondida, nunca "Sim"/"Não" adivinhado.
   */
  condicoesReferenciadas?: ReferenciaCondicaoBoj[]
  /**
   * Ids de `ItemVerificacao` cujo estado deve entrar nesta secção — sempre só se anomalia (mesmo
   * comportamento por omissão de `OrigemAgregadaBoj.verificacoesPorItens`; sem `sempreMostrar` aqui,
   * que precisaria de uma escala derivada automaticamente, e secções `texto-livre` não têm — `comEscala`
   * é sempre manual). Usado quando uma secção de texto livre precisa também de verificações (ex.:
   * "Preparação do jogo — Equipa Visitada": existência de peanha/bandeirolas, portirredes). Tal como
   * `SeccaoAgregada.camposReferenciados`, também exclui estes ids de `verificacoesRestantes` noutra
   * secção (`idsVerificacaoReclamados`, `geracaoBoj.ts`) — nunca duplicado.
   */
  verificacoesReferenciadas?: string[]
}

export interface SeccaoComSubseccoes {
  tipo: 'subseccoes'
  id: string
  titulo: string
  subseccoes: (SeccaoTextoLivre | SeccaoAgregada)[]
}

export type SeccaoBoj = SeccaoAgregada | SeccaoComSubseccoes | SeccaoTextoLivre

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
 * Um cabeçalho fixo de um `TemplateOutrosComentariosBoj` (ex.: "7 - Danos", "8 - Outros comentários"
 * do BOJ padrão da Liga 3 Placard) — `campos` são as referências da própria competição, geradas na
 * ordem dada, uma sub-linha `X.Y` por cada uma com conteúdo. `aceitaExtras` marca os dois únicos
 * cabeçalhos (Danos e Outros comentários, no caso da Liga 3) onde também entram, a seguir aos
 * `campos`, os `RegistoBoj` com `seccaoId` a apontar para este `id` e quaisquer outros campos que o
 * utilizador venha a pedir mais tarde — os restantes cabeçalhos são fixos, só com o que vem de `campos`
 * (pedido do utilizador: "este bloco não tem mais bullet points").
 */
export interface ItemNumeradoBoj {
  id: string
  titulo: string
  /** Igual a `SeccaoTextoLivre.condicoesReferenciadas` — uma linha "etiqueta: Sim/Não" a partir de uma `CondicaoJogo`, antes dos `campos`. */
  condicoesReferenciadas?: ReferenciaCondicaoBoj[]
  /**
   * Igual a `OrigemAgregadaBoj.verificacaoPorPapel` — a verificação do papel dado (`ItemVerificacao.papel`,
   * ex.: `'superficie-jogo'`), sempre mostrada (OK ou anomalia, nunca só anomalia), antes dos
   * `campos`. `verEm` aponta para outro bloco em vez de duplicar, mesmo mecanismo dos outros
   * `verEm` (ex.: "Relvado e marcações", repetido em "Condições do Relvado/Piso").
   */
  verificacaoPorPapel?: { papel: 'superficie-jogo'; rotuloOk?: string; verEm?: { competicoes: string[]; bloco: string } }
  campos?: ReferenciaCampoBoj[]
  aceitaExtras?: boolean
}

/**
 * O template oficial "BOJ PADRÃO – INFORMAÇÃO A INCLUIR" de uma competição para o bloco "Outros
 * comentários" — uma estrutura de cabeçalhos numerados FIXA (nunca ganha novos cabeçalhos de topo,
 * só sub-linhas dentro dos que aceitam extras), diferente por competição. Quando a competição do jogo
 * não tem entrada aqui, `gerarOutrosComentarios` (`geracaoBoj.ts`) usa só `camposFixos` (abaixo), à
 * raiz do bloco.
 */
export interface TemplateOutrosComentariosBoj {
  competicoes: string[]
  itens: ItemNumeradoBoj[]
}

/**
 * Campos "fixos" de "Outros comentários" — pedido do utilizador: "campos que não são da competição"
 * mas que, quando respondidos, devem sempre aparecer no BOJ, `condicoesReferenciadas`/`campos` na
 * ordem dada. Sem `templateNumerado` para a competição, entram à RAIZ do bloco (junto dos Registos do
 * BOJ); com `templateNumerado`, entram como sub-linhas do item `id: 'outros-comentarios'` (nunca de
 * "Danos" nem de outro cabeçalho — só faz sentido no cabeçalho "Outros comentários" propriamente
 * dito). `excluirCompeticoes` num campo/condição individual evita duplicar quando essa competição já
 * mostra o mesmo dado através do seu próprio template (ex.: "Diretor de Comunicação" fica de fora na
 * Liga 3/BPI, que já o têm em "1. Presenças"). Os "temas do Debriefing final" (`domain/debriefing.ts`
 * — `itensAutomaticosDebriefing` + `TemaDebriefing` manuais, sem os `oculto`) entram sempre aqui
 * também, sem precisar de nenhuma entrada em `campos`/`condicoesReferenciadas` (não são um `Campo`).
 */
export interface CamposFixosOutrosComentariosBoj {
  condicoesReferenciadas?: ReferenciaCondicaoBoj[]
  campos?: ReferenciaCampoBoj[]
  /**
   * Ids de `ItemVerificacao` — igual a `SeccaoTextoLivre.verificacoesReferenciadas`, só entram em
   * caso de anomalia (nunca "sempreMostrar" aqui). Excluídos de `verificacoesRestantes`
   * ("Condições do Estádio/Pavilhão", `idsVerificacaoReclamados` em `geracaoBoj.ts`), tal como os de
   * qualquer secção — nunca duplicados.
   */
  verificacoesReferenciadas?: string[]
}

export interface ConfiguracaoBoj {
  id: string
  nome: string
  cabecalho: CabecalhoBoj[]
  seccoes: SeccaoBoj[]
  outrosComentarios: {
    templateNumerado?: TemplateOutrosComentariosBoj[]
    camposFixos?: CamposFixosOutrosComentariosBoj
  }
}

export function seccaoPorId(config: ConfiguracaoBoj, id: string): SeccaoBoj | undefined {
  return config.seccoes.find((s) => s.id === id)
}

/** Todas as secções "de folha" (para percorrer no wizard) — achata as `subseccoes` de `SeccaoComSubseccoes`, mantendo a ordem. */
export function seccoesFolha(config: ConfiguracaoBoj): (SeccaoAgregada | SeccaoTextoLivre)[] {
  const folhas: (SeccaoAgregada | SeccaoTextoLivre)[] = []
  for (const seccao of config.seccoes) {
    if (seccao.tipo === 'subseccoes') folhas.push(...seccao.subseccoes)
    else folhas.push(seccao)
  }
  return folhas
}
