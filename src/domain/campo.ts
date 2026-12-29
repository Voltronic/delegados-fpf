import type { ReferenciaCondicao } from './condicao'
import type { Guiao } from './guiao'
import { formatarDataHora } from './formatacao'

export type TipoCampo =
  | 'texto'
  | 'numero'
  | 'sim-nao'
  /** Como `sim-nao`, mas os rótulos são "Limpo"/"Sujo" em vez de "Sim"/"Não" (ex.: estado do piso) — mesmo valor booleano por trás. */
  | 'limpo-sujo'
  | 'sim-nao-naoutilizado'
  /** Sim/Não/Mal usado — "Mal usado" exige uma descrição da situação, as outras duas respostas não. */
  | 'sim-nao-mal-usado'
  /** Sim/Não com um detalhe de texto exigido só quando "Sim" (ex.: Transmissão → Tipo de transmissão) — um único campo, não dois ligados por condição, para o detalhe aparecer logo ao clicar "Sim", sem depender de "Guardar" primeiro. */
  | 'sim-nao-com-texto'
  /** Como `sim-nao-com-texto`, mas o detalhe é numérico (ex.: N.º mínimo de apanha-bolas) — teclado numérico em vez de texto livre. */
  | 'sim-nao-com-numero'
  /** Como `sim-nao-com-numero`, mas em vez de "Não" a segunda opção é "Reunião" — decide-se na reunião preparatória, não há número a registar agora (ex.: minutos de countdown). */
  | 'sim-reuniao-com-numero'
  /** Sim/Não com dois números, revelados juntos quando Sim — um para cada parte do jogo (ex.: minuto de cada pausa para hidratação, 1.ª e 2.ª parte). */
  | 'sim-nao-com-numeros-por-parte'
  | 'selecao'
  /** Presente exige o nome da pessoa associado; Ausente basta por si só, sem nome nenhum a pedir. */
  | 'presenca'
  | 'escala-qualitativa'
  | 'lista-repetivel'
  | 'lista-numerica-com-soma'
  /** Total de espetadores + adeptos visitantes, formatado "total (visitantes)" — um único campo para o que antes eram vários (assistência, total de adeptos, adeptos visitantes, número de espetadores). */
  | 'assistencia'
  /** Jogador (número, nome, equipa), minuto do SMS, a quem foi entregue o troféu, e se a cerimónia correu conforme o esperado. */
  | 'mvp'
  /** Policiamento obrigatório: Sim/Não com força policial (`campo.opcoes`) e n.º de efetivos, revelados juntos quando Sim. */
  | 'policiamento'
  /** Sim/Não com tipo de media e local, revelados juntos quando Sim (ex.: Flash interview/Super Flash/Pré-Jogo + onde). */
  | 'media-local'
  /** Sim/Não com 2 jogadores da equipa visitada e 2 da equipa visitante, revelados juntos quando Sim (ex.: Controlo Antidopagem). */
  | 'sim-nao-com-jogadores'
  /** Entregue/Não entregue — ao contrário de `sim-nao-com-texto`, é a resposta negativa que exige um detalhe de texto (o motivo de não ter sido entregue), não a positiva (ex.: Pedir troféu). */
  | 'entregue-com-texto'
  /** Como `sim-nao`, mas os rótulos são "Combinado"/"Não combinado" (ex.: combinar processo da Flash interview) — mesmo valor booleano por trás, sem detalhe nenhum a revelar. */
  | 'combinado-nao-combinado'
  /** Obtido/Não obtido — como `sim-nao-com-jogadores`, mas com jogador + treinador de cada equipa (não 2 jogadores), revelados juntos quando Obtido (ex.: quem vai à Flash interview). */
  | 'obtido-com-jogador-treinador'
  /** Como `entregue-com-texto`, mas com rótulos "Sim"/"Não" em vez de "Entregue"/"Não entregue" (ex.: Acompanhar media — o motivo de não ter sido feito só faz sentido quando "Não"). */
  | 'sim-nao-com-texto-se-nao'
  /** Como `entregue-com-texto`, mas com rótulos "Enviado"/"Não enviado" (ex.: mensagens de resultado no matchcenter — o motivo de não ter sido enviada só faz sentido quando "Não enviado"). */
  | 'enviado-com-texto'
  /** Como `entregue-com-texto`, mas com rótulos "Ocorreu"/"Não ocorreu" (ex.: Controlo da disciplina com a equipa de arbitragem — o motivo de não ter ocorrido só faz sentido quando "Não ocorreu"). */
  | 'ocorreu-com-texto'
  /** Como `entregue-com-texto`, mas com rótulos "Bem"/"Com problemas" (ex.: "Como correu media?" — o detalhe do problema só faz sentido quando "Com problemas"). */
  | 'correu-com-texto'
  /** Como `lista-repetivel`, mas cada entrada leva também o momento em que aconteceu (ex.: "Ações do clube"/"Ações da FPF" — antes do jogo, durante o intervalo, ou após o jogo). */
  | 'lista-repetivel-com-momento'

export type AmbitoCampo = 'jogo' | 'por-equipa'
export type MomentoCampo = 'pre' | 'jogo' | 'pos'

export type MomentoAcao = 'antes' | 'intervalo' | 'decorrer' | 'apos'

export const ROTULOS_MOMENTO_ACAO: Record<MomentoAcao, string> = {
  antes: 'Antes do jogo',
  intervalo: 'Durante o intervalo',
  decorrer: 'No decorrer de todo o jogo',
  apos: 'Após o jogo',
}

/** Uma entrada de um campo `tipo: 'lista-repetivel-com-momento'` — `momento` fica `null` até o delegado escolher, nunca assumido. */
export interface EntradaAcaoComMomento {
  texto: string
  momento: MomentoAcao | null
}

export interface Campo {
  id: string
  etiqueta: string
  tipo: TipoCampo
  obrigatorio?: boolean
  ambito?: AmbitoCampo
  momento?: MomentoCampo
  opcoes?: string[]
  confirmacaoPos?: boolean
  condicao?: ReferenciaCondicao
  herdaDeVerificacao?: string
  permiteDefinirNaReuniao?: boolean
  descricao?: string
  /** Quando definido, o valor inicial vem de um campo do `Jogo` (preenchido ao criar o jogo, não em runtime). */
  preenchimentoAutomatico?: 'numero' | 'dataHora' | 'estadio' | 'competicao' | 'jornada' | 'equipaVisitada' | 'equipaVisitante'
  /**
   * Quando `true`, o campo existe em todos os jogos, de qualquer competição ou desporto — não
   * precisa de ser referenciado por um guião nem por `Competicao.camposObrigatorios` (ex.:
   * Controlo Antidopagem, que não é específico de nenhuma competição). Aparece nos Pendentes na
   * categoria "Procedimentos", separada de "Campos da Reunião"/"Campos da competição".
   */
  universal?: boolean
  /**
   * Só faz sentido em campos `universal: true` — ordem de exibição entre os "Procedimentos" dos
   * Pendentes. Sem isto, a ordem seguiria a da biblioteca (`db.campos`, por `id`, alfabética) em
   * vez da ordem em que os procedimentos foram pedidos/fazem sentido ao delegado.
   */
  ordem?: number
  /**
   * Só faz sentido em campos `universal: true` que também são referenciados noutro sítio (ex.:
   * `mvp`, obrigatório da competição no pós-jogo) — etiqueta própria só para a aparição como
   * Procedimento, sem mudar a etiqueta do sítio onde já era usado (`etiqueta` continua essa).
   */
  etiquetaUniversal?: string
  /**
   * Como `etiquetaUniversal`, mas para a condição — sem isto, uma condição posta aqui aplicava-se
   * também ao sítio já existente (ex.: escondia "MVP atribuído" do pós-jogo sempre que "Jogo com
   * MVP" fosse "Não", o que nunca foi pedido — só a aparição como Procedimento deve depender disso).
   */
  condicaoUniversal?: ReferenciaCondicao
  /**
   * Só faz sentido em campos `tipo: 'entregue-com-texto'` — quantas fotografias ou documentos
   * (`AnexosCampo`, reaproveita `db.anexos`) podem ser anexados à resposta quando "Entregue" (ex.:
   * comprovativo de lineups entregues). Sem isto (undefined/0), nenhuma capacidade de anexar —
   * pedido explícito só para "Pedir/Enviar lineups", não para todos os campos deste tipo.
   */
  maxAnexos?: number
  /**
   * Só faz sentido em campos `universal: true` — restringe a que competições esse Procedimento se
   * aplica (ex.: "Recolha do ranking Puro Futebol", só na Liga 3 Placard). Sem isto, aplica-se a
   * todas, como sempre. Mesmo mecanismo já usado em `ItemVerificacao`/`Guiao.Slide` — ver
   * `aplicavelACompeticao` em `domain/desporto.ts`. Distinto de um `Campo` referenciado por
   * `Competicao.camposObrigatorios`: esse é DADO da competição (categoria "Campos da competição",
   * ex.: o próprio ranking); isto é um PROCEDIMENTO do delegado que só faz sentido nessa
   * competição (categoria "Procedimentos") — a mesma ação nunca é as duas coisas ao mesmo tempo.
   */
  competicoes?: string[]
  /**
   * Só faz sentido em campos `tipo: 'entregue-com-texto'` com `maxAnexos` — quando definido,
   * mostra um botão "Enviar por email" (junto aos anexos, só com `estado: 'entregue'`) que abre a
   * app de email do telemóvel já dirigida a este endereço, com os anexos já anexados. Nenhum
   * serviço de email por trás — só a app já instalada e configurada no telemóvel (regra: custo
   * zero, tudo no dispositivo). Ex.: "Pedir e enviar lineups", "Fazer e enviar lineup final".
   */
  emailDestino?: string
  /** Assunto pré-preenchido do email — só faz sentido junto com `emailDestino`; sem isto, o assunto fica vazio. */
  assuntoEmail?: string
}

