import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { App } from '@capacitor/app'
import type { PluginListenerHandle } from '@capacitor/core'
import { db } from '@/adapters/storage/db'
import { CAMPO_LOCAL, encontrarOuCriarClube, encontrarOuCriarEquipa } from '@/adapters/storage/jogos'
import { sincronizarPerfilEquipa } from '@/adapters/storage/valoresCampos'
import { definirValorPerfilEquipa } from '@/adapters/storage/perfilEquipa'
import { VERSAO_ESQUEMA_ATUAL, compararVersaoEsquema } from '@/domain/versaoEsquema'
import type {
  Anexo,
  CondicaoJogo,
  Evento,
  Foto,
  Jogo,
  Ocorrencia,
  PontoValidar,
  RegistoBoj,
  Relatorio,
  Verificacao,
} from '@/domain/jogo'
import type { ValorCampo } from '@/domain/campo'
import { base64ParaBlob, blobParaBase64 } from './blobBase64'

interface FicheiroBlob {
  base64: string
  tipo: string
}

/**
 * Snapshot de um jogo e tudo o que lhe pertence — as mesmas tabelas já limpas por `eliminarJogo`
 * (`jogos.ts`), lidas em vez de apagadas. Nomes dos clubes em vez dos ids de `Equipa`/`Clube`: o
 * mesmo clube pode ter sido criado com um id diferente em cada dispositivo (`encontrarOuCriarClube`
 * cria por conta própria, nunca com um id partilhado) — reconciliar por nome ao importar evita
 * clubes duplicados.
 */
export interface PacoteJogo {
  versaoEsquema: number
  jogo: Jogo
  nomeClubeVisitado: string
  nomeClubeVisitante: string
  condicoesJogo: CondicaoJogo[]
  valoresCampos: ValorCampo[]
  pontosValidar: PontoValidar[]
  verificacoes: Verificacao[]
  registosBoj: RegistoBoj[]
  anexos: (Omit<Anexo, 'ficheiro'> & { ficheiro: FicheiroBlob })[]
  eventos: Evento[]
  ocorrencias: Ocorrencia[]
  relatorios: Relatorio[]
  fotos: (Omit<Foto, 'blob'> & { blob: FicheiroBlob })[]
}

async function nomeClubeDaEquipa(equipaId: string): Promise<string> {
  const equipa = await db.equipas.get(equipaId)
  const clube = equipa && (await db.clubes.get(equipa.clubeId))
  return clube?.nome ?? ''
}

async function montarPacoteJogo(jogoId: string): Promise<PacoteJogo> {
  const jogo = await db.jogos.get(jogoId)
  if (!jogo) throw new Error('Jogo não encontrado')

  const [
    nomeClubeVisitado,
    nomeClubeVisitante,
    condicoesJogo,
    valoresCampos,
    pontosValidar,
    verificacoes,
    registosBoj,
    anexos,
    eventos,
    ocorrencias,
    relatorios,
    fotos,
  ] = await Promise.all([
    nomeClubeDaEquipa(jogo.equipaVisitadaId),
    nomeClubeDaEquipa(jogo.equipaVisitanteId),
    db.condicoesJogo.where('jogoId').equals(jogoId).toArray(),
    db.valoresCampos.where('jogoId').equals(jogoId).toArray(),
    db.pontosValidar.where('jogoId').equals(jogoId).toArray(),
    db.verificacoes.where('jogoId').equals(jogoId).toArray(),
    db.registosBoj.where('jogoId').equals(jogoId).toArray(),
    db.anexos.where('jogoId').equals(jogoId).toArray(),
    db.eventos.where('jogoId').equals(jogoId).toArray(),
    db.ocorrencias.where('jogoId').equals(jogoId).toArray(),
    db.relatorios.where('jogoId').equals(jogoId).toArray(),
    db.fotos.where('jogoId').equals(jogoId).toArray(),
  ])

  return {
    versaoEsquema: VERSAO_ESQUEMA_ATUAL,
    jogo,
    nomeClubeVisitado,
    nomeClubeVisitante,
    condicoesJogo,
    valoresCampos,
    pontosValidar,
    verificacoes,
    registosBoj,
    anexos: await Promise.all(
      anexos.map(async (a) => ({ ...a, ficheiro: { base64: await blobParaBase64(a.ficheiro), tipo: a.ficheiro.type } })),
    ),
    eventos,
    ocorrencias,
    relatorios,
    fotos: await Promise.all(fotos.map(async (f) => ({ ...f, blob: { base64: await blobParaBase64(f.blob), tipo: f.blob.type } }))),
  }
}

