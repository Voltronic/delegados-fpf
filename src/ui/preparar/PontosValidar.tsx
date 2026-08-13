import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import {
  adicionarPontoValidar,
  definirDesfechoPontoValidar,
  eliminarPontoValidar,
  sugerirPontosValidar,
} from '@/adapters/storage/pontosValidar'
import { formatarDataHora } from '@/domain/formatacao'
import type { DesfechoPontoValidar } from '@/domain/jogo'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useConfirmarEliminar } from '@/ui/comum/useConfirmarEliminar'

interface PontosValidarProps {
  jogoId: string
}

const DESFECHOS: { valor: DesfechoPontoValidar; etiqueta: string }[] = [
  { valor: 'resolvido', etiqueta: 'Resolvido' },
  { valor: 'mantem-se', etiqueta: 'Mantém-se' },
  { valor: 'agravou-se', etiqueta: 'Agravou-se' },
]

export function PontosValidar({ jogoId }: PontosValidarProps) {
  const pontos = useLiveQuery(() => db.pontosValidar.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const sugestoes = useLiveQuery(() => sugerirPontosValidar(jogoId), [jogoId])
  const [descricao, setDescricao] = useState('')
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>((id) => eliminarPontoValidar(id), {
    titulo: 'Eliminar ponto a validar?',
  })

  const sugestoesPorAdicionar = sugestoes?.filter(
    (s) => !pontos?.some((p) => p.origem === 'jogo-anterior' && p.descricao === s.descricao),
  )

  async function adicionarManual() {
    if (!descricao.trim()) return
    await adicionarPontoValidar(jogoId, descricao.trim(), 'cloud-fpf')
    setDescricao('')
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Validações de reportes anteriores</CardTitle>
        <CardDescription>Cloud da FPF e anomalias dos dois últimos jogos desta equipa.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex gap-2">
          <Input
            placeholder="Adicionar ponto a validar…"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && adicionarManual()}
          />
          <Button type="button" onClick={adicionarManual} disabled={!descricao.trim()}>
            Adicionar
          </Button>
        </div>

        {sugestoesPorAdicionar && sugestoesPorAdicionar.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              Sugestões dos últimos jogos
            </p>
            {sugestoesPorAdicionar.map((s, i) => (
              <div key={i} className="bg-muted flex items-center justify-between gap-2 rounded-md p-2 text-sm">
                <div>
                  <p>{s.descricao}</p>
                  <p className="text-muted-foreground text-xs">{formatarDataHora(s.dataJogoOrigem)}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => adicionarPontoValidar(jogoId, s.descricao, 'jogo-anterior')}
                >
                  Adicionar
                </Button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-3">
          {pontos?.length === 0 && <p className="text-muted-foreground text-sm">Ainda sem pontos a validar.</p>}
          {pontos?.map((ponto) => (
            <div key={ponto.id} className="flex flex-col gap-2 border-b pb-3 last:border-b-0 last:pb-0">
              <div className="flex items-start justify-between gap-2">
                <span className="text-sm">{ponto.descricao}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Eliminar ponto a validar"
                  onClick={() => pedirConfirmacao(ponto.id)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
              <div className="flex gap-1">
                {DESFECHOS.map((d) => (
                  <Button
                    key={d.valor}
                    type="button"
                    size="sm"
                    variant={ponto.desfecho === d.valor ? 'default' : 'outline'}
                    className={cn(
                      ponto.desfecho === d.valor && d.valor === 'agravou-se' && 'bg-destructive text-destructive-foreground',
                    )}
                    onClick={() => definirDesfechoPontoValidar(ponto.id, d.valor)}
                  >
                    {d.etiqueta}
                  </Button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
      {dialogo}
    </Card>
  )
}