/**
 * Referência a um `Campo` da biblioteca partilhada, com os overrides que fazem sentido
 * variar por sítio de utilização (um slide de guião, um campo obrigatório de competição,
 * ou qualquer futuro consumidor) — nunca a definição do campo em si, essa vive só na
 * biblioteca (`db.campos`). Qualquer componente da app que precise de campos usa este
 * mesmo formato de referência, resolvido com `resolverCampo`.
 */
export interface ReferenciaCampo {
  campoRef: string
  momento?: MomentoCampo
  obrigatorio?: boolean
  ambito?: AmbitoCampo
  tipo?: TipoCampo
  descricao?: string
  herdaDeVerificacao?: string
  confirmacaoPos?: boolean
  condicao?: ReferenciaCondicao
  permiteDefinirNaReuniao?: boolean
}

/**
 * Junta o campo base da biblioteca com os overrides do sítio onde é usado (override
 * vence quando definido). `null` quando o `campoRef` não existe na biblioteca — falha
 * graciosa, um erro de seed não deve rebentar os pendentes.
 *
 * `universal` fica sempre `false` no resultado, mesmo que o campo base seja `universal: true`
 * (ex.: `mvp`, referenciado por um `camposObrigatorios` de competição como "MVP atribuído" no
 * pós-jogo, mas também `universal` para a sua outra aparição como Procedimento "Receber SMS do
 * MVP") — essa outra aparição vem sempre do ciclo próprio de `calcularPendentes` que lê
 * `bibliotecaCampos` diretamente, nunca de uma `ReferenciaCampo` resolvida aqui. Sem isto, o
 * `campo.universal` do base "vazava" para esta referência e fazia `pendentes.ts` cair sempre em
 * "Procedimentos", mesmo quando o campo estava a ser trazido como obrigatório de competição
 * (testado ao vivo: "MVP atribuído" aparecia como Procedimento em vez de Campo da competição).
 */
export function resolverCampo(ref: ReferenciaCampo, biblioteca: readonly Campo[]): Campo | null {
  const base = biblioteca.find((c) => c.id === ref.campoRef)
  if (!base) return null
  return {
    ...base,
    momento: ref.momento ?? base.momento,
    obrigatorio: ref.obrigatorio ?? base.obrigatorio,
    ambito: ref.ambito ?? base.ambito,
    tipo: ref.tipo ?? base.tipo,
    descricao: ref.descricao ?? base.descricao,
    herdaDeVerificacao: ref.herdaDeVerificacao ?? base.herdaDeVerificacao,
    confirmacaoPos: ref.confirmacaoPos ?? base.confirmacaoPos,
    condicao: ref.condicao ?? base.condicao,
    permiteDefinirNaReuniao: ref.permiteDefinirNaReuniao ?? base.permiteDefinirNaReuniao,
    universal: false,
  }
}

/**
 * `'sugerido'`: valor pré-preenchido a partir da ficha da Equipa (`ValorPerfilEquipa`) ou de um
 * default por competição — nunca conta como resposta (`valorTemConteudo` trata-o como qualquer
 * estado que não seja `'preenchido'`/`'nao-aplicavel'`, ou seja, continua nos Pendentes). Só passa
 * a `'preenchido'` quando o delegado o aceita ou o edita neste jogo em concreto — nunca assumido
 * em silêncio (regra 7 do `CLAUDE.md`, aqui aplicada a dados reutilizados, não só a eliminação).
 */
export type EstadoValorCampo = 'preenchido' | 'pendente' | 'a-definir-na-reuniao' | 'nao-aplicavel' | 'sugerido'

/** Valor de um campo `tipo: 'assistencia'` — `visitantes` fica `null` em desportos/competições que não distinguem adeptos visitantes. */
export interface ValorAssistencia {
  total: number | null
  visitantes: number | null
}

export type EstadoSimNaoMalUsado = 'sim' | 'nao' | 'mal-usado'

/** Valor de um campo `tipo: 'sim-nao-mal-usado'` — `descricao` só faz sentido (e só é exigida) com `estado: 'mal-usado'`. */
export interface ValorSimNaoMalUsado {
  estado: EstadoSimNaoMalUsado
  descricao: string | null
}

/** Valor de um campo `tipo: 'sim-nao-com-texto'` — `texto` só faz sentido (e só é exigido) com `estado: 'sim'`. */
export interface ValorSimNaoComTexto {
  estado: 'sim' | 'nao'
  texto: string | null
}

/** Valor de um campo `tipo: 'sim-nao-com-numero'` — `numero` só faz sentido (e só é exigido) com `estado: 'sim'`. */
export interface ValorSimNaoComNumero {
  estado: 'sim' | 'nao'
  numero: number | null
}

/** Valor de um campo `tipo: 'sim-reuniao-com-numero'` — `numero` só faz sentido (e só é exigido) com `estado: 'sim'`; `'reuniao'` fica decidido na reunião preparatória, sem número a registar agora. */
export interface ValorSimReuniaoComNumero {
  estado: 'sim' | 'reuniao'
  numero: number | null
}

/** Valor de um campo `tipo: 'policiamento'` — `forcaPolicial`/`numEfetivos` só fazem sentido (e só são exigidos) com `estado: 'sim'`. */
export interface ValorPoliciamento {
  estado: 'sim' | 'nao'
  forcaPolicial: string | null
  numEfetivos: number | null
}

/** Valor de um campo `tipo: 'sim-nao-com-numeros-por-parte'` — `numero1`/`numero2` só fazem sentido (e só são exigidos) com `estado: 'sim'` (ex.: pausas para hidratação, minuto na 1.ª/2.ª parte). */
export interface ValorSimNaoComNumerosPorParte {
  estado: 'sim' | 'nao'
  numero1: number | null
  numero2: number | null
}

