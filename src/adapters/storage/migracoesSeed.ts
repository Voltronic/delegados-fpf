import { db } from './db'

interface MigracaoSeed {
  id: string
  aplicar: () => Promise<void>
}

/**
 * A semeadura por linha (`importarLinhasEmFalta`, em `seedImport.ts`) só acrescenta linhas com
 * `id` novo — nunca altera uma linha já existente, para nunca sobrescrever em silêncio uma edição
 * já feita pelo utilizador (regra 7 do `CLAUDE.md`). Quando uma alteração de seed precisa mesmo de
 * mudar algo DENTRO de uma linha que já existe em dispositivos usados antes (ex.: um bullet novo
 * dentro do guião de futebol, já semeado desde a primeira versão), a única forma segura é uma
 * migração explícita e testada — ao estilo do `versaoEsquema` dos jogos — que corre no máximo uma
 * vez por dispositivo. Cada migração tem de ser idempotente (verificar se o alvo já tem a alteração
 * antes de a aplicar) e tolerante a o alvo já não existir (ex.: o utilizador apagou/editou o bullet
 * entretanto) — nunca deve rebentar o arranque da app.
 *
 * Lista nunca se apaga, só cresce — histórico de todas as migrações já feitas, mesmo as antigas.
 */
const MIGRACOES: MigracaoSeed[] = [
  {
    // Ponto 103 do ESTADO.md: condição "Protocolo multibolas" muda o texto de um bullet do guião
    // de futebol e a etiqueta de uma verificação — ambas dentro de linhas (guiao-futebol, futebol)
    // que já existiam em qualquer dispositivo usado antes desta versão.
    id: '2026-08-07-protocolo-multibolas',
    aplicar: async () => {
      const guiaoFutebol = await db.guioes.get('guiao-futebol')
      const slide = guiaoFutebol?.slides.find((s) => s.tema === 'Diretor de Campo')
      const bullet = slide?.bullets.find((b) => b.texto === 'Relembrar comportamento linear')
      if (guiaoFutebol && bullet && !bullet.textoAlternativo) {
        bullet.textoAlternativo = {
          condicao: { id: 'protocolo-multibolas', quando: 'sim' },
          texto: 'Protocolo multibolas',
          descricao: 'Relembrar o procedimento',
        }
        await db.guioes.update('guiao-futebol', { slides: guiaoFutebol.slides })
      }

      const futebol = await db.desportos.get('futebol')
      const item = futebol?.catalogoVerificacoes.find((i) => i.id === 'apanha-bolas')
      if (futebol && item && !item.etiquetaAlternativa) {
        item.etiquetaAlternativa = {
          condicao: { id: 'protocolo-multibolas', quando: 'sim' },
          etiqueta: 'Equipa de apanha-bolas presente e com coletes (protocolo multibolas)',
        }
        await db.desportos.update('futebol', { catalogoVerificacoes: futebol.catalogoVerificacoes })
      }
    },
  },
  {
    // A migração anterior só corrige `db.guioes` (o molde) — um jogo já criado tem a sua própria
    // cópia congelada (`Jogo.guiaoCongelado`, "editar o guião original nunca altera jogos
    // passados"), por isso não apanhava a correção mesmo depois da migração acima correr. Aqui é
    // seguro tocar em jogos já criados só porque `textoAlternativo` é um campo completamente novo —
    // nenhum jogo alguma vez teve forma de o editar, por isso não há edição nenhuma a arriscar
    // sobrescrever (confirmado com o utilizador antes de escrever isto, exceção à regra geral).
    id: '2026-08-07-protocolo-multibolas-jogos-existentes',
    aplicar: async () => {
      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        const slide = jogo.guiaoCongelado.slides.find((s) => s.tema === 'Diretor de Campo')
        const bullet = slide?.bullets.find((b) => b.texto === 'Relembrar comportamento linear')
        if (!bullet || bullet.textoAlternativo) continue
        bullet.textoAlternativo = {
          condicao: { id: 'protocolo-multibolas', quando: 'sim' },
          texto: 'Protocolo multibolas',
          descricao: 'Relembrar o procedimento',
        }
        await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
]

export async function aplicarMigracoesSeed(): Promise<void> {
  const jaAplicadas = new Set((await db.seedMigracoesAplicadas.toCollection().primaryKeys()) as string[])
  for (const migracao of MIGRACOES) {
    if (jaAplicadas.has(migracao.id)) continue
    await migracao.aplicar()
    // `put`, não `add`: em desenvolvimento o StrictMode invoca o efeito de arranque duas vezes,
    // e duas chamadas concorrentes marcavam a mesma migração como aplicada ao mesmo tempo — `add`
    // rebentava com "Key already exists" na segunda escrita. Seguro fazer duas vezes seguidas
    // (mesmo em produção, onde isto nunca duplica) porque cada migração já é idempotente por
    // contrato (verifica se o alvo já tem a alteração antes de a aplicar).
    await db.seedMigracoesAplicadas.put({ id: migracao.id })
  }
}
