import type { Fase } from './jogo'
import type { TipoCampo } from './campo'

export const TIPOS_CAMPO: { valor: TipoCampo; etiqueta: string }[] = [
  { valor: 'texto', etiqueta: 'Texto' },
  { valor: 'numero', etiqueta: 'Número' },
  { valor: 'sim-nao', etiqueta: 'Sim / Não' },
  { valor: 'sim-nao-naoutilizado', etiqueta: 'Sim / Não / Não utilizado' },
  { valor: 'selecao', etiqueta: 'Seleção' },
  { valor: 'presenca', etiqueta: 'Presença' },
  { valor: 'escala-qualitativa', etiqueta: 'Escala qualitativa' },
  { valor: 'lista-repetivel', etiqueta: 'Lista repetível' },
  { valor: 'lista-numerica-com-soma', etiqueta: 'Lista numérica com soma' },
]

const ROTULOS_FASE: Record<Fase, string> = {
  pre: 'Pré-jogo',
  reuniao: 'Reunião',
  jogo: 'Jogo',
  pos: 'Pós-jogo',
}

export function rotuloFase(fase: Fase): string {
  return ROTULOS_FASE[fase]
}

export function nomeFoto(numero: number): string {
  return `foto_${numero}`
}

export function slugificar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function formatarDataHora(iso: string): string {
  if (!iso) return ''
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return iso
  return new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(data)
}