/** Valor de um campo `tipo: 'media-local'` — `media`/`local` só fazem sentido (e só são exigidos) com `estado: 'sim'`. */
export interface ValorMediaLocal {
  estado: 'sim' | 'nao'
  media: string | null
  local: string | null
}

/** Valor de um campo `tipo: 'sim-nao-com-jogadores'` — os 4 nomes só fazem sentido (e só são exigidos) com `estado: 'sim'`. */
export interface ValorSimNaoComJogadores {
  estado: 'sim' | 'nao'
  jogadorVisitada1: string | null
  jogadorVisitada2: string | null
  jogadorVisitante1: string | null
  jogadorVisitante2: string | null
}

/** Valor de um campo `tipo: 'obtido-com-jogador-treinador'` — os 4 nomes só fazem sentido (e só são exigidos) com `estado: 'obtido'`. */
export interface ValorObtidoComJogadorTreinador {
  estado: 'obtido' | 'nao-obtido'
  jogadorVisitada: string | null
  treinadorVisitada: string | null
  jogadorVisitante: string | null
  treinadorVisitante: string | null
}

/**
 * Valor de um campo `tipo: 'entregue-com-texto'` — `motivo` só faz sentido (e só é exigido) com
 * `estado: 'nao-entregue'`. `anexos` (ids de `db.anexos`) só faz sentido com `estado: 'entregue'`
 * e só em campos com `Campo.maxAnexos` definido (ex.: comprovativo de lineups entregues).
 */
export interface ValorEntregueComTexto {
  estado: 'entregue' | 'nao-entregue'
  motivo: string | null
  anexos?: string[]
}

/** Valor de um campo `tipo: 'sim-nao-com-texto-se-nao'` — `motivo` só faz sentido (e só é exigido) com `estado: 'nao'`. */
export interface ValorSimNaoComTextoSeNao {
  estado: 'sim' | 'nao'
  motivo: string | null
}

/** Valor de um campo `tipo: 'enviado-com-texto'` — `motivo` só faz sentido (e só é exigido) com `estado: 'nao-enviado'`. */
export interface ValorEnviadoComTexto {
  estado: 'enviado' | 'nao-enviado'
  motivo: string | null
}

/** Valor de um campo `tipo: 'ocorreu-com-texto'` — `motivo` só faz sentido (e só é exigido) com `estado: 'nao-ocorreu'`. */
export interface ValorOcorreuComTexto {
  estado: 'ocorreu' | 'nao-ocorreu'
  motivo: string | null
}

/** Valor de um campo `tipo: 'correu-com-texto'` — `motivo` só faz sentido (e só é exigido) com `estado: 'com-problemas'`. */
export interface ValorCorreuComTexto {
  estado: 'bem' | 'com-problemas'
  motivo: string | null
}

/**
 * Valor de um campo `tipo: 'mvp'` — o mesmo registo é usado em dois sítios (mesmo `campoId`,
 * regra já usada por "Diretor de Comunicação"): "Receber SMS do MVP" (Procedimento universal,
 * durante o jogo, `momento: 'jogo'`) e "MVP atribuído" (obrigatório da competição, pós-jogo,
 * `momento: 'pos'`). `smsRecebido` só faz sentido durante o jogo (gate Recebido/Não recebido,
 * antes de se saber como correu a cerimónia); `cerimoniaConforme` só se responde no pós-jogo,
 * quando os outros 4 campos já costumam estar preenchidos.
 */
export interface ValorMvp {
  smsRecebido: boolean | null
  numeroJogador: string | null
  nomeJogador: string | null
  equipaJogador: 'visitada' | 'visitante' | null
  minutoSms: string | null
  entregueA: string | null
  cerimoniaConforme: boolean | null
}

export type EstadoConfirmacaoAcao = 'conforme' | 'problema' | 'nao-ocorreu'

/** Confirmação de uma entrada de uma lista `confirmacaoPos: true` — feita só no pós-jogo, para o que já foi declarado no pré-jogo. */
export interface ConfirmacaoAcao {
  estado: EstadoConfirmacaoAcao
  /** Só faz sentido com `estado: 'problema'`. */
  nota?: string
}

export interface ValorCampo {
  id: string
  jogoId: string
  campoId: string
  equipa?: 'visitada' | 'visitante'
  valor:
    | string
    | number
    | boolean
    | string[]
    | EntradaAcaoComMomento[]
    | ValorAssistencia
    | ValorMvp
    | ValorSimNaoMalUsado
    | ValorSimNaoComTexto
    | ValorSimNaoComNumero
    | ValorSimReuniaoComNumero
    | ValorSimNaoComNumerosPorParte
    | ValorPoliciamento
    | ValorMediaLocal
    | ValorSimNaoComJogadores
    | ValorEntregueComTexto
    | ValorObtidoComJogadorTreinador
    | ValorSimNaoComTextoSeNao
    | ValorEnviadoComTexto
    | ValorOcorreuComTexto
    | ValorCorreuComTexto
    | null
  nome?: string
  estado: EstadoValorCampo
  /**
   * Só usado em campos `confirmacaoPos: true` de tipo `lista-repetivel`/`lista-repetivel-com-momento`
   * — uma `ConfirmacaoAcao` por cada entrada de `valor`, chaveada pelo texto exato da entrada (o
   * `texto`, nunca o `momento`, ver `textosEntradasLista`). Declarar a ação (`valor`) acontece no
   * momento do campo (normalmente pré-jogo); confirmar como correu acontece sempre no pós-jogo,
   * independentemente desse momento — por isso vive à parte, não sobrepõe `valor`.
   */
  confirmacoesAcoes?: Record<string, ConfirmacaoAcao>
  /**
   * Como `confirmacoesAcoes`, mas para campos `confirmacaoPos: true` compostos (não listas) —
   * um só registo, não há "uma entrada por vez" a confirmar (ex.: Controlo Antidopagem: uma
   * declaração, uma confirmação de como correu, não várias).
   */
  confirmacaoComposta?: ConfirmacaoAcao
}

/**
 * Valor reutilizável de um `Campo`, guardado por `Equipa` (clube+competição, nunca por clube só —
 * "uma equipa em competições diferentes tem praticamente tudo diferente menos o nome do clube",
 * pedido do utilizador). Sem `jogoId`/`estado`/`equipa`: é só a "ficha" da equipa em si, nunca um
 * registo de um jogo — `valoresSugeridosParaJogo` é que decide, ao criar um jogo novo, como cada
 * entrada vira um `ValorCampo` `'sugerido'` (com ou sem `equipa`, consoante `Campo.ambito`).
 */
export interface ValorPerfilEquipa {
  id: string
  equipaId: string
  campoId: string
  valor: ValorCampo['valor']
  nome?: string
}

/**
 * Campos cujo valor tende a repetir-se de jogo para jogo, para a mesma equipa (clube+competição)
 * — infraestrutura do recinto, equipa técnica/organização do clube que joga em casa, ou (só
 * `diretor-imprensa`) algo que viaja com o clube, seja em casa ou fora. Lista fechada, confirmada
 * com o utilizador — nunca inferir mais campos aqui sem pedir. Exclui deliberadamente contagens de
 * efetivos de segurança (força policial, ARDs, PCSs — pedido explícito do utilizador: "todos os
 * campos gravados não são assumidos", mas estes em concreto o utilizador preferiu manter sempre em
 * branco) e "Delegado" (`delegado` — é o Delegado da FPF, quem usa a app, não um representante do
 * clube, apesar de estar ao lado de "Diretor de Comunicação" na biblioteca).
 */
