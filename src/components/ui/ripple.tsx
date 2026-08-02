import { useCallback, useRef, useState, type PointerEvent } from 'react'

interface RippleItem {
  id: number
  x: number
  y: number
  size: number
}

/**
 * Feedback tátil Material. O elemento que recebe `onPointerDown` tem de ser
 * `position: relative` e `overflow: hidden` para o ripple ficar contido.
 */
export function useRipple() {
  const [ripples, setRipples] = useState<RippleItem[]>([])
  const proximoId = useRef(0)

  const onPointerDown = useCallback((e: PointerEvent<HTMLElement>) => {
    const alvo = e.currentTarget
    const rect = alvo.getBoundingClientRect()
    const size = Math.max(rect.width, rect.height) * 1.8
    const x = e.clientX - rect.left - size / 2
    const y = e.clientY - rect.top - size / 2
    const id = proximoId.current++
    setRipples((atual) => [...atual, { id, x, y, size }])
    window.setTimeout(() => {
      setRipples((atual) => atual.filter((r) => r.id !== id))
    }, 550)
  }, [])

  const rippleElement = (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      {ripples.map((r) => (
        <span
          key={r.id}
          className="animate-ripple absolute rounded-full bg-current opacity-30"
          style={{ left: r.x, top: r.y, width: r.size, height: r.size }}
        />
      ))}
    </span>
  )

  return { onPointerDown, rippleElement }
}
