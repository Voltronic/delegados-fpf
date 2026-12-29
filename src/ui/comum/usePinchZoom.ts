import { useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

export interface TransformacaoZoom {
  escala: number
  x: number
  y: number
}

export interface OpcoesPinchZoom {
  escalaMax?: number
  escalaDuploToque?: number
}

const ESCALA_MIN = 1
const JANELA_DUPLO_TOQUE_MS = 300

/**
 * Zoom por pinça + duplo toque + arrasto sobre `transform` CSS — extraído de `PreviewImagem.tsx`
 * (zoom de fotos/anexos) para ser reutilizado por qualquer preview em ecrã inteiro com o mesmo
 * gesto (imagem, canvas de PDF, ...). Mantém o ponto entre os dedos fixo no ecrã ao fazer pinça
 * (nunca só o centro); duplo toque alterna entre 1x e `escalaDuploToque`; um dedo arrasta enquanto
 * ampliada. `containerRef` vai no elemento que centra o conteúdo (o zoom é sempre relativo ao
 * centro desse contentor); `handlers` vão no próprio elemento a ampliar (imagem, canvas, ...).
 */
export function usePinchZoom<E extends HTMLElement>(opcoes: OpcoesPinchZoom = {}) {
  const escalaMax = opcoes.escalaMax ?? 4
  const escalaDuploToque = opcoes.escalaDuploToque ?? 2.5

  const containerRef = useRef<HTMLDivElement>(null)
  const [transformacao, setTransformacao] = useState<TransformacaoZoom>({ escala: ESCALA_MIN, x: 0, y: 0 })
  const transformacaoRef = useRef(transformacao)
  transformacaoRef.current = transformacao
  const ponteiros = useRef(new Map<number, { x: number; y: number }>())
  const distanciaInicialPinca = useRef<number | null>(null)
  const escalaInicialPinca = useRef(ESCALA_MIN)
  const origemArrasto = useRef<{ ponteiroX: number; ponteiroY: number; x: number; y: number } | null>(null)
  const ultimoToqueEm = useRef(0)

  /** Os dois dedos ativos, ou `null` se por alguma razão o mapa não tiver exatamente dois — nunca acontece com `size === 2` a proteger as chamadas, só aqui para o `noUncheckedIndexedAccess` ficar satisfeito. */
  function doisDedos(): [{ x: number; y: number }, { x: number; y: number }] | null {
    const [a, b] = [...ponteiros.current.values()]
    return a && b ? [a, b] : null
  }

  /** Deslocamento (relativo ao centro do contentor) de um ponto do ecrã, e o ponto do conteúdo (antes do zoom atual) que lá está por baixo — para o zoom seguinte manter esse ponto fixo. */
  function decompor(clienteX: number, clienteY: number, t: TransformacaoZoom) {
    const rect = containerRef.current!.getBoundingClientRect()
    const ox = clienteX - (rect.left + rect.width / 2)
    const oy = clienteY - (rect.top + rect.height / 2)
    return { ox, oy, dx: (ox - t.x) / t.escala, dy: (oy - t.y) / t.escala }
  }

  function aplicarZoomEm(clienteX: number, clienteY: number, escalaPretendida: number) {
    const escala = Math.min(escalaMax, Math.max(ESCALA_MIN, escalaPretendida))
    if (escala === ESCALA_MIN) {
      setTransformacao({ escala: ESCALA_MIN, x: 0, y: 0 })
      return
    }
    const { ox, oy, dx, dy } = decompor(clienteX, clienteY, transformacaoRef.current)
    setTransformacao({ escala, x: ox - escala * dx, y: oy - escala * dy })
  }

  function aoPousarDedo(e: ReactPointerEvent<E>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    const dedos = ponteiros.current.size === 2 ? doisDedos() : null
    if (dedos) {
      origemArrasto.current = null
      const [a, b] = dedos
      distanciaInicialPinca.current = Math.hypot(a.x - b.x, a.y - b.y)
      escalaInicialPinca.current = transformacaoRef.current.escala
      return
    }

    if (ponteiros.current.size !== 1) return

    const agora = Date.now()
    if (agora - ultimoToqueEm.current < JANELA_DUPLO_TOQUE_MS) {
      ultimoToqueEm.current = 0
      aplicarZoomEm(e.clientX, e.clientY, transformacaoRef.current.escala > ESCALA_MIN ? ESCALA_MIN : escalaDuploToque)
      return
    }
    ultimoToqueEm.current = agora
    origemArrasto.current = { ponteiroX: e.clientX, ponteiroY: e.clientY, x: transformacaoRef.current.x, y: transformacaoRef.current.y }
  }

  function aoMoverDedo(e: ReactPointerEvent<E>) {
    if (!ponteiros.current.has(e.pointerId)) return
    ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    const dedos = ponteiros.current.size === 2 && distanciaInicialPinca.current ? doisDedos() : null
    if (dedos) {
      const [a, b] = dedos
      const distancia = Math.hypot(a.x - b.x, a.y - b.y)
      aplicarZoomEm((a.x + b.x) / 2, (a.y + b.y) / 2, escalaInicialPinca.current * (distancia / distanciaInicialPinca.current!))
      return
    }

    if (ponteiros.current.size === 1 && origemArrasto.current && transformacaoRef.current.escala > ESCALA_MIN) {
      const origem = origemArrasto.current
      setTransformacao((t) => ({ ...t, x: origem.x + (e.clientX - origem.ponteiroX), y: origem.y + (e.clientY - origem.ponteiroY) }))
    }
  }

  function aoLevantarDedo(e: ReactPointerEvent<E>) {
    ponteiros.current.delete(e.pointerId)
    if (ponteiros.current.size < 2) distanciaInicialPinca.current = null
    if (ponteiros.current.size === 0) origemArrasto.current = null
  }

  function repor() {
    setTransformacao({ escala: ESCALA_MIN, x: 0, y: 0 })
  }

  return {
    containerRef,
    transformacao,
    ampliada: transformacao.escala > ESCALA_MIN,
    handlers: { onPointerDown: aoPousarDedo, onPointerMove: aoMoverDedo, onPointerUp: aoLevantarDedo, onPointerCancel: aoLevantarDedo },
    repor,
  }
}
