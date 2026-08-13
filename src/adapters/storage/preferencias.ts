import { db } from './db'

export async function tourVisto(): Promise<boolean> {
  const pref = await db.preferenciasApp.get('app')
  return pref?.tourVisto ?? false
}

export async function marcarTourVisto(): Promise<void> {
  await db.preferenciasApp.put({ id: 'app', tourVisto: true })
}