export const CAMPOS_REUTILIZAVEIS_POR_EQUIPA: readonly string[] = [
  'diretor-imprensa',
  'presenca-gestor-seguranca',
  'gestor-seguranca',
  'diretor-campo',
  'tecnico-limpeza',
  'responsavel-emergencia-medica',
  'em-entidade',
  'em-num-elementos',
  'em-num-macas',
  'em-localizacao',
  'num-ambulancias',
  'localizacao-ambulancia',
  'dae-localizacao',
  'dae-manuseia',
  'ordem-publica-destino-arbitragem',
  'speaker',
  'sistema-som',
  'mascote',
  'ecra-gigante',
  'marcador-eletrico',
  'placas-substituicao',
  'internet',
  'local-aquecimento',
  'countdown-local-identificacao',
  'flash-local',
  'zona-reservada-bilhetes',
  'ruido-visual',
  'primeira-linha-publicidade',
  'cor-coletes',
  'apanha-bolas-min',
  'coletes-apanha-bolas',
  'presenca-ambulancia',
  'elementos-tecnicos-balneario',
  'countdown-identificacao',
  'countdown-formacao',
  'policiamento-obrigatorio',
]

/**
 * A partir da ficha de cada equipa (clube+competição), calcula os `ValorCampo` "sugeridos" para um
 * jogo novo — nunca escritos como `'preenchido'` (isso caberia sempre a `criarJogo`, que decide o
 * `estado`). Só considera campos em `CAMPOS_REUTILIZAVEIS_POR_EQUIPA`.
 *
 * - `Campo.ambito === 'por-equipa'` (ex.: Diretor de Comunicação): uma entrada por cada perfil que
 *   tiver valor gravado, com `equipa: 'visitada'`/`'visitante'` a identificar de qual equipa veio.
 * - Restantes: só a partir do perfil da equipa VISITADA (o clube que joga em casa é o dono da
 *   infraestrutura/organização do recinto) — nunca da equipa visitante, mesmo que também tenha
 *   perfil gravado (isso serve para quando essa equipa jogar em casa, não hoje).
 * - `policiamento-obrigatorio`: mesmo que o perfil guarde um `ValorPoliciamento` completo, a
 *   sugestão nunca traz `numEfetivos` (fica sempre `null`) — só a força policial (PSP/GNR) se
 *   reutiliza, pedido explícito do utilizador ("retira nr elementos da força policial").
 */
export function valoresSugeridosParaJogo(
  perfilVisitada: readonly ValorPerfilEquipa[],
  perfilVisitante: readonly ValorPerfilEquipa[],
  bibliotecaCampos: readonly Campo[],
): { campoId: string; valor: ValorCampo['valor']; nome?: string; equipa?: 'visitada' | 'visitante' }[] {
  const sugestoes: { campoId: string; valor: ValorCampo['valor']; nome?: string; equipa?: 'visitada' | 'visitante' }[] = []

  function valorFinal(campo: Campo, entrada: ValorPerfilEquipa): ValorCampo['valor'] {
    if (campo.id === 'policiamento-obrigatorio') {
      const v = entrada.valor as ValorPoliciamento
      return { ...v, numEfetivos: null }
    }
    return entrada.valor
  }

  for (const campoId of CAMPOS_REUTILIZAVEIS_POR_EQUIPA) {
    const campo = bibliotecaCampos.find((c) => c.id === campoId)
    if (!campo) continue

    if (campo.ambito === 'por-equipa') {
      const entradaVisitada = perfilVisitada.find((p) => p.campoId === campoId)
      if (entradaVisitada) sugestoes.push({ campoId, valor: valorFinal(campo, entradaVisitada), nome: entradaVisitada.nome, equipa: 'visitada' })
      const entradaVisitante = perfilVisitante.find((p) => p.campoId === campoId)
      if (entradaVisitante) sugestoes.push({ campoId, valor: valorFinal(campo, entradaVisitante), nome: entradaVisitante.nome, equipa: 'visitante' })
      continue
    }

    const entrada = perfilVisitada.find((p) => p.campoId === campoId)
    if (entrada) sugestoes.push({ campoId, valor: valorFinal(campo, entrada), nome: entrada.nome })
  }

  return sugestoes
}

/** Tipos onde marcar "Não" (estado `'nao-aplicavel'`) faz sentido — só quando ainda não há nada escrito, para nunca apagar dados em silêncio. */
export const TIPOS_COM_NAO_APLICAVEL: readonly TipoCampo[] = [
  'lista-repetivel',
  'lista-repetivel-com-momento',
  'lista-numerica-com-soma',
  'mvp',
  'sim-reuniao-com-numero',
]

/** Rótulo do botão que marca `'nao-aplicavel'` — varia por tipo para dizer exatamente o que está a faltar. */
const ROTULOS_NAO_APLICAVEL: Partial<Record<TipoCampo, string>> = {
  'lista-numerica-com-soma': 'Sem ranking',
  mvp: 'Não ocorreu',
  'sim-reuniao-com-numero': 'N/A',
}

export function rotuloNaoAplicavel(campo: Campo): string {
  return ROTULOS_NAO_APLICAVEL[campo.tipo] ?? 'Não'
}

/** Se um campo `TIPOS_COM_NAO_APLICAVEL` ainda está por preencher — só nesse caso faz sentido mostrar o botão "Não". */
export function valorVazio(campo: Campo, valor: ValorCampo['valor'] | undefined): boolean {
  if (campo.tipo === 'lista-repetivel' || campo.tipo === 'lista-repetivel-com-momento' || campo.tipo === 'lista-numerica-com-soma') {
    return !Array.isArray(valor) || valor.length === 0
  }
  if (campo.tipo === 'mvp') {
    if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return true
    const v = valor as ValorMvp
    return (
      v.numeroJogador === null &&
      v.nomeJogador === null &&
      v.equipaJogador === null &&
      v.minutoSms === null &&
      v.entregueA === null &&
      v.cerimoniaConforme === null
    )
  }
  if (campo.tipo === 'sim-reuniao-com-numero') return !valor
  return false
}

/**
 * Se faz sentido mostrar o botão "Não"/"Não ocorreu" — `TIPOS_COM_NAO_APLICAVEL` e ainda vazio,
 * com uma exceção: `mvp` durante o jogo ("Receber SMS do MVP") não mostra, porque "Não recebido"
 * já cobre esse caso ali; "Não ocorreu" continua a existir normalmente no pós-jogo ("MVP atribuído").
 */
export function podeMarcarNaoAplicavel(campo: Campo, valor: ValorCampo['valor'] | undefined): boolean {
  if (!TIPOS_COM_NAO_APLICAVEL.includes(campo.tipo)) return false
  if (campo.tipo === 'mvp' && campo.momento === 'jogo') return false
  return valorVazio(campo, valor)
}

/**
 * Aplica um novo `estado` sim/não ao valor de um campo, preservando o resto (detalhe de texto,
 * força policial, efetivos…) quando já existir — usado quando uma condição com `campoOrigem` e
 * `mostrarNaReuniao` é respondida a partir do card "Condições desta reunião" (não do próprio
 * campo), para os dois lados ficarem espelhados sem perder o que já estava preenchido.
 */
export function valorComEstado(campo: Campo, valorAtual: ValorCampo['valor'] | undefined, estado: 'sim' | 'nao'): ValorCampo['valor'] {
  if (campo.tipo === 'sim-nao' || campo.tipo === 'presenca') return estado === 'sim'
  if (campo.tipo === 'policiamento') {
    const atual = (valorAtual as ValorPoliciamento | null) ?? { estado: 'nao', forcaPolicial: null, numEfetivos: null }
    return { ...atual, estado }
  }
  if (campo.tipo === 'sim-nao-mal-usado') {
    const atual = (valorAtual as ValorSimNaoMalUsado | null) ?? { estado: 'nao', descricao: null }
    return { ...atual, estado }
  }
  if (campo.tipo === 'sim-nao-com-texto') {
    const atual = (valorAtual as ValorSimNaoComTexto | null) ?? { estado: 'nao', texto: null }
    return { ...atual, estado }
  }
  if (campo.tipo === 'sim-nao-com-texto-se-nao') {
    const atual = (valorAtual as ValorSimNaoComTextoSeNao | null) ?? { estado: 'nao', motivo: null }
    return { ...atual, estado }
  }
  if (campo.tipo === 'sim-nao-com-numero') {
    const atual = (valorAtual as ValorSimNaoComNumero | null) ?? { estado: 'nao', numero: null }
    return { ...atual, estado }
  }
  if (campo.tipo === 'media-local') {
    const atual = (valorAtual as ValorMediaLocal | null) ?? { estado: 'nao', media: null, local: null }
    return { ...atual, estado }
  }
  if (campo.tipo === 'sim-nao-com-numeros-por-parte') {
    const atual = (valorAtual as ValorSimNaoComNumerosPorParte | null) ?? { estado: 'nao', numero1: null, numero2: null }
    return { ...atual, estado }
  }
  return estado === 'sim'
}

