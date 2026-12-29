import { db } from './db'
import { definirEstadoCondicao } from './condicoesJogo'
import { definirValorPerfilEquipa } from './perfilEquipa'
import {
  CAMPO_ASSISTENCIA,
  CAMPO_LINEUP,
  CAMPO_LINEUP_FINAL,
  CAMPO_MATCHCENTER_LINEUP_FINAL,
  CAMPO_RESULTADO_FINAL,
  MINUTOS_AVISO_LINEUP_FINAL,
  procedimentoPendente,
} from './jogos'
import { CAMPOS_REUTILIZAVEIS_POR_EQUIPA, valorTemConteudo } from '@/domain/campo'
import type { EstadoConfirmacaoAcao, EstadoValorCampo, ValorCampo } from '@/domain/campo'
import {
  agendarAvisoLineupFinalPendente,
  cancelarAvisoAssistenciaPendente,
  cancelarAvisoLineupFinalPendente,
  cancelarAvisoLineupPendente,
  cancelarAvisoResultado,
} from '@/adapters/nativo/notificacoesJogo'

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

/**
 * Uma resposta `'preenchido'` a um dos `CAMPOS_REUTILIZAVEIS_POR_EQUIPA` atualiza também a ficha da
 * Equipa correspondente (`valoresPerfilEquipa`) — sem isto, o único sítio a preencher essa ficha
 * era o ecrã de Configuração dedicado, nunca um jogo real (pedido/reportado pelo utilizador: "cliquei
 * em presente mas não me aparece já pré-configurado o nome... não era suposto?", depois confirmado
 * como regra geral: "tudo o que for feito nos jogos reais... deve atualizar automaticamente a ficha
 * da equipa"). Nunca sincroniza a partir de `'sugerido'` (evitava um ciclo: a sugestão reescrevia-se
 * a si própria) nem de outros estados incompletos. Exportada porque `definirValorCampo` (abaixo,
 * cobre todo o preenchimento ao vivo — Pendentes, Reunião, Condições) e `importarPacoteJogo`
 * (`adapters/ficheiros/dfpf.ts`, um jogo recebido de outro dispositivo é também um "jogo real")
 * chamam-na da mesma forma.
 */
export async function sincronizarPerfilEquipa(
  jogoId: string,
  campoId: string,
  valor: ValorCampo['valor'],
  equipa: 'visitada' | 'visitante' | undefined,
  nome: string | undefined,
): Promise<void> {
  if (!CAMPOS_REUTILIZAVEIS_POR_EQUIPA.includes(campoId)) return
  const [campo, jogo] = await Promise.all([db.campos.get(campoId), db.jogos.get(jogoId)])
  if (!campo || !jogo) return

  if (campo.ambito === 'por-equipa') {
    const equipaId = equipa === 'visitada' ? jogo.equipaVisitadaId : equipa === 'visitante' ? jogo.equipaVisitanteId : undefined
    if (equipaId) await definirValorPerfilEquipa(equipaId, campoId, valor, nome)
    return
  }

  // Campos sem `ambito` são sempre sobre a organização/infraestrutura de quem joga em casa — nunca
  // sincronizados a partir de uma resposta dada do lado da equipa visitante.
  if (equipa === 'visitante') return
  await definirValorPerfilEquipa(jogo.equipaVisitadaId, campoId, valor, nome)
}

/**
 * Direção contrária de `valoresIniciaisDoJogo` (que copia `Jogo.estadio` → campo "Local" só na
 * criação do jogo): responder a um campo com `preenchimentoAutomatico: 'estadio'` (normalmente
 * "Local", na Reunião) atualiza também `Jogo.estadio` — sem isto, um jogo criado sem Estádio
 * preenchido nunca o recebia depois, e o cabeçalho do BOJ (`geracaoBoj.ts`, lê sempre `Jogo.estadio`
 * direto, nunca o `ValorCampo`) ficava para sempre em branco mesmo respondendo a "Local". Só copia
 * texto não vazio — nunca apaga um Estádio já escrito com uma resposta vazia. Também atualiza a
 * ficha da equipa visitada (`valoresPerfilEquipa`, mesmo campoId — "Local" fica fora de
 * `CAMPOS_REUTILIZAVEIS_POR_EQUIPA` de propósito, ver nota em `criarJogo`) para a sugestão de
 * Estádio em `NovoJogoDialog.tsx` sobreviver a `eliminarJogo`.
 */
