import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import {
  adicionarRegistoBoj,
  definirAnomaliaRegistoBoj,
  definirFotosRegistoBoj,
  eliminarRegistoBoj,
} from '@/adapters/storage/registosBoj'
import type { Fase } from '@/domain/jogo'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { GaleriaFotos } from '@/ui/comum/GaleriaFotos'
import { useConfirmarEliminar } from '@/ui/comum/useConfirmarEliminar'
import { Trash2 } from 'lucide-react'

interface RegistosBojProps {
  jogoId: string
  fase: Fase
}

export function RegistosBoj({ jogoId, fase }: RegistosBojProps) {
  const registos = useLiveQuery(() => db.registosBoj.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const [descricao, setDescricao] = useState('')
  const [ehAnomalia, setEhAnomalia] = useState(false)
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>((id) => eliminarRegistoBoj(id), {
    titulo: 'Eliminar registo?',
  })

  async function adicionar() {
    if (!descricao.trim()) return
    await adicionarRegistoBoj(jogoId, descricao.trim(), fase, ehAnomalia)
    setDescricao('')
    setEhAnomalia(false)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Registos do BOJ</CardTitle>
        <CardDescription>Tudo o que vale a pena reportar, mesmo sem corresponder a um item do catálogo.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            placeholder="Descrever…"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && adicionar()}
            className="flex-1"
          />
          <label className="flex items-center gap-2 text-sm whitespace-nowrap">
            <Checkbox checked={ehAnomalia} onCheckedChange={(v) => setEhAnomalia(v === true)} />
            É anomalia
          </label>
          <Button type="button" onClick={adicionar} disabled={!descricao.trim()}>
            Adicionar
          </Button>
        </div>

        <div className="flex flex-col gap-3">
          {registos?.length === 0 && <p className="text-muted-foreground text-sm">Ainda sem registos.</p>}
          {registos?.map((r) => (
            <div key={r.id} className="flex flex-col gap-2 border-b pb-3 last:border-b-0 last:pb-0">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant={r.anomalia ? 'destructive' : 'secondary'}>
                    {r.anomalia ? 'Anomalia' : 'Informação'}
                  </Badge>
                  <span className="text-sm">{r.descricao}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => definirAnomaliaRegistoBoj(r.id, !r.anomalia)}
                  >
                    Reclassificar
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Eliminar registo"
                    onClick={() => pedirConfirmacao(r.id)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
              <GaleriaFotos jogoId={jogoId} fotoIds={r.fotos} onAlterar={(fotos) => definirFotosRegistoBoj(r.id, fotos)} />
            </div>
          ))}
        </div>
      </CardContent>
      {dialogo}
    </Card>
  )
}
