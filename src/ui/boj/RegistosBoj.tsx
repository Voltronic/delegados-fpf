import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import {
  adicionarRegistoBoj,
  definirAnomaliaRegistoBoj,
  definirFotosRegistoBoj,
  definirSeccaoRegistoBoj,
  eliminarRegistoBoj,
} from '@/adapters/storage/registosBoj'
import type { Fase } from '@/domain/jogo'
import type { ConfiguracaoBoj } from '@/domain/boletim'
import { seccoesFolha } from '@/domain/boletim'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { GaleriaFotos } from '@/ui/comum/GaleriaFotos'
import { useConfirmarEliminar } from '@/ui/comum/useConfirmarEliminar'
import { Trash2 } from 'lucide-react'

interface RegistosBojProps {
  jogoId: string
  fase: Fase
}

const SEM_BLOCO = '__sem-bloco__'

export function RegistosBoj({ jogoId, fase }: RegistosBojProps) {
  const registos = useLiveQuery(() => db.registosBoj.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const configBoj = useLiveQuery(() => db.configuracoesRelatorio.get('boletim-organizacao-jogo'))
  const [descricao, setDescricao] = useState('')
  const [ehAnomalia, setEhAnomalia] = useState(false)
  const [seccaoId, setSeccaoId] = useState<string | undefined>(undefined)
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>((id) => eliminarRegistoBoj(id), {
    titulo: 'Eliminar registo?',
  })

  const blocos = configBoj
    ? [
        ...seccoesFolha(configBoj.dadosFicheiro as ConfiguracaoBoj).map((s) => ({ id: s.id, titulo: s.titulo })),
        { id: 'danos', titulo: 'Danos' },
        { id: 'outros-comentarios', titulo: 'Outros comentários' },
      ]
    : []

  async function adicionar() {
    if (!descricao.trim()) return
    await adicionarRegistoBoj(jogoId, descricao.trim(), fase, ehAnomalia, seccaoId)
    setDescricao('')
    setEhAnomalia(false)
    setSeccaoId(undefined)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Registos do BOJ</CardTitle>
        <CardDescription>Tudo o que vale a pena reportar, mesmo sem corresponder a um item do catálogo.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Input
            placeholder="Descrever…"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && adicionar()}
          />
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm whitespace-nowrap">
              <Checkbox checked={ehAnomalia} onCheckedChange={(v) => setEhAnomalia(v === true)} />
              É anomalia
            </label>
            {blocos.length > 0 && (
              <Select value={seccaoId ?? SEM_BLOCO} onValueChange={(v) => setSeccaoId(v === SEM_BLOCO ? undefined : v)}>
                <SelectTrigger className="w-auto gap-1" size="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_BLOCO}>Sem bloco do BOJ</SelectItem>
                  {blocos.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.titulo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Button type="button" onClick={adicionar} disabled={!descricao.trim()} className="ml-auto">
              Adicionar
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {registos?.length === 0 && <p className="text-muted-foreground text-sm">Ainda sem registos.</p>}
          {registos?.map((r) => {
            const blocoAtual = blocos.find((b) => b.id === r.seccaoId)
            return (
              <div key={r.id} className="flex flex-col gap-2 border-b pb-3 last:border-b-0 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={r.anomalia ? 'destructive' : 'secondary'}>
                      {r.anomalia ? 'Anomalia' : 'Informação'}
                    </Badge>
                    {blocoAtual && <Badge variant="outline">{blocoAtual.titulo}</Badge>}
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
                {blocos.length > 0 && (
                  <Select value={r.seccaoId ?? SEM_BLOCO} onValueChange={(v) => definirSeccaoRegistoBoj(r.id, v === SEM_BLOCO ? undefined : v)}>
                    <SelectTrigger className="w-auto gap-1" size="sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={SEM_BLOCO}>Sem bloco do BOJ</SelectItem>
                      {blocos.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.titulo}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <GaleriaFotos jogoId={jogoId} fotoIds={r.fotos} onAlterar={(fotos) => definirFotosRegistoBoj(r.id, fotos)} />
              </div>
            )
          })}
        </div>
      </CardContent>
      {dialogo}
    </Card>
  )
}
