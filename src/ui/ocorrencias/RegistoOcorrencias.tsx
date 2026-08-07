import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { adicionarOcorrencia, definirFotosOcorrencia, eliminarOcorrencia } from '@/adapters/storage/ocorrencias'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { GaleriaFotos } from '@/ui/comum/GaleriaFotos'
import { useConfirmarEliminar } from '@/ui/comum/useConfirmarEliminar'
import { Trash2 } from 'lucide-react'

interface RegistoOcorrenciasProps {
  jogoId: string
  tempoAtual: string
  periodoAtualId: string | undefined
}

export function RegistoOcorrencias({ jogoId, tempoAtual, periodoAtualId }: RegistoOcorrenciasProps) {
  const ocorrencias = useLiveQuery(() => db.ocorrencias.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const [descricao, setDescricao] = useState('')
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>((id) => eliminarOcorrencia(id), {
    titulo: 'Eliminar registo?',
  })

  async function adicionar() {
    if (!descricao.trim()) return
    await adicionarOcorrencia(jogoId, descricao.trim(), tempoAtual, periodoAtualId ?? '')
    setDescricao('')
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Registo de Ocorrências</CardTitle>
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
          <Button type="button" onClick={adicionar} disabled={!descricao.trim()}>
            Adicionar
          </Button>
        </div>

        <div className="flex flex-col gap-3">
          {ocorrencias?.length === 0 && <p className="text-muted-foreground text-sm">Ainda sem registos.</p>}
          {ocorrencias?.map((o) => (
            <div key={o.id} className="flex flex-col gap-2 border-b pb-3 last:border-b-0 last:pb-0">
              <div className="flex items-start justify-between gap-2">
                <span className="text-sm">{o.descricao}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Eliminar registo"
                  onClick={() => pedirConfirmacao(o.id)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
              <GaleriaFotos jogoId={jogoId} fotoIds={o.fotos} onAlterar={(fotos) => definirFotosOcorrencia(o.id, fotos)} />
            </div>
          ))}
        </div>
      </CardContent>
      {dialogo}
    </Card>
  )
}
