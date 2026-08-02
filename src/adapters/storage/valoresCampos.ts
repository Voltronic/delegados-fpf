import { db } from './db'
import { definirEstadoCondicao } from './condicoesJogo'
import type { EstadoConfirmacaoAcao, EstadoValorCampo, ValorCampo } from '@/domain/campo'

export async function definirValorCampo(
  jogoId: string,
  campoId: string,
  valor: ValorCampo['valor'],
  equipa?: 'visitada' | 'visitante',
  nome?: string,
  estado: EstadoValorCampo = 'preenchido',
): Promise<void> {
  const candidatos = await db.valoresCampos.where('[jogoId+campoId]').equals([jogoId, campoId]).toArray()
  const existente = candidatos.find((v) => v.equipa === equipa)
  if (existente) {
    await db.valoresCampos.update(existente.id, { valor, nome, estado })
  } else {
    await db.valoresCampos.add({ id: crypto.randomUUID(), jogoId, campoId, equipa, valor, nome, estado })
  }

  if (typeof valor === 'boolean') {
    const condicoesDerivadas = (await db.condicoes.toArray()).filter((c) => c.campoOrigem === campoId)
    for (const condicao of condicoesDerivadas) {
      await definirEstadoCondicao(jogoId, condicao.id, valor ? 'sim' : 'nao', equipa)
    }
  }
}

/** Confirmação pós-jogo de uma entrada já declarada de um campo `confirmacaoPos: true` — nunca por equipa, essas listas não têm `ambito`. */
export async function definirConfirmacaoAcao(
  jogoId: string,
  campoId: string,
  entrada: string,
  estado: EstadoConfirmacaoAcao,
  nota?: string,
): Promise<void> {
  const candidatos = await db.valoresCampos.where('[jogoId+campoId]').equals([jogoId, campoId]).toArray()
  const existente = candidatos.find((v) => v.equipa === undefined)
  if (!existente) return
  await db.valoresCampos.update(existente.id, {
    confirmacoesAcoes: { ...existente.confirmacoesAcoes, [entrada]: { estado, nota } },
  })
}
