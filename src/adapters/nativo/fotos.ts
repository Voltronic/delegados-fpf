import { Camera, MediaTypeSelection } from '@capacitor/camera'

async function webPathParaBlob(webPath: string | undefined): Promise<Blob> {
  if (!webPath) throw new Error('Sem imagem devolvida')
  const resposta = await fetch(webPath)
  return resposta.blob()
}

/** Redimensiona e recomprime para JPEG — aplicado sempre, câmara ou galeria. */
export async function comprimirImagem(blob: Blob, larguraMaxima = 1600, qualidade = 0.8): Promise<Blob> {
  const bitmap = await createImageBitmap(blob)
  const fator = Math.min(1, larguraMaxima / bitmap.width)
  const largura = Math.round(bitmap.width * fator)
  const altura = Math.round(bitmap.height * fator)

  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  const contexto = canvas.getContext('2d')
  if (!contexto) throw new Error('Canvas sem contexto 2D')
  contexto.drawImage(bitmap, 0, 0, largura, altura)
  bitmap.close()

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (resultado) => (resultado ? resolve(resultado) : reject(new Error('Falha ao comprimir a imagem'))),
      'image/jpeg',
      qualidade,
    )
  })
}

export async function capturarFotoComCamara(): Promise<Blob> {
  const resultado = await Camera.takePhoto({ quality: 90 })
  const bruto = await webPathParaBlob(resultado.webPath)
  return comprimirImagem(bruto)
}

export async function escolherFotoDaGaleria(): Promise<Blob> {
  const { results } = await Camera.chooseFromGallery({ mediaType: MediaTypeSelection.Photo, quality: 90 })
  const primeira = results[0]
  if (!primeira) throw new Error('Nenhuma imagem escolhida')
  const bruto = await webPathParaBlob(primeira.webPath)
  return comprimirImagem(bruto)
}
