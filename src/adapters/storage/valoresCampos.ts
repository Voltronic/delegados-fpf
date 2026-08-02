import { db } from './db'
import { definirEstadoCondicao } from './condicoesJogo'
import type { EstadoValorCampo, ValorCampo } from '@/domain/campo'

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