function nomeFicheiroJogo(jogo: Jogo): string {
  const data = jogo.dataHora.slice(0, 10)
  const numero = jogo.numero.trim() || jogo.id.slice(0, 8)
  return `jogo-${numero}-${data}.dfpf`.replace(/[/\\]/g, '-')
}

/** Exporta um jogo e abre a partilha nativa do Android — o ecrã de partilha já inclui Quick Share, Bluetooth, WhatsApp, etc. */
export async function exportarJogo(jogoId: string): Promise<void> {
  const pacote = await montarPacoteJogo(jogoId)
  const nomeFicheiro = nomeFicheiroJogo(pacote.jogo)
  await Filesystem.writeFile({ path: nomeFicheiro, data: JSON.stringify(pacote), directory: Directory.Cache, encoding: Encoding.UTF8 })
  const { uri } = await Filesystem.getUri({ path: nomeFicheiro, directory: Directory.Cache })
  await Share.share({ title: nomeFicheiro, url: uri, dialogTitle: 'Enviar jogo' })
}

export interface FicheiroDfpfRecebido {
  uri: string
  conteudo: string | null
  erroLeitura: string | null
}

export function ehUriDfpf(uri: string): boolean {
  return uri.toLowerCase().endsWith('.dfpf')
}

export async function lerFicheiroDfpfRecebido(uri: string): Promise<FicheiroDfpfRecebido> {
  try {
    const { data } = await Filesystem.readFile({ path: uri, encoding: Encoding.UTF8 })
    return { uri, conteudo: typeof data === 'string' ? data : null, erroLeitura: null }
  } catch (e) {
    return { uri, conteudo: null, erroLeitura: e instanceof Error ? e.message : 'Falha ao ler o ficheiro' }
  }
}

export async function ouvirRececaoDfpf(
  aoReceber: (ficheiro: FicheiroDfpfRecebido) => void,
): Promise<PluginListenerHandle> {
  return App.addListener('appUrlOpen', (evento) => {
    if (!ehUriDfpf(evento.url)) return
    lerFicheiroDfpfRecebido(evento.url).then(aoReceber)
  })
}

/** `undefined` se o ficheiro não for um `.dfpf` válido — nunca deixa passar um jogo a meio ou corrompido (regra do `versaoEsquema`: nunca importar parcialmente). */
export function lerPacoteJogo(conteudo: string): PacoteJogo {
  let pacote: PacoteJogo
  try {
    pacote = JSON.parse(conteudo)
  } catch {
    throw new Error('Ficheiro inválido — não é um .dfpf reconhecível.')
  }
  if (typeof pacote?.versaoEsquema !== 'number' || !pacote.jogo?.id) {
    throw new Error('Ficheiro inválido — não é um .dfpf reconhecível.')
  }
  const resultado = compararVersaoEsquema(pacote.versaoEsquema)
  if (resultado === 'recusar') {
    throw new Error('Este jogo foi exportado por uma versão mais recente da app — atualiza a app antes de importar.')
  }
  // 'migrar': nenhuma migração definida ainda (só existe a versão 1 até hoje) — quando uma
  // versão 2 aparecer, aplicar aqui a função de migração explícita antes de continuar.
  return pacote
}

/**
 * Escreve o pacote na base de dados local — sempre que chamada, substitui por completo qualquer
 * versão já existente deste jogo (quem chama já decidiu isso, ex.: "manter o mais recente" numa
 * confirmação de duplicado — regra 5 do `CLAUDE.md`, nunca decidido em silêncio aqui). Equipas
 * reconciliadas pelo nome (nunca pelo id de origem, que pode não bater certo com o clube local).
 */
