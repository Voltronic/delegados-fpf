import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { App } from '@capacitor/app'
import type { PluginListenerHandle } from '@capacitor/core'

const NOME_FICHEIRO_TESTE = 'delegado-fpf-teste.dfpf'

export async function exportarFicheiroTeste(): Promise<void> {
  const conteudo = JSON.stringify(
    { versaoEsquema: 1, espigao: 'partilha .dfpf', criadoEm: new Date().toISOString() },
    null,
    2,
  )

  await Filesystem.writeFile({
    path: NOME_FICHEIRO_TESTE,
    data: conteudo,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  })

  const { uri } = await Filesystem.getUri({ path: NOME_FICHEIRO_TESTE, directory: Directory.Cache })

  await Share.share({
    title: 'Ficheiro de teste .dfpf',
    url: uri,
    dialogTitle: 'Enviar ficheiro de jogo',
  })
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
