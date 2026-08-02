import { useEffect, useRef, useState } from 'react'
import { formatarMinuto, minutoDecorrido } from '@/domain/relogio'
import {
  atualizarServicoPrimeiroPlano,
  garantirPermissaoNotificacoes,
  iniciarServicoPrimeiroPlano,
  pararServicoPrimeiroPlano,
  servicoPrimeiroPlanoDisponivel,
} from '@/adapters/nativo/servicoPrimeiroPlano'
import { Button } from '@/components/ui/button'

export function EspigaoRelogio() {
  // O apito inicial é o único timestamp guardado — o minuto mostrado é
  // sempre recalculado a partir da hora do sistema (CLAUDE.md, regra 3),
  // nunca acumulado tick a tick.
  const [inicioMs, setInicioMs] = useState<number | null>(null)
  const [minuto, setMinuto] = useState(0)
  const [erro, setErro] = useState<string | null>(null)
  const intervaloRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (intervaloRef.current !== null) window.clearInterval(intervaloRef.current)
    }
  }, [])

  async function iniciar() {
    setErro(null)
    try {
      if (servicoPrimeiroPlanoDisponivel()) {
        const permitido = await garantirPermissaoNotificacoes()
        if (!permitido) {
          setErro('Permissão de notificações recusada — o serviço não pode mostrar o minuto.')
          return
        }
        await iniciarServicoPrimeiroPlano(formatarMinuto(0))
      }

      const agora = Date.now()
      setInicioMs(agora)
      setMinuto(0)

      intervaloRef.current = window.setInterval(async () => {
        const m = minutoDecorrido(agora, Date.now())
        setMinuto(m)
        if (servicoPrimeiroPlanoDisponivel()) {
          await atualizarServicoPrimeiroPlano(formatarMinuto(m))
        }
      }, 1000)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao iniciar o serviço de primeiro plano')
    }
  }

  async function parar() {
    if (intervaloRef.current !== null) {
      window.clearInterval(intervaloRef.current)
      intervaloRef.current = null
    }
    setInicioMs(null)
    if (servicoPrimeiroPlanoDisponivel()) {
      await pararServicoPrimeiroPlano().catch(() => {})
    }
  }

  return (
    <div className="flex flex-col gap-3 p-4">
      <p className="text-sm text-muted-foreground">
        {servicoPrimeiroPlanoDisponivel()
          ? 'Foreground service disponível — a notificação persistente deve mostrar o minuto.'
          : 'Foreground service só existe em Android empacotado; aqui só se vê o relógio derivado.'}
      </p>

      <p className="text-4xl font-semibold tabular-nums">{formatarMinuto(minuto)}</p>

      {erro && <p className="text-destructive">{erro}</p>}

      <div className="flex gap-2">
        <Button onClick={iniciar} disabled={inicioMs !== null}>
          Apito inicial
        </Button>
        <Button variant="outline" onClick={parar} disabled={inicioMs === null}>
          Parar
        </Button>
      </div>
    </div>
  )
}
