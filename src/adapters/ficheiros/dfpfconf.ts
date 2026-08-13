import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { App } from '@capacitor/app'
import type { PluginListenerHandle } from '@capacitor/core'
import { db } from '@/adapters/storage/db'
import { VERSAO_ESQUEMA_ATUAL, compararVersaoEsquema } from '@/domain/versaoEsquema'
import type { Desporto } from '@/domain/desporto'
import type { Competicao } from '@/domain/competicao'
import type { Condicao } from '@/domain/condicao'
import type { DestaqueBulletCampo, Guiao } from '@/domain/guiao'
import type { Regulamento } from '@/domain/regulamento'
import type { Documento, Pasta } from '@/domain/documento'
import type { ConfiguracaoRelatorio } from '@/domain/fraseModelo'
import type { Campo } from '@/domain/campo'
import { base64ParaBlob, blobParaBase64 } from './blobBase64'

interface FicheiroBlob {
  base64: string
  tipo: string
}

/**
 * Snapshot de TODA a configuração do dispositivo — nunca de um jogo (isso é o `.dfpf`, `dfpf.ts`).
 * Só o que é editado nos ecrãs de Configuração (desportos, condições, campos, competições,
 * guiões, frases) mais Documentos e Regulamentos — deliberadamente SEM clubes/equipas, que não
 * são "configuração" (não têm ecrã próprio, crescem sozinhos à medida que se criam jogos,
 * `encontrarOuCriarClube`/`encontrarOuCriarEquipa`); substituir essas tabelas por inteiro podia
 * deixar jogos já criados neste dispositivo com equipas em falta. Ids viajam tal e qual — ao
 * contrário do `.dfpf`, aqui não há reconciliação por nome nenhuma: a configuração é suposta
 * ficar exatamente igual nos dois dispositivos depois de importar.
 */
export interface PacoteConfiguracao {
  versaoEsquema: number
  desportos: Desporto[]
  competicoes: Competicao[]
  guioes: Guiao[]
  condicoes: Condicao[]
  campos: Campo[]
  configuracoesRelatorio: ConfiguracaoRelatorio[]
  destaquesBulletGuiao: DestaqueBulletCampo[]
  regulamentos: (Omit<Regulamento, 'ficheiro'> & { ficheiro: FicheiroBlob })[]
  documentos: (Omit<Documento, 'ficheiro'> & { ficheiro: FicheiroBlob })[]
  /** `?`: opcional para continuar a ler `.dfpfconf` exportados antes de as pastas existirem — sem isto, importar um ficheiro antigo (sem este campo) rebentava a validar o pacote. */
  pastas?: Pasta[]
}

async function montarPacoteConfiguracao(): Promise<PacoteConfiguracao> {
  const [desportos, competicoes, guioes, condicoes, campos, configuracoesRelatorio, destaquesBulletGuiao, regulamentos, documentos, pastas] =
    await Promise.all([
      db.desportos.toArray(),
      db.competicoes.toArray(),
      db.guioes.toArray(),
      db.condicoes.toArray(),
      db.campos.toArray(),
      db.configuracoesRelatorio.toArray(),
      db.destaquesBulletGuiao.toArray(),
      db.regulamentos.toArray(),
      db.documentos.toArray(),
      db.pastas.toArray(),
    ])

  return {
    versaoEsquema: VERSAO_ESQUEMA_ATUAL,
    desportos,
    competicoes,
    guioes,
    condicoes,
    campos,
    configuracoesRelatorio,
    destaquesBulletGuiao,
    regulamentos: await Promise.all(
      regulamentos.map(async (r) => ({ ...r, ficheiro: { base64: await blobParaBase64(r.ficheiro), tipo: r.ficheiro.type } })),
    ),
    documentos: await Promise.all(
      documentos.map(async (d) => ({ ...d, ficheiro: { base64: await blobParaBase64(d.ficheiro), tipo: d.ficheiro.type } })),
    ),
    pastas,
  }
}

function nomeFicheiroConfiguracao(): string {
  const data = new Date().toISOString().slice(0, 10)
  return `configuracao-delegado-fpf-${data}.dfpfconf`
}

/** Exporta toda a configuração e abre a partilha nativa do Android — mesmo padrão do `exportarJogo`. */
export async function exportarConfiguracao(): Promise<void> {
  const pacote = await montarPacoteConfiguracao()
  const nomeFicheiro = nomeFicheiroConfiguracao()
  await Filesystem.writeFile({ path: nomeFicheiro, data: JSON.stringify(pacote), directory: Directory.Cache, encoding: Encoding.UTF8 })
  const { uri } = await Filesystem.getUri({ path: nomeFicheiro, directory: Directory.Cache })
  await Share.share({ title: nomeFicheiro, url: uri, dialogTitle: 'Enviar configuração' })
}

