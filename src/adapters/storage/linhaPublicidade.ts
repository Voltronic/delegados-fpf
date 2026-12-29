import { db } from './db'

/** Ficheiro da linha de publicidade deste jogo — `null` se ainda não houver nenhum (nem direto, nem sugerido da ficha da equipa). */
export async function obterLinhaPublicidade(jogoId: string) {
  return (await db.linhaPublicidade.where('jogoId').equals(jogoId).first()) ?? null
}

/** Ficha reutilizável da equipa (clube+competição) — usada por `criarJogo` para pré-preencher jogos novos, e pelo ecrã de configuração de equipas, se algum dia precisar de mostrar/limpar o ficheiro guardado. */
export async function obterLinhaPublicidadeEquipa(equipaId: string) {
  return (await db.linhaPublicidadeEquipa.where('equipaId').equals(equipaId).first()) ?? null
}

async function definirLinhaPublicidadeEquipa(equipaId: string, ficheiro: Blob): Promise<void> {
  const existente = await obterLinhaPublicidadeEquipa(equipaId)
  if (existente) {
    await db.linhaPublicidadeEquipa.update(existente.id, { ficheiro, atualizadoEm: new Date().toISOString() })
  } else {
    await db.linhaPublicidadeEquipa.add({ id: crypto.randomUUID(), equipaId, ficheiro, atualizadoEm: new Date().toISOString() })
  }
}

/**
 * Define o ficheiro deste jogo (upload direto, ou trocar um já existente/sugerido) — fica sempre
 * `'preenchido'`, nunca `'sugerido'` (só `criarJogo` grava sugestões). Sincroniza sempre com a
 * ficha da equipa (mesma regra de `sincronizarPerfilEquipa`, `valoresCampos.ts` — tudo o que for
 * confirmado num jogo real atualiza automaticamente a ficha, para os próximos jogos da mesma
 * equipa como visitada já nascerem com este ficheiro).
 */
export async function definirLinhaPublicidade(jogoId: string, equipaVisitadaId: string, ficheiro: Blob): Promise<void> {
  const existente = await obterLinhaPublicidade(jogoId)
  if (existente) {
    await db.linhaPublicidade.update(existente.id, { ficheiro, estado: 'preenchido' })
  } else {
    await db.linhaPublicidade.add({ id: crypto.randomUUID(), jogoId, ficheiro, estado: 'preenchido', criadoEm: new Date().toISOString() })
  }
  await definirLinhaPublicidadeEquipa(equipaVisitadaId, ficheiro)
}

/** Aceita a sugestão tal como está — sem trocar o ficheiro, só confirma (mesmo "aceitar ou trocar" do `definirLinhaPublicidade`, mas sem exigir uma troca primeiro). Sincroniza a ficha da equipa na mesma — mesmo já vindo de lá, mantém `atualizadoEm` fresco. */
export async function aceitarLinhaPublicidadeSugerida(jogoId: string, equipaVisitadaId: string): Promise<void> {
  const atual = await obterLinhaPublicidade(jogoId)
  if (!atual) return
  await db.linhaPublicidade.update(atual.id, { estado: 'preenchido' })
  await definirLinhaPublicidadeEquipa(equipaVisitadaId, atual.ficheiro)
}

/** Remove o ficheiro deste jogo — nunca mexe na ficha da equipa (remover para este jogo em concreto não significa que os próximos jogos desta equipa deixem de ter sugestão). */
export async function removerLinhaPublicidade(jogoId: string): Promise<void> {
  const atual = await obterLinhaPublicidade(jogoId)
  if (atual) await db.linhaPublicidade.delete(atual.id)
}
