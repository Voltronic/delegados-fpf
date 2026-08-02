import { db } from './db'
import type { EntityTable } from 'dexie'
import type { Desporto } from '@/domain/desporto'
import type { Competicao, CampoObrigatorioCompeticao } from '@/domain/competicao'
import type { Condicao } from '@/domain/condicao'
import type { Campo } from '@/domain/campo'
import type { Guiao } from '@/domain/guiao'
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
    slides: bruto.slides as Guiao['slides'],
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
 * Cada tabela é verificada e semeada em separado (não só "já há desportos?
 * então salta tudo") — de outro modo, uma tabela de configuração nova
 * acrescentada numa fase posterior nunca chegaria aos dispositivos que já
 * tinham corrido a importação antes de ela existir.
 */
async function importarTabelaSeVazia<T extends { id: string }>(tabela: EntityTable<T, 'id'>, dados: T[]): Promise<void> {
  const jaImportada = (await tabela.count()) > 0
  if (jaImportada) return
  await tabela.bulkAdd(dados)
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

      await importarTabelaSeVazia(db.desportos, desportos)
      await importarTabelaSeVazia(db.competicoes, competicoes)
      await importarTabelaSeVazia(db.guioes, guioes)
      await importarTabelaSeVazia(db.condicoes, condicoes)
      await importarTabelaSeVazia(db.campos, campos)
      await importarTabelaSeVazia(db.configuracoesRelatorio, configuracoesRelatorio)
    },
  )
}
