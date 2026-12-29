import Dexie, { type EntityTable } from 'dexie'
import type { Desporto } from '@/domain/desporto'
import type { Clube, Competicao, CompeticaoEliminada, Equipa } from '@/domain/competicao'
import type { Condicao } from '@/domain/condicao'
import type { DestaqueBulletCampo, Guiao } from '@/domain/guiao'
import type { Regulamento } from '@/domain/regulamento'
import type { Documento, Pasta } from '@/domain/documento'
import type { ConfiguracaoRelatorio } from '@/domain/fraseModelo'
import type { PreferenciasApp } from '@/domain/preferencias'
import type {
  Anexo,
  CondicaoJogo,
  ContextoNuvem,
  Evento,
  Foto,
  Jogo,
  LinhaPublicidade,
  LinhaPublicidadeEquipa,
  Ocorrencia,
  PontoValidar,
  RegistoBoj,
  Relatorio,
  Verificacao,
} from '@/domain/jogo'
import type { Campo, ValorCampo, ValorPerfilEquipa } from '@/domain/campo'
import type { EstadoItemDebriefing, TemaDebriefing } from '@/domain/debriefing'

export class DelegadoFpfDB extends Dexie {
  desportos!: EntityTable<Desporto, 'id'>
  clubes!: EntityTable<Clube, 'id'>
  competicoes!: EntityTable<Competicao, 'id'>
  competicoesEliminadas!: EntityTable<CompeticaoEliminada, 'id'>
  equipas!: EntityTable<Equipa, 'id'>
  guioes!: EntityTable<Guiao, 'id'>
  condicoes!: EntityTable<Condicao, 'id'>
  campos!: EntityTable<Campo, 'id'>
  regulamentos!: EntityTable<Regulamento, 'id'>
  configuracoesRelatorio!: EntityTable<ConfiguracaoRelatorio, 'id'>
  documentos!: EntityTable<Documento, 'id'>
  pastas!: EntityTable<Pasta, 'id'>

  jogos!: EntityTable<Jogo, 'id'>
  condicoesJogo!: EntityTable<CondicaoJogo, 'id'>
  valoresCampos!: EntityTable<ValorCampo, 'id'>
  pontosValidar!: EntityTable<PontoValidar, 'id'>
  contextoNuvem!: EntityTable<ContextoNuvem, 'id'>
  verificacoes!: EntityTable<Verificacao, 'id'>
  registosBoj!: EntityTable<RegistoBoj, 'id'>
  anexos!: EntityTable<Anexo, 'id'>
  eventos!: EntityTable<Evento, 'id'>
  ocorrencias!: EntityTable<Ocorrencia, 'id'>
  relatorios!: EntityTable<Relatorio, 'id'>
  fotos!: EntityTable<Foto, 'id'>
  destaquesBulletGuiao!: EntityTable<DestaqueBulletCampo, 'id'>
  seedMigracoesAplicadas!: EntityTable<{ id: string }, 'id'>
  preferenciasApp!: EntityTable<PreferenciasApp, 'id'>
  valoresPerfilEquipa!: EntityTable<ValorPerfilEquipa, 'id'>
  temasDebriefing!: EntityTable<TemaDebriefing, 'id'>
  estadoItensDebriefing!: EntityTable<EstadoItemDebriefing, 'id'>
  linhaPublicidade!: EntityTable<LinhaPublicidade, 'id'>
  linhaPublicidadeEquipa!: EntityTable<LinhaPublicidadeEquipa, 'id'>