export async function importarPacoteJogo(pacote: PacoteJogo): Promise<void> {
  const clubeVisitadoId = await encontrarOuCriarClube(pacote.nomeClubeVisitado)
  const clubeVisitanteId = await encontrarOuCriarClube(pacote.nomeClubeVisitante)
  const equipaVisitadaId = await encontrarOuCriarEquipa(clubeVisitadoId, pacote.jogo.competicaoId)
  const equipaVisitanteId = await encontrarOuCriarEquipa(clubeVisitanteId, pacote.jogo.competicaoId)
  const jogo: Jogo = { ...pacote.jogo, equipaVisitadaId, equipaVisitanteId }
  const jogoId = jogo.id

  await db.transaction(
    'rw',
    [
      db.jogos,
      db.condicoesJogo,
      db.valoresCampos,
      db.pontosValidar,
      db.verificacoes,
      db.registosBoj,
      db.anexos,
      db.eventos,
      db.ocorrencias,
      db.relatorios,
      db.fotos,
    ],
    async () => {
      // Limpa tudo o que já existisse localmente para este jogo antes de reescrever — sem isto,
      // uma linha apagada no dispositivo de origem depois da última cópia (ex.: uma foto) ficava
      // órfã aqui, nunca removida por um `bulkPut` (que só sobrescreve pelo id, nunca apaga o que
      // já não vem no pacote).
      await Promise.all([
        db.condicoesJogo.where('jogoId').equals(jogoId).delete(),
        db.valoresCampos.where('jogoId').equals(jogoId).delete(),
        db.pontosValidar.where('jogoId').equals(jogoId).delete(),
        db.verificacoes.where('jogoId').equals(jogoId).delete(),
        db.registosBoj.where('jogoId').equals(jogoId).delete(),
        db.anexos.where('jogoId').equals(jogoId).delete(),
        db.eventos.where('jogoId').equals(jogoId).delete(),
        db.ocorrencias.where('jogoId').equals(jogoId).delete(),
        db.relatorios.where('jogoId').equals(jogoId).delete(),
        db.fotos.where('jogoId').equals(jogoId).delete(),
      ])
      await Promise.all([
        db.jogos.put(jogo),
        db.condicoesJogo.bulkPut(pacote.condicoesJogo),
        db.valoresCampos.bulkPut(pacote.valoresCampos),
        db.pontosValidar.bulkPut(pacote.pontosValidar),
        db.verificacoes.bulkPut(pacote.verificacoes),
        db.registosBoj.bulkPut(pacote.registosBoj),
        db.anexos.bulkPut(pacote.anexos.map((a) => ({ ...a, ficheiro: base64ParaBlob(a.ficheiro.base64, a.ficheiro.tipo) }))),
        db.eventos.bulkPut(pacote.eventos),
        db.ocorrencias.bulkPut(pacote.ocorrencias),
        db.relatorios.bulkPut(pacote.relatorios),
        db.fotos.bulkPut(pacote.fotos.map((f) => ({ ...f, blob: base64ParaBlob(f.blob.base64, f.blob.tipo) }))),
      ])
    },
  )

  // Um jogo recebido de outro dispositivo é também um "jogo real" — as respostas já preenchidas
  // aos campos reutilizáveis atualizam a ficha da equipa da mesma forma que atualizariam se
  // tivessem sido respondidas aqui (`sincronizarPerfilEquipa`, mesma função usada por
  // `definirValorCampo`). Fora da transação de cima: lê/escreve tabelas (`db.campos`,
  // `db.valoresPerfilEquipa`) que não fazem parte dela.
  for (const v of pacote.valoresCampos) {
    if (v.estado === 'preenchido') await sincronizarPerfilEquipa(jogoId, v.campoId, v.valor, v.equipa, v.nome)
  }

  // "Local" (Estádio) fica de fora de `CAMPOS_REUTILIZAVEIS_POR_EQUIPA` de propósito (ver
  // `criarJogo`, `jogos.ts`) — `sincronizarPerfilEquipa` acima nunca o cobre, por isso precisa
  // desta mesma sincronização direta aqui. Bug real corrigido, pedido do utilizador: "criei um jogo
  // da liga bpi [noutro dispositivo], depois copiei o jogo para este dispositivo, criei outro
  // também do mesmo clube a jogar em casa e não apareceu o estádio pré-preenchido" — sem isto, um
  // jogo recebido de outro dispositivo nunca alimentava a ficha da equipa com o Estádio, ao
  // contrário de um jogo criado diretamente neste dispositivo.
  if (jogo.estadio.trim()) {
    await definirValorPerfilEquipa(equipaVisitadaId, CAMPO_LOCAL, jogo.estadio)
  }
}
