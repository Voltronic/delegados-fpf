import { db } from './db'
import type { PreferenciasApp } from '@/domain/preferencias'

const OMISSAO: PreferenciasApp = { id: 'app', tourVisto: false, dicasEcraVistas: [] }

async function obterPreferencias(): Promise<PreferenciasApp> {
  const pref = await db.preferenciasApp.get('app')
  // `{ ...OMISSAO, ...pref }`: cobre também um `pref` gravado antes de `dicasEcraVistas` existir
  // (só tinha `tourVisto`) — nunca rebenta a ler `undefined.includes(...)` no lado da UI.
  return pref ? { ...OMISSAO, ...pref } : OMISSAO
}

export async function tourVisto(): Promise<boolean> {
  return (await obterPreferencias()).tourVisto
}

export async function marcarTourVisto(): Promise<void> {
  const atual = await obterPreferencias()
  await db.preferenciasApp.put({ ...atual, tourVisto: true })
}

export async function dicaEcraVista(ecraId: string): Promise<boolean> {
  return (await obterPreferencias()).dicasEcraVistas.includes(ecraId)
}

export async function marcarDicaEcraVista(ecraId: string): Promise<void> {
  const atual = await obterPreferencias()
  if (atual.dicasEcraVistas.includes(ecraId)) return
  await db.preferenciasApp.put({ ...atual, dicasEcraVistas: [...atual.dicasEcraVistas, ecraId] })
}
