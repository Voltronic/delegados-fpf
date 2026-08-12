import { db } from './db'
import type { FraseModelo, Fragmento } from '@/domain/fraseModelo'

export async function atualizarFrasesEFragmentos(
  id: string,
  frasesModelo: FraseModelo[],
  fragmentos: Fragmento[],
): Promise<void> {
  await db.configuracoesRelatorio.update(id, { frasesModelo, fragmentos })
}

/** Sobrescreve `dadosFicheiro` por inteiro — usado pelo editor de configuração do BOJ (`domain/boletim.ts`), e reutilizável pelo do Relatório de Ocorrências mais tarde. */
export async function atualizarDadosFicheiro(id: string, dadosFicheiro: unknown): Promise<void> {
  await db.configuracoesRelatorio.update(id, { dadosFicheiro })
}