export interface FicheiroDfpfconfRecebido {
  uri: string
  conteudo: string | null
  erroLeitura: string | null
}

export function ehUriDfpfconf(uri: string): boolean {
  return uri.toLowerCase().endsWith('.dfpfconf')
}

export async function lerFicheiroDfpfconfRecebido(uri: string): Promise<FicheiroDfpfconfRecebido> {
  try {
    const { data } = await Filesystem.readFile({ path: uri, encoding: Encoding.UTF8 })
    return { uri, conteudo: typeof data === 'string' ? data : null, erroLeitura: null }
  } catch (e) {
    return { uri, conteudo: null, erroLeitura: e instanceof Error ? e.message : 'Falha ao ler o ficheiro' }
  }
}

export async function ouvirRececaoDfpfconf(aoReceber: (ficheiro: FicheiroDfpfconfRecebido) => void): Promise<PluginListenerHandle> {
  return App.addListener('appUrlOpen', (evento) => {
    if (!ehUriDfpfconf(evento.url)) return
    lerFicheiroDfpfconfRecebido(evento.url).then(aoReceber)
  })
}

/** `undefined` se o ficheiro não for um `.dfpfconf` válido — nunca deixa passar uma configuração a meio ou corrompida. */
export function lerPacoteConfiguracao(conteudo: string): PacoteConfiguracao {
  let pacote: PacoteConfiguracao
  try {
    pacote = JSON.parse(conteudo)
  } catch {
    throw new Error('Ficheiro inválido — não é um .dfpfconf reconhecível.')
  }
  if (typeof pacote?.versaoEsquema !== 'number' || !Array.isArray(pacote.desportos)) {
    throw new Error('Ficheiro inválido — não é um .dfpfconf reconhecível.')
  }
  const resultado = compararVersaoEsquema(pacote.versaoEsquema)
  if (resultado === 'recusar') {
    throw new Error('Esta configuração foi exportada por uma versão mais recente da app — atualiza a app antes de importar.')
  }
  // 'migrar': nenhuma migração definida ainda (só existe a versão 1 até hoje) — quando uma
  // versão 2 aparecer, aplicar aqui a função de migração explícita antes de continuar.
  return pacote
}

/**
 * Substitui por completo toda a configuração local pela do pacote — "sobrescrever configuração ao
 * importar .dfpfconf" é uma das confirmações da lista fechada (CLAUDE.md), decidida sempre antes
 * de chamar isto, nunca aqui. Jogos, condições de jogo e todos os outros dados por jogo nunca são
 * tocados — só as tabelas de configuração.
 */
export async function importarPacoteConfiguracao(pacote: PacoteConfiguracao): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.desportos,
      db.competicoes,
      db.guioes,
      db.condicoes,
      db.campos,
      db.configuracoesRelatorio,
      db.destaquesBulletGuiao,
      db.regulamentos,
      db.documentos,
      db.pastas,
    ],
    async () => {
      await Promise.all([
        db.desportos.clear(),
        db.competicoes.clear(),
        db.guioes.clear(),
        db.condicoes.clear(),
        db.campos.clear(),
        db.configuracoesRelatorio.clear(),
        db.destaquesBulletGuiao.clear(),
        db.regulamentos.clear(),
        db.documentos.clear(),
        db.pastas.clear(),
      ])
      await Promise.all([
        db.desportos.bulkPut(pacote.desportos),
        db.competicoes.bulkPut(pacote.competicoes),
        db.guioes.bulkPut(pacote.guioes),
        db.condicoes.bulkPut(pacote.condicoes),
        db.campos.bulkPut(pacote.campos),
        db.configuracoesRelatorio.bulkPut(pacote.configuracoesRelatorio),
        db.destaquesBulletGuiao.bulkPut(pacote.destaquesBulletGuiao),
        db.regulamentos.bulkPut(pacote.regulamentos.map((r) => ({ ...r, ficheiro: base64ParaBlob(r.ficheiro.base64, r.ficheiro.tipo) }))),
        db.documentos.bulkPut(pacote.documentos.map((d) => ({ ...d, ficheiro: base64ParaBlob(d.ficheiro.base64, d.ficheiro.tipo) }))),
        db.pastas.bulkPut(pacote.pastas ?? []),
      ])
    },
  )
}