/**
 * Não basta `estado === 'preenchido'` — `definirValorCampo` grava esse estado em qualquer escrita,
 * mesmo incompleta (ex.: marcar "Presente" antes de escrever o nome, ou "+ Adicionar" numa lista
 * antes de escrever a entrada). Verifica também o conteúdo real, por tipo de campo. Partilhada entre
 * `pendentes.ts` (o que falta preencher) e o modo apresentação (quando colapsar botões a texto).
 */
export function valorTemConteudo(
  campo: Campo,
  v: (Pick<ValorCampo, 'nome'> & { valor?: ValorCampo['valor']; estado?: EstadoValorCampo }) | undefined,
): boolean {
  if (!v) return false
  if (v.estado === 'nao-aplicavel') return true
  if (v.estado !== 'preenchido') return false

  if (campo.tipo === 'lista-repetivel' || campo.tipo === 'lista-numerica-com-soma') {
    return Array.isArray(v.valor) && (v.valor as string[]).some((item) => item.trim() !== '')
  }
  if (campo.tipo === 'lista-repetivel-com-momento') {
    return Array.isArray(v.valor) && (v.valor as EntradaAcaoComMomento[]).some((item) => item.texto.trim() !== '')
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
    // Durante o jogo ("Receber SMS do MVP"): completo com "não recebido", ou com os 4 campos
    // (nunca exige cerimónia — só se sabe no pós-jogo). No pós-jogo ("MVP atribuído"): os mesmos 4
    // campos (ignora smsRecebido, só faz sentido durante o jogo) — nunca exige `cerimoniaConforme`
    // para contar como respondido, senão respondê-lo já durante o jogo não tirava "MVP atribuído"
    // dos pendentes de Pós-jogo (testado ao vivo, reportado como ficar preso lá com os valores já
    // preenchidos). `cerimoniaConforme` continua respondível em "MVP atribuído", só deixa de
    // bloquear o pendente.
    if (campo.momento === 'jogo') {
      if (valor.smsRecebido === false) return true
      return (
        valor.smsRecebido === true &&
        !!valor.numeroJogador?.trim() &&
        !!valor.nomeJogador?.trim() &&
        valor.equipaJogador !== null &&
        !!valor.minutoSms?.trim() &&
        !!valor.entregueA?.trim()
      )
    }
    return (
      !!valor.numeroJogador?.trim() &&
      !!valor.nomeJogador?.trim() &&
      valor.equipaJogador !== null &&
      !!valor.minutoSms?.trim() &&
      !!valor.entregueA?.trim()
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
  if (campo.tipo === 'sim-nao-com-numeros-por-parte') {
    const valor = v.valor as ValorSimNaoComNumerosPorParte | null
    if (!valor || typeof valor !== 'object') return false
    if (valor.estado === 'sim') return valor.numero1 !== null && valor.numero2 !== null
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
  if (campo.tipo === 'entregue-com-texto') {
    const valor = v.valor as ValorEntregueComTexto | null
    if (!valor || typeof valor !== 'object') return false
    if (valor.estado === 'nao-entregue') return !!valor.motivo?.trim()
    return valor.estado === 'entregue'
  }
  if (campo.tipo === 'sim-nao-com-texto-se-nao') {
    const valor = v.valor as ValorSimNaoComTextoSeNao | null
    if (!valor || typeof valor !== 'object') return false
    if (valor.estado === 'nao') return !!valor.motivo?.trim()
    return valor.estado === 'sim'
  }
  if (campo.tipo === 'enviado-com-texto') {
    const valor = v.valor as ValorEnviadoComTexto | null
    if (!valor || typeof valor !== 'object') return false
    if (valor.estado === 'nao-enviado') return !!valor.motivo?.trim()
    return valor.estado === 'enviado'
  }
  if (campo.tipo === 'ocorreu-com-texto') {
    const valor = v.valor as ValorOcorreuComTexto | null
    if (!valor || typeof valor !== 'object') return false
    if (valor.estado === 'nao-ocorreu') return !!valor.motivo?.trim()
    return valor.estado === 'ocorreu'
  }
  if (campo.tipo === 'correu-com-texto') {
    const valor = v.valor as ValorCorreuComTexto | null
    if (!valor || typeof valor !== 'object') return false
    if (valor.estado === 'com-problemas') return !!valor.motivo?.trim()
    return valor.estado === 'bem'
  }
  if (campo.tipo === 'obtido-com-jogador-treinador') {
    const valor = v.valor as ValorObtidoComJogadorTreinador | null
    if (!valor || typeof valor !== 'object') return false
    if (valor.estado === 'obtido') {
      return (
        !!valor.jogadorVisitada?.trim() &&
        !!valor.treinadorVisitada?.trim() &&
        !!valor.jogadorVisitante?.trim() &&
        !!valor.treinadorVisitante?.trim()
      )
    }
    return valor.estado === 'nao-obtido'
  }
  return v.valor !== null && v.valor !== undefined && v.valor !== ''
}

/**
 * Textos das entradas de uma lista (`lista-repetivel` ou `lista-repetivel-com-momento`), sem as
 * em branco — normaliza os dois formatos para o mesmo `string[]`, usado como chave de
 * `ValorCampo.confirmacoesAcoes` (sempre pelo `texto`, nunca pelo `momento`) em `pendentes.ts` e
 * `ConfirmacaoAcoesPendente.tsx`. Devolve `[]` para qualquer outro tipo de campo.
 */
export function textosEntradasLista(campo: Campo, valor: ValorCampo['valor'] | undefined): string[] {
  if (!Array.isArray(valor)) return []
  if (campo.tipo === 'lista-repetivel-com-momento') {
    return (valor as EntradaAcaoComMomento[]).map((item) => item.texto).filter((texto) => texto.trim() !== '')
  }
  return (valor as string[]).filter((texto) => texto.trim() !== '')
}

/**
 * Tipos com botões de escolha (Sim/Não, Presente/Ausente, ...) que revelam ou não informação extra
 * — só estes fazem sentido colapsar a uma linha de texto no modo apresentação (ponto: poupar
 * espaço, mostrar as opções só enquanto o campo ainda não está respondido).
 */
export const TIPOS_COM_BOTOES: readonly TipoCampo[] = [
  'sim-nao',
  'presenca',
  'limpo-sujo',
  'sim-nao-naoutilizado',
  'sim-nao-mal-usado',
  'sim-nao-com-texto',
  'sim-nao-com-numero',
  'sim-reuniao-com-numero',
  'sim-nao-com-numeros-por-parte',
  'policiamento',
  'media-local',
  'sim-nao-com-jogadores',
  'entregue-com-texto',
  'combinado-nao-combinado',
  'obtido-com-jogador-treinador',
  'sim-nao-com-texto-se-nao',
  'enviado-com-texto',
  'ocorreu-com-texto',
  'correu-com-texto',
]

/** Uma parte de texto livre editável de um campo, em modo de apresentação — ver `textosEditaveisApresentacao`. */
export interface TextoEditavelApresentacao {
  /** Estável dentro do mesmo campo (nunca o `Campo.id` sozinho — um campo pode ter mais do que uma parte, ex.: "Média"/"Local"). */
  id: string
  /** Só definida quando o campo tem mais do que uma parte de texto — com uma só, a etiqueta do próprio campo já chega. */
  etiqueta?: string
  valor: string
  /** Teclado numérico, sem mudar o resto (continua guardado como texto até `aplicar` converter). */
  numerico?: boolean
  /** Reconstrói o valor completo do campo a partir do novo texto desta parte — mantém tudo o resto (estado/escolhas) exatamente como estava. */
  aplicar: (novoTexto: string) => ValorCampo['valor']
}

function numeroOuNuloTexto(texto: string): number | null {
  return texto.trim() === '' ? null : Number(texto)
}

/**
 * As partes de texto livre de um campo — nunca as escolhas/estados (Sim/Não, Policiamento,
 * Presente/Ausente, ...) — editáveis em modo de apresentação. Pedido do utilizador: "todos os
 * campos devem ser editáveis, mas apenas os textos, não devem existir botões... em modo de
 * apresentação não se habilita/desabilita nada e não se liga/desliga nada, se não estiver
 * habilitado/ligado até à apresentação da reunião, vai ficar desabilitado/desligado". Um campo sem
 * nenhuma parte de texto (ex.: `sim-nao` puro, `selecao`) devolve `[]` — nesse ecrã fica só
 * mostrado (`resumoValorCampo`), sem nada para editar; continua editável na Reunião normal, fora
 * do modo de apresentação. Uma escolha feita a partir de `Campo.opcoes` (ex.: "PSP"/"GNR" em
 * Policiamento) também fica de fora — é uma escolha fixa, não texto livre, mesmo guardada como
 * string.
 */
export function textosEditaveisApresentacao(campo: Campo, valor: ValorCampo['valor'] | undefined): TextoEditavelApresentacao[] {
  switch (campo.tipo) {
    case 'texto':
      return [{ id: 'valor', valor: (valor as string | null | undefined) ?? '', aplicar: (t) => t }]
    case 'numero':
      return [
        {
          id: 'valor',
          valor: valor === null || valor === undefined ? '' : String(valor as number),
          numerico: true,
          aplicar: numeroOuNuloTexto,
        },
      ]
    case 'sim-nao-com-texto': {
      const v = valor as ValorSimNaoComTexto | null | undefined
      if (!v || v.estado !== 'sim') return []
      return [{ id: 'texto', valor: v.texto ?? '', aplicar: (t) => ({ ...v, texto: t }) }]
    }
    case 'sim-nao-com-numero': {
      const v = valor as ValorSimNaoComNumero | null | undefined
      if (!v || v.estado !== 'sim') return []
      return [{ id: 'numero', valor: v.numero === null ? '' : String(v.numero), numerico: true, aplicar: (t) => ({ ...v, numero: numeroOuNuloTexto(t) }) }]
    }
    case 'sim-reuniao-com-numero': {
      const v = valor as ValorSimReuniaoComNumero | null | undefined
      if (!v) return []
      return [{ id: 'numero', valor: v.numero === null ? '' : String(v.numero), numerico: true, aplicar: (t) => ({ ...v, numero: numeroOuNuloTexto(t) }) }]
    }
    case 'sim-nao-mal-usado': {
      const v = valor as ValorSimNaoMalUsado | null | undefined
      if (!v || v.estado !== 'mal-usado') return []
      return [{ id: 'descricao', valor: v.descricao ?? '', aplicar: (t) => ({ ...v, descricao: t }) }]
    }
    case 'sim-nao-com-numeros-por-parte': {
      const v = valor as ValorSimNaoComNumerosPorParte | null | undefined
      if (!v || v.estado !== 'sim') return []
      return [
        { id: 'numero1', etiqueta: 'Minutos da 1.ª parte', valor: v.numero1 === null ? '' : String(v.numero1), numerico: true, aplicar: (t) => ({ ...v, numero1: numeroOuNuloTexto(t) }) },
        { id: 'numero2', etiqueta: 'Minutos da 2.ª parte', valor: v.numero2 === null ? '' : String(v.numero2), numerico: true, aplicar: (t) => ({ ...v, numero2: numeroOuNuloTexto(t) }) },
      ]
    }
    case 'policiamento': {
      // `forcaPolicial` fica de fora — escolha de `Campo.opcoes` (PSP/GNR), não texto livre.
      const v = valor as ValorPoliciamento | null | undefined
      if (!v || v.estado !== 'sim') return []
      return [
        { id: 'numEfetivos', etiqueta: 'N.º de efetivos', valor: v.numEfetivos === null ? '' : String(v.numEfetivos), numerico: true, aplicar: (t) => ({ ...v, numEfetivos: numeroOuNuloTexto(t) }) },
      ]
    }
    case 'media-local': {
      const v = valor as ValorMediaLocal | null | undefined
      if (!v || v.estado !== 'sim') return []
      return [
        { id: 'media', etiqueta: 'Media', valor: v.media ?? '', aplicar: (t) => ({ ...v, media: t }) },
        { id: 'local', etiqueta: 'Local', valor: v.local ?? '', aplicar: (t) => ({ ...v, local: t }) },
      ]
    }
    case 'sim-nao-com-jogadores': {
      const v = valor as ValorSimNaoComJogadores | null | undefined
      if (!v || v.estado !== 'sim') return []
      return [
        { id: 'jogadorVisitada1', etiqueta: 'Jogador visitada 1', valor: v.jogadorVisitada1 ?? '', aplicar: (t) => ({ ...v, jogadorVisitada1: t }) },
        { id: 'jogadorVisitada2', etiqueta: 'Jogador visitada 2', valor: v.jogadorVisitada2 ?? '', aplicar: (t) => ({ ...v, jogadorVisitada2: t }) },
        { id: 'jogadorVisitante1', etiqueta: 'Jogador visitante 1', valor: v.jogadorVisitante1 ?? '', aplicar: (t) => ({ ...v, jogadorVisitante1: t }) },
        { id: 'jogadorVisitante2', etiqueta: 'Jogador visitante 2', valor: v.jogadorVisitante2 ?? '', aplicar: (t) => ({ ...v, jogadorVisitante2: t }) },
      ]
    }
    case 'obtido-com-jogador-treinador': {
      const v = valor as ValorObtidoComJogadorTreinador | null | undefined
      if (!v || v.estado !== 'obtido') return []
      return [
        { id: 'jogadorVisitada', etiqueta: 'Jogador visitada', valor: v.jogadorVisitada ?? '', aplicar: (t) => ({ ...v, jogadorVisitada: t }) },
        { id: 'treinadorVisitada', etiqueta: 'Treinador visitada', valor: v.treinadorVisitada ?? '', aplicar: (t) => ({ ...v, treinadorVisitada: t }) },
        { id: 'jogadorVisitante', etiqueta: 'Jogador visitante', valor: v.jogadorVisitante ?? '', aplicar: (t) => ({ ...v, jogadorVisitante: t }) },
        { id: 'treinadorVisitante', etiqueta: 'Treinador visitante', valor: v.treinadorVisitante ?? '', aplicar: (t) => ({ ...v, treinadorVisitante: t }) },
      ]
    }
    case 'entregue-com-texto': {
      const v = valor as ValorEntregueComTexto | null | undefined
      if (!v || v.estado !== 'nao-entregue') return []
      return [{ id: 'motivo', valor: v.motivo ?? '', aplicar: (t) => ({ ...v, motivo: t }) }]
    }
    case 'sim-nao-com-texto-se-nao': {
      const v = valor as ValorSimNaoComTextoSeNao | null | undefined
      if (!v || v.estado !== 'nao') return []
      return [{ id: 'motivo', valor: v.motivo ?? '', aplicar: (t) => ({ ...v, motivo: t }) }]
    }
    case 'enviado-com-texto': {
      const v = valor as ValorEnviadoComTexto | null | undefined
      if (!v || v.estado !== 'nao-enviado') return []
      return [{ id: 'motivo', valor: v.motivo ?? '', aplicar: (t) => ({ ...v, motivo: t }) }]
    }
    case 'ocorreu-com-texto': {
      const v = valor as ValorOcorreuComTexto | null | undefined
      if (!v || v.estado !== 'nao-ocorreu') return []
      return [{ id: 'motivo', valor: v.motivo ?? '', aplicar: (t) => ({ ...v, motivo: t }) }]
    }
    case 'correu-com-texto': {
      const v = valor as ValorCorreuComTexto | null | undefined
      if (!v || v.estado !== 'com-problemas') return []
      return [{ id: 'motivo', valor: v.motivo ?? '', aplicar: (t) => ({ ...v, motivo: t }) }]
    }
    case 'assistencia': {
      const v = (valor as ValorAssistencia | null | undefined) ?? { total: null, visitantes: null }
      return [
        { id: 'total', etiqueta: 'Total de adeptos', valor: v.total === null ? '' : String(v.total), numerico: true, aplicar: (t) => ({ ...v, total: numeroOuNuloTexto(t) }) },
        { id: 'visitantes', etiqueta: 'Adeptos visitantes', valor: v.visitantes === null ? '' : String(v.visitantes), numerico: true, aplicar: (t) => ({ ...v, visitantes: numeroOuNuloTexto(t) }) },
      ]
    }
    case 'mvp': {
      const vazio: ValorMvp = { smsRecebido: null, numeroJogador: null, nomeJogador: null, equipaJogador: null, minutoSms: null, entregueA: null, cerimoniaConforme: null }
      const v = (valor as ValorMvp | null | undefined) ?? vazio
      return [
        { id: 'nomeJogador', etiqueta: 'Nome do jogador', valor: v.nomeJogador ?? '', aplicar: (t) => ({ ...v, nomeJogador: t }) },
        { id: 'numeroJogador', etiqueta: 'N.º do jogador', valor: v.numeroJogador ?? '', aplicar: (t) => ({ ...v, numeroJogador: t }) },
        { id: 'entregueA', etiqueta: 'Entregue a', valor: v.entregueA ?? '', aplicar: (t) => ({ ...v, entregueA: t }) },
        { id: 'minutoSms', etiqueta: 'Minuto do SMS', valor: v.minutoSms ?? '', aplicar: (t) => ({ ...v, minutoSms: t }) },
      ]
    }
    case 'lista-repetivel':
    case 'lista-numerica-com-soma': {
      // Uma caixa por entrada, nunca todas juntas numa só — pedido do utilizador: "devem continuar
      // a aparecer em caixas de texto separadas, ação a ação". Uma caixa extra vazia no fim serve
      // para acrescentar uma entrada nova (sem botão nenhum — escrever nela e sair do campo já
      // chega); limpar uma caixa já existente remove essa entrada.
      const v = (valor as string[] | null | undefined) ?? []
      return [...v, ''].map((entrada, i) => ({
        id: `entrada:${i}`,
        valor: entrada,
        numerico: campo.tipo === 'lista-numerica-com-soma',
        aplicar: (t: string): string[] => {
          const texto = t.trim()
          const copia = [...v]
          if (i < copia.length) {
            if (texto === '') copia.splice(i, 1)
            else copia[i] = texto
          } else if (texto !== '') {
            copia.push(texto)
          }
          return copia
        },
      }))
    }
    case 'lista-repetivel-com-momento': {
      // Mesma ideia de `lista-repetivel` — uma caixa por entrada, caixa extra vazia para acrescentar.
      // O `momento` de uma entrada já existente mantém-se ao editar o texto dessa mesma caixa;
      // uma entrada nova (da caixa extra) fica sempre sem momento (por escolher, regra 7, nunca assumido).
      const v = (valor as EntradaAcaoComMomento[] | null | undefined) ?? []
      return [...v, { texto: '', momento: null } as EntradaAcaoComMomento].map((entrada, i) => ({
        id: `entrada:${i}`,
        valor: entrada.texto,
        aplicar: (t: string): EntradaAcaoComMomento[] => {
          const texto = t.trim()
          const copia = v.map((e) => ({ ...e }))
          if (i < copia.length) {
            if (texto === '') copia.splice(i, 1)
            else copia[i] = { ...copia[i]!, texto }
          } else if (texto !== '') {
            copia.push({ texto, momento: null })
          }
          return copia
        },
      }))
    }
    default:
      return []
  }
}

/**
 * Texto compacto do valor já respondido de um dos `TIPOS_COM_BOTOES` — para o modo apresentação
 * mostrar só isto em vez dos botões, quando `valorTemConteudo` já for verdade. Sempre no formato
 * "rótulo" (sem detalhe extra) ou "rótulo — detalhe" (com o que revelou ao escolher esse rótulo).
 *
 * `estado` é opcional só por compatibilidade com chamadores antigos — quando vier `'nao-aplicavel'`
 * o resumo é sempre "N/A", nunca o texto do `valor` (bug real corrigido: marcar N/A sobre um campo
 * `sim-reuniao-com-numero` já respondido antes — ex.: "Reunião" ou "Sim — 5" escolhido e só depois
 * N/A — mantém esse `valor` antigo tal como está, `definirValorCampo` só muda o `estado`; sem este
 * parâmetro o resumo continuava a mostrar o valor antigo em vez de "N/A", tanto no colapso da
 * apresentação como no texto gerado do BOJ, pedido do utilizador: "o texto aparece no bullet,
 * deveria desaparecer quando seleciono N/A").
 */
export function resumoValorCampo(
  campo: Campo,
  valor: ValorCampo['valor'] | undefined,
  nome?: string | null,
  estado?: EstadoValorCampo,
): string {
  if (estado === 'nao-aplicavel') return rotuloNaoAplicavel(campo)
  if (campo.tipo === 'sim-nao') return valor === true ? 'Sim' : 'Não'
  if (campo.tipo === 'limpo-sujo') return valor === true ? 'Limpo' : 'Sujo'
  if (campo.tipo === 'combinado-nao-combinado') return valor === true ? 'Combinado' : 'Não combinado'
  if (campo.tipo === 'presenca') return valor === true ? `Presente — ${nome ?? ''}` : 'Ausente'
  if (campo.tipo === 'sim-nao-naoutilizado') {
    if (valor === 'sim') return 'Sim'
    if (valor === 'nao-utilizado') return 'Não utilizado'
    return 'Não'
  }
  if (campo.tipo === 'sim-reuniao-com-numero') {
    const v = valor as ValorSimReuniaoComNumero | null
    // `null` só acontece com `estado: 'nao-aplicavel'` (o único dos `TIPOS_COM_BOTOES` também em
    // `TIPOS_COM_NAO_APLICAVEL` — os outros tipos desse segundo grupo nunca colapsam a resumo, por
    // isso nunca precisaram deste guard) — sem isto, `v.estado` rebentava com `valor` nulo.
    if (!v) return rotuloNaoAplicavel(campo)
    return v.estado === 'sim' ? `Sim — ${v.numero ?? ''}` : 'Reunião'
  }
  // Restantes tipos compostos (objeto com `.estado`) — sem valor nenhum ainda (nunca respondido,
  // `undefined`; distinto de N/A, já tratado no topo da função, e de `sim-reuniao-com-numero`
  // acima, tratado à parte) mostram "—" em vez de rebentar a aceder a `.estado` de undefined. Bug
  // real corrigido: ecrã branco ao entrar em modo de apresentação com um destes campos ainda por
  // responder — só passou a acontecer com o ponto 315 (`CampoApresentacaoUnitario`,
  // `ModoApresentacao.tsx`), que passou a chamar esta função também para campos nunca respondidos,
  // não só já completos como antes (`CampoComNome`'s `completo()` só colapsava depois de
  // `valorTemConteudo` confirmar, nunca com `undefined`).
  if (valor === null || valor === undefined) return '—'
  if (campo.tipo === 'sim-nao-mal-usado') {
    const v = valor as ValorSimNaoMalUsado
    if (v.estado === 'mal-usado') return `Mal usado — ${v.descricao ?? ''}`
    return v.estado === 'sim' ? 'Sim' : 'Não'
  }
  if (campo.tipo === 'sim-nao-com-texto') {
    const v = valor as ValorSimNaoComTexto
    return v.estado === 'sim' ? `Sim — ${v.texto ?? ''}` : 'Não'
  }
  if (campo.tipo === 'sim-nao-com-numero') {
    const v = valor as ValorSimNaoComNumero
    return v.estado === 'sim' ? `Sim — ${v.numero ?? ''}` : 'Não'
  }
  if (campo.tipo === 'sim-nao-com-numeros-por-parte') {
    const v = valor as ValorSimNaoComNumerosPorParte
    return v.estado === 'sim' ? `Sim — ${v.numero1 ?? ''}/${v.numero2 ?? ''}` : 'Não'
  }
  if (campo.tipo === 'policiamento') {
    const v = valor as ValorPoliciamento
    return v.estado === 'sim' ? `Sim — ${v.forcaPolicial ?? ''}, ${v.numEfetivos ?? ''} efetivos` : 'Não'
  }
  if (campo.tipo === 'media-local') {
    const v = valor as ValorMediaLocal
    return v.estado === 'sim' ? `Sim — ${v.media ?? ''}, ${v.local ?? ''}` : 'Não'
  }
  if (campo.tipo === 'sim-nao-com-jogadores') {
    const v = valor as ValorSimNaoComJogadores
    if (v.estado !== 'sim') return 'Não'
    return `Sim — ${[v.jogadorVisitada1, v.jogadorVisitada2, v.jogadorVisitante1, v.jogadorVisitante2].filter(Boolean).join(', ')}`
  }
  if (campo.tipo === 'entregue-com-texto') {
    const v = valor as ValorEntregueComTexto
    return v.estado === 'entregue' ? 'Entregue' : `Não entregue — ${v.motivo ?? ''}`
  }
  if (campo.tipo === 'sim-nao-com-texto-se-nao') {
    const v = valor as ValorSimNaoComTextoSeNao
    return v.estado === 'sim' ? 'Sim' : `Não — ${v.motivo ?? ''}`
  }
  if (campo.tipo === 'enviado-com-texto') {
    const v = valor as ValorEnviadoComTexto
    return v.estado === 'enviado' ? 'Enviado' : `Não enviado — ${v.motivo ?? ''}`
  }
  if (campo.tipo === 'ocorreu-com-texto') {
    const v = valor as ValorOcorreuComTexto
    return v.estado === 'ocorreu' ? 'Ocorreu' : `Não ocorreu — ${v.motivo ?? ''}`
  }
  if (campo.tipo === 'correu-com-texto') {
    const v = valor as ValorCorreuComTexto
    return v.estado === 'bem' ? 'Bem' : `Com problemas — ${v.motivo ?? ''}`
  }
  if (campo.tipo === 'obtido-com-jogador-treinador') {
    const v = valor as ValorObtidoComJogadorTreinador
    if (v.estado !== 'obtido') return 'Não obtido'
    return `Obtido — ${[v.jogadorVisitada, v.treinadorVisitada, v.jogadorVisitante, v.treinadorVisitante].filter(Boolean).join(', ')}`
  }
  return ''
}

/**
 * Um campo cujo estado negativo ("não ocorreu", "não entregue", ...) é candidato a inserir —
 * "coisas que não correram como esperado". Partilhada entre o BOJ (`geracaoBoj.ts`,
 * `candidatosDeValoresCampos`) e o Debriefing final (`debriefing.ts`, `itensAutomaticosDebriefing`)
 * — o mesmo critério de "sad path" por tipo de campo, nunca duplicado entre os dois.
 */
export function estadoNegativoCampo(campo: Campo, valor: ValorCampo['valor']): string | null {
  if (campo.tipo === 'ocorreu-com-texto') {
    const v = valor as ValorOcorreuComTexto
    return v.estado === 'nao-ocorreu' ? `${campo.etiqueta}: ${resumoValorCampo(campo, valor)}` : null
  }
  if (campo.tipo === 'sim-nao-com-texto-se-nao') {
    const v = valor as ValorSimNaoComTextoSeNao
    return v.estado === 'nao' ? `${campo.etiqueta}: ${resumoValorCampo(campo, valor)}` : null
  }
  if (campo.tipo === 'entregue-com-texto') {
    const v = valor as ValorEntregueComTexto
    return v.estado === 'nao-entregue' ? `${campo.etiqueta}: ${resumoValorCampo(campo, valor)}` : null
  }
  if (campo.tipo === 'enviado-com-texto') {
    const v = valor as ValorEnviadoComTexto
    return v.estado === 'nao-enviado' ? `${campo.etiqueta}: ${resumoValorCampo(campo, valor)}` : null
  }
  if (campo.tipo === 'sim-nao-mal-usado') {
    const v = valor as ValorSimNaoMalUsado
    return v.estado === 'mal-usado' ? `${campo.etiqueta}: ${resumoValorCampo(campo, valor)}` : null
  }
  if (campo.tipo === 'correu-com-texto') {
    const v = valor as ValorCorreuComTexto
    return v.estado === 'com-problemas' ? `${campo.etiqueta}: ${resumoValorCampo(campo, valor)}` : null
  }
  return null
}

/**
 * Nome(s) de quem está presente num campo de presença — um por equipa se `ambito: 'por-equipa'`,
 * senão só um. Só conta o nome de quem está `presente` (`valor === true`): o nome de alguém
 * ausente fica gravado (para o BOJ), mas não faz sentido apresentá-lo como "roll call" na reunião.
 */
export function nomesCapturados(campo: Campo, valoresCampos: readonly ValorCampo[]): { equipa?: 'visitada' | 'visitante'; nome: string }[] {
  if (campo.ambito === 'por-equipa') {
    return (['visitada', 'visitante'] as const).flatMap((equipa) => {
      const v = valoresCampos.find((c) => c.campoId === campo.id && c.equipa === equipa)
      return v?.valor === true && v.nome ? [{ equipa, nome: v.nome }] : []
    })
  }
  const v = valoresCampos.find((c) => c.campoId === campo.id && c.equipa === undefined)
  return v?.valor === true && v.nome ? [{ nome: v.nome }] : []
}

export interface DadosBaseJogo {
  numero: string
  dataHora: string
  estadio: string
  competicao: string
  jornada: string
  equipaVisitada: string
  equipaVisitante: string
}

const ORIGEM_PREENCHIMENTO: Record<NonNullable<Campo['preenchimentoAutomatico']>, keyof DadosBaseJogo> = {
  numero: 'numero',
  dataHora: 'dataHora',
  estadio: 'estadio',
  competicao: 'competicao',
  jornada: 'jornada',
  equipaVisitada: 'equipaVisitada',
  equipaVisitante: 'equipaVisitante',
}

/** Campos com `preenchimentoAutomatico` já vêm preenchidos com dados do próprio jogo, sem repetir a pergunta na reunião. */
export function valoresIniciaisDoJogo(guiao: Guiao, dados: DadosBaseJogo, biblioteca: readonly Campo[]): { campoId: string; valor: string }[] {
  const valores: { campoId: string; valor: string }[] = []
  for (const slide of guiao.slides) {
    for (const ref of slide.campos) {
      const campo = resolverCampo(ref, biblioteca)
      if (!campo?.preenchimentoAutomatico) continue
      const origem = ORIGEM_PREENCHIMENTO[campo.preenchimentoAutomatico]
      const valor = origem === 'dataHora' ? formatarDataHora(dados.dataHora) : dados[origem]
      valores.push({ campoId: campo.id, valor })
    }
  }
  return valores
}
