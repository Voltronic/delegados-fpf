import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Button } from '@/components/ui/button'
import { X } from 'lucide-react'

interface PreviewImagemProps {
  url: string
  etiqueta: string
  onFechar: () => void
}

const ESCALA_MIN = 1
const ESCALA_MAX = 4
const ESCALA_DUPLO_TOQUE = 2.5
const JANELA_DUPLO_TOQUE_MS = 300

interface Transformacao {
  escala: number
  x: number
  y: number
}

const SEM_ZOOM: Transformacao = { escala: ESCALA_MIN, x: 0, y: 0 }

/**
 * Preview em ecrã inteiro de uma imagem já em miniatura na app (foto, anexo) — toque fora da
 * imagem fecha; dentro da imagem, zoom por pinça em qualquer zona (mantém o ponto entre os dedos
 * fixo no ecrã), duplo toque alterna entre 1x e 2.5x, um dedo arrasta enquanto ampliada. Sem
 * `<img>` nativo a fazer scroll — o zoom é sempre `transform`, nunca o scroll da página.
 */
export function PreviewImagem({ url, etiqueta, onFechar }: PreviewImagemProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [transformacao, setTransformacao] = useState<Transformacao>(SEM_ZOOM)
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

  /** Deslocamento (relativo ao centro do contentor) de um ponto do ecrã, e o ponto da imagem (antes do zoom atual) que lá está por baixo — para o zoom seguinte manter esse ponto fixo. */
  function decompor(clienteX: number, clienteY: number, t: Transformacao) {
    const rect = containerRef.current!.getBoundingClientRect()
    const ox = clienteX - (rect.left + rect.width / 2)
    const oy = clienteY - (rect.top + rect.height / 2)
    return { ox, oy, dx: (ox - t.x) / t.escala, dy: (oy - t.y) / t.escala }
  }

  function aplicarZoomEm(clienteX: number, clienteY: number, escalaPretendida: number) {
    const escala = Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, escalaPretendida))
    if (escala === ESCALA_MIN) {
      setTransformacao(SEM_ZOOM)
      return
    }
    const { ox, oy, dx, dy } = decompor(clienteX, clienteY, transformacaoRef.current)
    setTransformacao({ escala, x: ox - escala * dx, y: oy - escala * dy })
  }

  function aoPousarDedo(e: ReactPointerEvent<HTMLImageElement>) {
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
      aplicarZoomEm(e.clientX, e.clientY, transformacaoRef.current.escala > ESCALA_MIN ? ESCALA_MIN : ESCALA_DUPLO_TOQUE)
      return
    }
    ultimoToqueEm.current = agora
    origemArrasto.current = { ponteiroX: e.clientX, ponteiroY: e.clientY, x: transformacaoRef.current.x, y: transformacaoRef.current.y }
  }

  function aoMoverDedo(e: ReactPointerEvent<HTMLImageElement>) {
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

  function aoLevantarDedo(e: ReactPointerEvent<HTMLImageElement>) {
    ponteiros.current.delete(e.pointerId)
    if (ponteiros.current.size < 2) distanciaInicialPinca.current = null
    if (ponteiros.current.size === 0) origemArrasto.current = null
  }

  const ampliada = transformacao.escala > ESCALA_MIN

  return (
    <div className="bg-background/95 fixed inset-0 z-50 flex flex-col" onClick={onFechar}>
      <div className="flex items-center justify-between gap-2 p-4" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
        <span className="truncate text-sm font-medium">{etiqueta}</span>
        <Button variant="ghost" size="icon" onClick={onFechar} aria-label="Fechar preview" className="shrink-0">
          <X className="size-5" />
        </Button>
      </div>
      <div ref={containerRef} className="flex flex-1 items-center justify-center overflow-hidden p-4">
        <img
          src={url}
          alt={etiqueta}
          draggable={false}
          className="max-h-full max-w-full touch-none object-contain select-none"
          style={{
            transform: `translate(${transformacao.x}px, ${transformacao.y}px) scale(${transformacao.escala})`,
            cursor: ampliada ? 'grab' : undefined,
          }}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={aoPousarDedo}
          onPointerMove={aoMoverDedo}
          onPointerUp={aoLevantarDedo}
          onPointerCancel={aoLevantarDedo}
        />
      </div>
    </div>
  )
}
