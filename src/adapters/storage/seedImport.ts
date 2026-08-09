import { db } from './db'
import { aplicarMigracoesSeed } from './migracoesSeed'
import type { EntityTable } from 'dexie'
import type { Desporto } from '@/domain/desporto'
import type { Competicao, CampoObrigatorioCompeticao } from '@/domain/competicao'
import type { Condicao } from '@/domain/condicao'
import type { Campo } from '@/domain/campo'
import type { Guiao } from '@/domain/guiao'
import { atribuirIdsBullets } from '@/domain/guiao'
import type { FraseModelo, Fragmento, ConfiguracaoRelatorio } from '@/domain/fraseModelo'

import desportosSeed from '../../../seed/desportos.json'
import competicoesSeed from '../../../seed/competicoes.json'
import guiaoFutebolSeed from '../../../seed/guiao-futebol.json'
import guiaoFutsalSeed from '../../../seed/guiao-futsal.json'
import guiaoFutebolPraiaSeed from '../../../seed/guiao-futebol-praia.json'
import relatorioOcorrenciasSeed from '../../../seed/relatorio-ocorrencias.json'
import bojSeed from '../../../seed/boletim-organizacao-jogo.json'
import condicoesSeed from '../../../seed/condicoes.json'
import camposSeed from '../../../seed/campos.json'

/** Fronteira de I/O: os ficheiros de seed são nossos, o formato é conhecido — só o suficiente é lido explicitamente. */
interface GuiaoBruto {
  id: string
  nome: string
  desporto: string
  slides: unknown
}

interface CompeticaoBrutaCampo {
  ref: string
  momento: 'pre' | 'jogo' | 'pos'
  [chave: string]: unknown
}

interface CompeticaoBruta {
  id: string
  nome: string
  desporto: string
  permiteEmpate?: boolean
  permiteProlongamento?: boolean
  permitePenaltis?: boolean
  campos: CompeticaoBrutaCampo[]
}

interface ConfiguracaoRelatorioBruta {
  id: string
  nome: string
  frasesModelo?: FraseModelo[]
  fragmentos?: Fragmento[]
  [chave: string]: unknown
}

function paraGuiao(bruto: GuiaoBruto): Guiao {
  return {
    id: bruto.id,
    nome: bruto.nome,
    desportoId: bruto.desporto,
    // Ids estáveis por bullet, atribuídos já na primeira instalação — nunca ficam por atribuir à
    // espera de alguém abrir o editor (ao contrário dos ids de slide), porque a associação
    // campo→bullet (Reunião) precisa deles logo no primeiro jogo, não só na Configuração.
    slides: atribuirIdsBullets(bruto.slides as Guiao['slides']),
  }
}

function paraCampoObrigatorio(campo: CompeticaoBrutaCampo): CampoObrigatorioCompeticao {
  const { ref, momento, ...resto } = campo
  return { campoRef: ref, momento, ...resto }
}

function paraCompeticoes(competicoes: CompeticaoBruta[]): Competicao[] {
  return competicoes.map((c) => ({
    id: c.id,
    nome: c.nome,
    epoca: '',
    desportoId: c.desporto,
    permiteEmpate: c.permiteEmpate ?? true,
    permiteProlongamento: c.permiteProlongamento ?? false,
    permitePenaltis: c.permitePenaltis ?? false,
    camposObrigatorios: c.campos.map(paraCampoObrigatorio),
  }))
}

function paraConfiguracaoRelatorio(bruto: ConfiguracaoRelatorioBruta): ConfiguracaoRelatorio {
  return {
    id: bruto.id,
    nome: bruto.nome,
    frasesModelo: bruto.frasesModelo ?? [],
    fragmentos: bruto.fragmentos ?? [],
    dadosFicheiro: bruto,
  }
}

/**
 * Semeia por linha, não por tabela inteira: uma tabela já semeada (dispositivo já usado antes)
 * só recebe as linhas cujo `id` ainda não existe. Sem isto, uma nova entrada de seed (ex.: um
 * Campo novo para um Procedimento) só chegava a instalações a partir do zero — em qualquer
 * dispositivo já usado, a tabela já não estava vazia, e ficava para sempre sem essa linha até se
 * apagarem os dados da app e reimportar. Nunca atualiza uma linha já existente: estas tabelas são
 * editáveis pelo utilizador em Configuração, e uma alteração ao ficheiro de seed nunca pode
 * sobrescrever uma edição já feita no dispositivo (regra 7 do `CLAUDE.md` — nunca apagar/substituir
 * dados em silêncio). Isto cobre linhas novas de topo (um Campo/Condição/Guião/Competição/Desporto
 * inteiro com `id` novo); não cobre alterações dentro de uma linha já existente (ex.: um bullet
 * novo dentro de um Guião já semeado, ou um item novo na lista `catalogoVerificacoes` de um
 * Desporto já semeado) — essas passam por `aplicarMigracoesSeed` (`migracoesSeed.ts`), chamada a
 * seguir a este import.
 */
async function importarLinhasEmFalta<T extends { id: string }>(tabela: EntityTable<T, 'id'>, dados: T[]): Promise<void> {
  const existentes = new Set((await tabela.toCollection().primaryKeys()) as string[])
  const novas = dados.filter((d) => !existentes.has(d.id))
  if (novas.length === 0) return
  await tabela.bulkAdd(novas)
}

export async function importarSeedSeNecessario(): Promise<void> {
  // A verificação e a escrita têm de ser atómicas, dentro da mesma transação:
  // em desenvolvimento o StrictMode invoca o efeito duas vezes, e duas chamadas
  // concorrentes que só verificassem antes de escrever duplicavam o bulkAdd.
  await db.transaction(
    'rw',
    [db.desportos, db.competicoes, db.guioes, db.condicoes, db.campos, db.configuracoesRelatorio],
    async () => {
      const desportos = desportosSeed.desportos as Desporto[]
      const competicoes = paraCompeticoes(competicoesSeed.competicoes as CompeticaoBruta[])
      const guioes = [
        paraGuiao(guiaoFutebolSeed as GuiaoBruto),
        paraGuiao(guiaoFutsalSeed as GuiaoBruto),
        paraGuiao(guiaoFutebolPraiaSeed as GuiaoBruto),
      ]
      const condicoes = condicoesSeed.condicoes as Condicao[]
      const campos = camposSeed.campos as Campo[]
      const configuracoesRelatorio = [
        paraConfiguracaoRelatorio(relatorioOcorrenciasSeed),
        paraConfiguracaoRelatorio(bojSeed),
      ]

      await importarLinhasEmFalta(db.desportos, desportos)
      await importarLinhasEmFalta(db.competicoes, competicoes)
      await importarLinhasEmFalta(db.guioes, guioes)
      await importarLinhasEmFalta(db.condicoes, condicoes)
      await importarLinhasEmFalta(db.campos, campos)
      await importarLinhasEmFalta(db.configuracoesRelatorio, configuracoesRelatorio)
    },
  )

  await aplicarMigracoesSeed()
}
