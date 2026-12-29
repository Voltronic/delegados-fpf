import type { Bullet } from '@/domain/guiao'
import type { Slide } from '@/domain/guiao'
import type { Condicao } from '@/domain/condicao'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

interface EditorBulletProps {
  bullet: Bullet
  condicoes: Condicao[] | undefined
  outrosSlides: Slide[]
  onAlterar: (parcial: Partial<Bullet>) => void
}

export function EditorBullet({ bullet, condicoes, outrosSlides, onAlterar }: EditorBulletProps) {
  const migra = bullet.slideAlternativo !== undefined

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label>Texto</Label>
        <Input value={bullet.texto} onChange={(e) => onAlterar({ texto: e.target.value })} />
      </div>

      <div className="flex flex-col gap-2">
        <Label>Descrição (opcional)</Label>
        <Textarea
          value={bullet.descricao ?? ''}
          onChange={(e) => onAlterar({ descricao: e.target.value || undefined })}
          placeholder="Texto entre **duplos asteriscos** fica a negrito; cada linha nova é uma quebra de linha na Reunião."
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label>Secção (opcional)</Label>
        <Input value={bullet.seccao ?? ''} onChange={(e) => onAlterar({ seccao: e.target.value || undefined })} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label>Depende de</Label>
          <Select
            value={bullet.condicao?.id ?? 'nenhuma'}
            onValueChange={(v) =>
              onAlterar({ condicao: v === 'nenhuma' ? undefined : { id: v, quando: bullet.condicao?.quando ?? 'sim' } })
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="nenhuma">Nenhuma — existe sempre</SelectItem>
              {condicoes?.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {bullet.condicao && (
          <div className="flex flex-col gap-2">
            <Label>Quando</Label>
            <Select
              value={bullet.condicao.quando}
              onValueChange={(v: 'sim' | 'nao') => onAlterar({ condicao: { id: bullet.condicao!.id, quando: v } })}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sim">Sim</SelectItem>
                <SelectItem value="nao">Não</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 border-t pt-4">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={migra}
            onCheckedChange={(v) =>
              onAlterar({
                slideAlternativo:
                  v === true ? { condicao: { id: '', quando: 'sim' }, slide: '' } : undefined,
              })
            }
          />
          Migra para outro slide
        </label>
        {bullet.slideAlternativo && (
          <div className="grid grid-cols-1 gap-4 pl-1 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label>Quando</Label>
              <Select
                value={bullet.slideAlternativo.condicao.id || 'nenhuma'}
                onValueChange={(v) =>
                  onAlterar({
                    slideAlternativo: {
                      ...bullet.slideAlternativo!,
                      condicao: { id: v === 'nenhuma' ? '' : v, quando: bullet.slideAlternativo!.condicao.quando },
                    },
                  })
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Escolher condição" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhuma">Escolher condição…</SelectItem>
                  {condicoes?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={bullet.slideAlternativo.condicao.quando}
                onValueChange={(v: 'sim' | 'nao') =>
                  onAlterar({
                    slideAlternativo: { ...bullet.slideAlternativo!, condicao: { ...bullet.slideAlternativo!.condicao, quando: v } },
                  })
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sim">Sim</SelectItem>
                  <SelectItem value="nao">Não</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label>Slide destino</Label>
              <Select
                value={bullet.slideAlternativo.slide || 'nenhum'}
                onValueChange={(v) =>
                  onAlterar({ slideAlternativo: { ...bullet.slideAlternativo!, slide: v === 'nenhum' ? '' : v } })
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Escolher slide" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhum">Escolher slide…</SelectItem>
                  {outrosSlides.map((s) => (
                    <SelectItem key={s.id} value={s.id!}>
                      {s.tema || 'Slide sem tema'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