async function sincronizarEstadioJogo(jogoId: string, campoId: string, valor: ValorCampo['valor']): Promise<void> {
  if (typeof valor !== 'string' || !valor.trim()) return
  const campo = await db.campos.get(campoId)
  if (campo?.preenchimentoAutomatico !== 'estadio') return
  const jogo = await db.jogos.get(jogoId)
  if (!jogo) return
  await db.jogos.update(jogoId, { estadio: valor, atualizadoEm: new Date().toISOString() })
  await definirValorPerfilEquipa(jogo.equipaVisitadaId, campoId, valor)
}

/**
 * Responder a "Fazer e enviar lineup final" agenda o aviso de "Enviar mensagem no Matchcenter de
 * envio de lineup final" para `MINUTOS_AVISO_LINEUP_FINAL` depois — pedido do utilizador, mesma
 * ideia de `avisarSeResultadoFinalPendente` (`adapters/storage/jogos.ts`), mas despoletado por
 * responder a um campo, não por uma transição do próprio jogo. Só agenda se esse procedimento
 * ainda estiver mesmo por fazer (`procedimentoPendente`) — sem isto, reagendaria sempre que o
 * delegado voltasse a tocar em "Fazer e enviar lineup final" (ex.: trocar o anexo), mesmo já tendo
 * enviado a mensagem entretanto.
 */
async function agendarAvisoLineupFinalSeNecessario(jogoId: string): Promise<void> {
  if (!(await procedimentoPendente(jogoId, CAMPO_MATCHCENTER_LINEUP_FINAL))) return
  const jogo = await db.jogos.get(jogoId)
  if (!jogo) return
  const instante = new Date(Date.now() + MINUTOS_AVISO_LINEUP_FINAL * 60_000).toISOString()
  await agendarAvisoLineupFinalPendente(jogoId, jogo.numero, instante)
}

/**
 * Responder a um dos quatro procedimentos com aviso agendado à frente (lineups antes do jogo,
 * assistência ao minuto 60, resultado final 10 min depois de terminar, mensagem de envio de lineup
 * final 10 min depois de "Fazer e enviar lineup final") cancela esse aviso — sem isto, o delegado
 * que já enviou a mensagem continuava a receber o lembrete de "não esquecer" na mesma. "Resultado
 * ao intervalo" fica de fora de propósito: o aviso desse é sempre imediato (ao entrar na 2.ª parte,
 * `avisarSeResultadoIntervaloPendente`, `adapters/storage/jogos.ts`), nunca fica agendado para o
 * futuro — nada para cancelar.
 */
async function sincronizarAvisosProcedimento(jogoId: string, campoId: string, valor: ValorCampo['valor']): Promise<void> {
  if (
    campoId !== CAMPO_LINEUP &&
    campoId !== CAMPO_ASSISTENCIA &&
    campoId !== CAMPO_RESULTADO_FINAL &&
    campoId !== CAMPO_LINEUP_FINAL &&
    campoId !== CAMPO_MATCHCENTER_LINEUP_FINAL
  ) {
    return
  }
  const campo = await db.campos.get(campoId)
  if (!campo || !valorTemConteudo(campo, { valor, estado: 'preenchido' })) return

  if (campoId === CAMPO_LINEUP) {
    await cancelarAvisoLineupPendente(jogoId).catch((e) => console.error('Falha ao cancelar aviso de lineups pendente', e))
  } else if (campoId === CAMPO_ASSISTENCIA) {
    await cancelarAvisoAssistenciaPendente(jogoId).catch((e) => console.error('Falha ao cancelar aviso de assistência pendente', e))
  } else if (campoId === CAMPO_RESULTADO_FINAL) {
    await cancelarAvisoResultado(jogoId, 'final').catch((e) => console.error('Falha ao cancelar aviso de resultado final', e))
  } else if (campoId === CAMPO_LINEUP_FINAL) {
    await agendarAvisoLineupFinalSeNecessario(jogoId).catch((e) => console.error('Falha ao agendar aviso de envio de lineup final pendente', e))
  } else {
    await cancelarAvisoLineupFinalPendente(jogoId).catch((e) => console.error('Falha ao cancelar aviso de envio de lineup final', e))
  }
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

  if (estado === 'preenchido') {
    await sincronizarPerfilEquipa(jogoId, campoId, valor, equipa, nome)
    await sincronizarEstadioJogo(jogoId, campoId, valor)
    await sincronizarAvisosProcedimento(jogoId, campoId, valor)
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
