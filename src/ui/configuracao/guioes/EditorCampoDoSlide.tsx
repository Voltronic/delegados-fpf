import type { Campo, ReferenciaCampo } from '@/domain/campo'
import type { Condicao } from '@/domain/condicao'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Trash2 } from 'lucide-react'

interface EditorCampoDoSlideProps {
  valor: ReferenciaCampo
  bibliotecaCampos: Campo[]
  condicoes: Condicao[] | undefined
  onAlterar: (parcial: Partial<ReferenciaCampo>) => void
  onRemover: () => void
}

/** Como `EditorCampoObrigatorio` (competição), mas para os campos de um slide do guião — mesmo padrão de referência + overrides. */
export function EditorCampoDoSlide({ valor, bibliotecaCampos, condicoes, onAlterar, onRemover }: EditorCampoDoSlideProps) {
  const base = bibliotecaCampos.find((c) => c.id === valor.campoRef)

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2">
        <CardTitle className="min-w-0 truncate text-base">{base?.etiqueta ?? valor.campoRef}</CardTitle>
        <Button type="button" variant="ghost" size="icon" className="shrink-0" aria-label="Remover campo" onClick={onRemover}>
          <Trash2 className="size-4" />
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label>Momento</Label>
            <Select
              value={valor.momento ?? 'nenhum'}
              onValueChange={(v: string) => onAlterar({ momento: v === 'nenhum' ? undefined : (v as ReferenciaCampo['momento']) })}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="nenhum">Sem momento definido (pré-jogo)</SelectItem>
                <SelectItem value="pre">Pré-jogo</SelectItem>
                <SelectItem value="jogo">Durante o jogo</SelectItem>
                <SelectItem value="pos">Pós-jogo</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label>Âmbito</Label>
            <Select
              value={valor.ambito ?? 'jogo'}
              onValueChange={(v: 'jogo' | 'por-equipa') => onAlterar({ ambito: v })}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="jogo">Jogo</SelectItem>
                <SelectItem value="por-equipa">Por equipa</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label>Depende de</Label>
            <Select
              value={valor.condicao?.id ?? 'nenhuma'}
              onValueChange={(v) => onAlterar({ condicao: v === 'nenhuma' ? undefined : { id: v, quando: valor.condicao?.quando ?? 'sim' } })}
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
          {valor.condicao && (
            <div className="flex flex-col gap-2">
              <Label>Quando</Label>
              <Select
                value={valor.condicao.quando}
                onValueChange={(v: 'sim' | 'nao') => onAlterar({ condicao: { id: valor.condicao!.id, quando: v } })}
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

        <div className="flex flex-col gap-2">
          <Label>Herda de verificação (id)</Label>
          <Input value={valor.herdaDeVerificacao ?? ''} onChange={(e) => onAlterar({ herdaDeVerificacao: e.target.value || undefined })} />
        </div>

        <div className="flex flex-col gap-2">
          <Label>Descrição (substitui a da biblioteca, se preenchida)</Label>
          <Textarea value={valor.descricao ?? ''} onChange={(e) => onAlterar({ descricao: e.target.value || undefined })} />
        </div>

        <div className="flex flex-col gap-2">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={valor.obrigatorio ?? false} onCheckedChange={(v) => onAlterar({ obrigatorio: v === true })} />
            Obrigatório
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={valor.confirmacaoPos ?? false} onCheckedChange={(v) => onAlterar({ confirmacaoPos: v === true })} />
            Declarado antes, confirmado no pós-jogo
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={valor.permiteDefinirNaReuniao ?? false}
              onCheckedChange={(v) => onAlterar({ permiteDefinirNaReuniao: v === true })}
            />
            Pode ficar por definir até à reunião
          </label>
        </div>
      </CardContent>
    </Card>
  )
}
