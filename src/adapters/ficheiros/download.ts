import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

function blobParaBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader()
    leitor.onloadend = () => resolve((leitor.result as string).split(',')[1] ?? '')
    leitor.onerror = () => reject(leitor.error ?? new Error('Falha ao ler o ficheiro'))
    leitor.readAsDataURL(blob)
  })
}

/**
 * Escreve o `Blob` na cache e abre a partilha nativa (mesmo padrão de `ficheiros/dfpf.ts`) — o
 * ecrã de partilha do Android já inclui sempre "Guardar em Ficheiros"/Drive/etc., por isso isto
 * é o "download" pedido: não há forma de gravar diretamente na pasta pública Transferências sem
 * permissões adicionais, e o utilizador escolhe o destino de qualquer forma.
 */
export async function descarregarFicheiro(blob: Blob, nomeFicheiro: string): Promise<void> {
  const base64 = await blobParaBase64(blob)
  await Filesystem.writeFile({ path: nomeFicheiro, data: base64, directory: Directory.Cache })
  const { uri } = await Filesystem.getUri({ path: nomeFicheiro, directory: Directory.Cache })
  await Share.share({ title: nomeFicheiro, url: uri, dialogTitle: 'Guardar ficheiro' })
}

/** "jpg" por omissão (fotos da app são sempre JPEG, `comprimirImagem`) — só distingue PDF e PNG, que são os outros tipos guardados. */
export function extensaoDoTipo(tipo: string): string {
  if (tipo === 'application/pdf') return 'pdf'
  if (tipo === 'image/png') return 'png'
  return 'jpg'
}
