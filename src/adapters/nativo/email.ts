import { Capacitor, registerPlugin } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { blobParaBase64 } from '@/adapters/ficheiros/blobBase64'

interface EmailPluginApi {
  enviar(opcoes: { destinatario: string; assunto: string; corpo: string; anexos: string[] }): Promise<void>
}

/** Plugin nativo próprio (`android/.../EmailPlugin.java`) — o `@capacitor/share` já usado na app não suporta destinatário. */
const EmailPlugin = registerPlugin<EmailPluginApi>('Email')

export function envioEmailDisponivel(): boolean {
  return Capacitor.getPlatform() === 'android'
}

export interface AnexoParaEmail {
  nome: string
  ficheiro: Blob
}

/**
 * Abre a app de email do telemóvel com `assunto`/`corpo`/`anexos` já preenchidos — nunca envia
 * nada sozinho, sem servidor nem serviço de email nenhum (regra: custo zero, tudo no dispositivo).
 * `destinatario` é opcional — sem ele, o campo "Para" fica em branco, para o delegado escolher
 * (ex.: enviar o BOJ a si próprio ou a quem entender, sem endereço fixo institucional). Cada anexo
 * é escrito primeiro na cache (mesmo padrão de `ficheiros/download.ts`) — o plugin nativo só
 * recebe caminhos, nunca `Blob`s (a ponte do Capacitor não passa binário diretamente).
 */
export async function enviarPorEmail(destinatario: string, assunto: string, corpo: string, anexos: AnexoParaEmail[]): Promise<void> {
  if (!envioEmailDisponivel()) return
  const caminhos: string[] = []
  for (const anexo of anexos) {
    const base64 = await blobParaBase64(anexo.ficheiro)
    const path = `email-${crypto.randomUUID()}-${anexo.nome}`
    await Filesystem.writeFile({ path, data: base64, directory: Directory.Cache })
    const { uri } = await Filesystem.getUri({ path, directory: Directory.Cache })
    caminhos.push(uri)
  }
  await EmailPlugin.enviar({ destinatario, assunto, corpo, anexos: caminhos })
}
