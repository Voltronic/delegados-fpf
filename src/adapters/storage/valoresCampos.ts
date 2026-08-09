import { db } from './db'
import { definirEstadoCondicao } from './condicoesJogo'
import type { EstadoConfirmacaoAcao, EstadoValorCampo, ValorCampo } from '@/domain/campo'

/**
 * Um valor "diz sim/não" de duas formas: booleano puro (`sim-nao`, `presenca`), ou objeto composto
 * com `estado: 'sim' | 'nao'` (`sim-nao-mal-usado`, `sim-nao-com-texto`, `policiamento`, ...) — os
 * tipos compostos guardam o detalhe extra junto, mas continuam a ser, no fundo, uma resposta
 * sim/não. `null` quando o valor não é nenhuma das duas formas (não desperta condição nenhuma).
 */
function estadoSimNao(valor: ValorCampo['valor']): 'sim' | 'nao' | null {
  if (typeof valor === 'boolean') return valor ? 'sim' : 'nao'
  if (valor && typeof valor === 'object' && !Array.isArray(valor) && 'estado' in valor) {
    const estado = (valor as { estado: unknown }).estado
    if (estado === 'sim' || estado === 'nao') return estado
  }
  return null
}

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

  const estadoDerivado = estadoSimNao(valor)
  if (estadoDerivado) {
    const condicoesDerivadas = (await db.condicoes.toArray()).filter((c) => c.campoOrigem === campoId)
    for (const condicao of condicoesDerivadas) {
      await definirEstadoCondicao(jogoId, condicao.id, estadoDerivado, equipa)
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

/** Como `definirConfirmacaoAcao`, mas para campos compostos `confirmacaoPos: true` (não listas) — uma só confirmação, não uma por entrada. */
export async function definirConfirmacaoComposta(
  jogoId: string,
  campoId: string,
  estado: EstadoConfirmacaoAcao,
  nota?: string,
): Promise<void> {
  const candidatos = await db.valoresCampos.where('[jogoId+campoId]').equals([jogoId, campoId]).toArray()
  const existente = candidatos.find((v) => v.equipa === undefined)
  if (!existente) return
  await db.valoresCampos.update(existente.id, { confirmacaoComposta: { estado, nota } })
}

/**
 * Associa (ou desassocia) um campo a um bullet — por guião, não por jogo: definir ou alterar uma
 * vez aplica-se a todos os jogos desse desporto, já criados ou futuros. `bulletId` a `null` volta
 * ao comportamento por omissão (campo sempre visível na apresentação), apagando a linha em vez de
 * a deixar com um valor vazio: sem linha nenhuma é o próprio estado "sempre visível", não há um
 * terceiro estado a guardar.
 */
export async function definirBulletDestaqueDoCampo(guiaoId: string, campoId: string, bulletId: string | null): Promise<void> {
  const existente = await db.destaquesBulletGuiao.where('[guiaoId+campoId]').equals([guiaoId, campoId]).first()
  if (bulletId === null) {
    if (existente) await db.destaquesBulletGuiao.delete(existente.id)
    return
  }
  if (existente) {
    await db.destaquesBulletGuiao.update(existente.id, { bulletId })
  } else {
    await db.destaquesBulletGuiao.add({ id: crypto.randomUUID(), guiaoId, campoId, bulletId })
  }
}
