import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { duplicarGuiao } from '@/adapters/storage/guioes'
import { EditorGuiao } from './EditorGuiao'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Copy } from 'lucide-react'

export function ListaGuioes() {
  const guioes = useLiveQuery(() =>
    db.guioes.toArray().then((lista) => lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))),
  )
  const desportos = useLiveQuery(() => db.desportos.toArray())
  const [emEdicao, setEmEdicao] = useState<string | undefined>(undefined)
  const [aDuplicar, setADuplicar] = useState<string | null>(null)
  const [novoNome, setNovoNome] = useState('')
  const [aGuardar, setAGuardar] = useState(false)

  if (emEdicao !== undefined) {
    return <EditorGuiao guiaoId={emEdicao} onVoltar={() => setEmEdicao(undefined)} />
  }

  function nomeDesporto(desportoId: string): string {
    return desportos?.find((d) => d.id === desportoId)?.nome ?? desportoId
  }

  async function confirmarDuplicar() {
    if (!aDuplicar || !novoNome.trim()) return
    setAGuardar(true)
    try {
      await duplicarGuiao(aDuplicar, novoNome.trim())
      setADuplicar(null)
      setNovoNome('')
    } finally {
      setAGuardar(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Guiões</h2>

      <div className="flex flex-col gap-3">
        {guioes?.map((guiao) => (
          <Card key={guiao.id} className="cursor-pointer transition-colors hover:bg-accent/50">
            <CardHeader onClick={() => setEmEdicao(guiao.id)}>
              <CardTitle className="text-base">{guiao.nome}</CardTitle>
              <CardDescription>
                {nomeDesporto(guiao.desportoId)} · {guiao.slides.length} slides
              </CardDescription>
              <CardAction>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1"
                  onClick={(e) => {
                    e.stopPropagation()
                    setADuplicar(guiao.id)
                    setNovoNome(`${guiao.nome} (cópia)`)
                  }}
                >
                  <Copy className="size-4" />
                  Duplicar
                </Button>
              </CardAction>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Dialog open={aDuplicar !== null} onOpenChange={(v) => !v && setADuplicar(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Duplicar guião</DialogTitle>
            <DialogDescription>Cria uma cópia independente, editável sem alterar o original.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="novo-nome-guiao">Nome da cópia</Label>
            <Input id="novo-nome-guiao" value={novoNome} onChange={(e) => setNovoNome(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setADuplicar(null)}>
              Cancelar
            </Button>
            <Button onClick={confirmarDuplicar} disabled={!novoNome.trim() || aGuardar}>
              {aGuardar ? 'A duplicar…' : 'Duplicar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