  constructor() {
    super('delegado-fpf')

    this.version(1).stores({
      desportos: 'id',
      clubes: 'id',
      competicoes: 'id, desportoId',
      equipas: 'id, [clubeId+competicaoId], competicaoId',
      guioes: 'id, desportoId',
      condicoes: 'id',
      campos: 'id',
      regulamentos: 'id, competicaoId',
      configuracoesRelatorio: 'id',

      jogos: 'id, competicaoId, fase, dataHora',
      condicoesJogo: 'id, jogoId, [jogoId+condicaoId]',
      valoresCampos: 'id, jogoId, [jogoId+campoId]',
      pontosValidar: 'id, jogoId',
      verificacoes: 'id, jogoId, [jogoId+item]',
      registosBoj: 'id, jogoId',
      anexos: 'id, jogoId',
      eventos: 'id, jogoId',
      ocorrencias: 'id, jogoId',
      relatorios: 'id, jogoId, [jogoId+tipo]',
      fotos: 'id, jogoId, [jogoId+numero]',
    })

    // Tabela nova, dispositivos já usados mantêm os dados das restantes tabelas intactos (só
    // acrescenta um armazém novo, não mexe em nenhum já existente).
    this.version(2).stores({
      destaquesBullet: 'id, jogoId, [jogoId+campoId]',
    })

    // Mesma lógica: tabela nova, aditiva — "documentos" gerais, sem relação com nenhum jogo.
    this.version(3).stores({
      documentos: 'id',
    })

    // Regista os ids das migrações de `migracoesSeed.ts` já aplicadas neste dispositivo — cada
    // uma corre no máximo uma vez, mesmo em arranques seguintes.
    this.version(4).stores({
      seedMigracoesAplicadas: 'id',
    })

    // `destaquesBullet` (associação campo→bullet, por JOGO) retirada — pedido explícito do
    // utilizador para deixar de repetir a mesma configuração em todos os jogos: passa a ser por
    // GUIÃO (`destaquesBulletGuiao`), partilhada por todos os jogos desse desporto, já criados ou
    // futuros. Dados antigos (por jogo) descartados sem migração — um `numeroBullet` guardado
    // antes era só uma posição (1, 2, 3…), sem forma fiável de saber a que bullet correspondia
    // sem repetir a mesma ambiguidade que este ponto resolve (posições mudam por reordenação ou
    // por bullets condicionais); nas poucas associações já feitas em testes, basta redefini-las.
    this.version(5).stores({
      destaquesBullet: null,
      destaquesBulletGuiao: 'id, guiaoId, [guiaoId+campoId]',
    })

    // Tabela nova, aditiva — uma única linha (`id: 'app'`) com preferências da app em si, a
    // começar pelo tour de boas-vindas visto/saltado.
    this.version(6).stores({
      preferenciasApp: 'id',
    })

    // Tabela nova, aditiva — "ficha" de dados reutilizáveis por Equipa (clube+competição), para
    // pré-preencher jogos futuros dessa mesma equipa (nunca assumidos, ver `EstadoValorCampo`
    // `'sugerido'`).
    this.version(7).stores({
      valoresPerfilEquipa: 'id, equipaId, [equipaId+campoId]',
    })

    // Pastas para organizar "Documentos" (`Pasta`, nova) — tabela aditiva. `documentos` ganha o
    // índice `pastaId` (campo novo, opcional — `undefined` continua "Sem pasta" em qualquer
    // documento já existente, sem precisar de nenhum preenchimento).
    this.version(8).stores({
      pastas: 'id',
      documentos: 'id, pastaId',
    })

    // Tabela nova, aditiva — "Contexto da nuvem" (notas soltas lidas na cloud da FPF, com anexos
    // via `Anexo.contextoNuvemId`, campo novo e opcional na tabela `anexos` já existente). `anexos`
    // ganha o índice `contextoNuvemId` (para o filtrar por entrada e para o apagar em cascata ao
    // eliminar uma entrada) — reindexar não perde nenhum anexo já existente, todos ficam sem esse
    // campo (`undefined`), tal como já acontece com `campoId`.
    this.version(9).stores({
      contextoNuvem: 'id, jogoId',
      anexos: 'id, jogoId, contextoNuvemId',
    })

    // `anexos` ganha o índice `pontoValidarId` (mesmo padrão de `contextoNuvemId`) — "Validações"
    // (`PontoValidar`) passa a aceitar fotos/documentos por entrada.
    this.version(10).stores({
      anexos: 'id, jogoId, contextoNuvemId, pontoValidarId',
    })

    // Tabelas novas, aditivas — Debriefing final. `temasDebriefing` são os temas adicionados à mão
    // pelo delegado; `estadoItensDebriefing` guarda oculto/falado por item (automático ou manual),
    // chave primária `${jogoId}:${itemId}` (ver `idEstadoItemDebriefing`), nunca precisa de índice
    // próprio por `itemId` — só se lê por `jogoId` (a lista inteira) ou por essa chave composta.
    this.version(11).stores({
      temasDebriefing: 'id, jogoId',
      estadoItensDebriefing: 'id, jogoId',
    })

    // Tabelas novas, aditivas — "Linha de Publicidade" (Preparar, por baixo de "Documentos do
    // jogo"): `linhaPublicidade` é o ficheiro deste jogo (no máximo um); `linhaPublicidadeEquipa`
    // é a ficha reutilizável por Equipa (clube+competição, mesma ideia de `valoresPerfilEquipa`),
    // para pré-preencher jogos futuros da mesma equipa como visitada.
    this.version(12).stores({
      linhaPublicidade: 'id, jogoId',
      linhaPublicidadeEquipa: 'id, equipaId',
    })

    // Tabela nova, aditiva — ids das competições eliminadas pelo utilizador, para o import de seed
    // não as voltar a criar (ver `CompeticaoEliminada`).
    this.version(13).stores({
      competicoesEliminadas: 'id',
    })
  }
}

export const db = new DelegadoFpfDB()
