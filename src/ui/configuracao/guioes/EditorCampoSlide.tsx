import type { AmbitoCampo, Campo, MomentoCampo, TipoCampo } from '@/domain/campo'
import type { Condicao } from '@/domain/condicao'
import { TIPOS_CAMPO } from '@/domain/formatacao'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface EditorCampoSlideProps {
  campo: Campo
  condicoes: Condicao[] | undefined
  onAlterar: (parcial: Partial<Campo>) => void
}

export function EditorCampoSlide({ campo, condicoes, onAlterar }: EditorCampoSlideProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label>Etiqueta</Label>
        <Input value={campo.etiqueta} onChange={(e) => onAlterar({ etiqueta: e.target.value })} />
      </div>

      <div className="flex flex-col gap-2">
        <Label>Tipo</Label>
        <Select value={campo.tipo} onValueChange={(v: TipoCampo) => onAlterar({ tipo: v })}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TIPOS_CAMPO.map((t) => (
              <SelectItem key={t.valor} value={t.valor}>
                {t.etiqueta}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {(campo.tipo === 'selecao' || campo.tipo === 'escala-qualitativa') && (
        <div className="flex flex-col gap-2">
          <Label>Opções (separadas por vírgula)</Label>
          <Input
            value={campo.opcoes?.join(', ') ?? ''}
            onChange={(e) =>
              onAlterar({ opcoes: e.target.value.split(',').map((o) => o.trim()).filter(Boolean) })
            }
          />
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label>Descrição</Label>
        <Textarea value={campo.descricao ?? ''} onChange={(e) => onAlterar({ descricao: e.target.value || undefined })} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label>Momento</Label>
          <Select
            value={campo.momento ?? 'nenhum'}
            onValueChange={(v) => onAlterar({ momento: v === 'nenhum' ? undefined : (v as MomentoCampo) })}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="nenhum">Sem momento definido</SelectItem>
              <SelectItem value="pre">Pré-jogo</SelectItem>
              <SelectItem value="jogo">Durante o jogo</SelectItem>
              <SelectItem value="pos">Pós-jogo</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label>Âmbito</Label>
          <Select value={campo.ambito ?? 'jogo'} onValueChange={(v: AmbitoCampo) => onAlterar({ ambito: v })}>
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
            value={campo.condicao?.id ?? 'nenhuma'}
            onValueChange={(v) =>
              onAlterar({ condicao: v === 'nenhuma' ? undefined : { id: v, quando: campo.condicao?.quando ?? 'sim' } })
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
        {campo.condicao && (
          <div className="flex flex-col gap-2">
            <Label>Quando</Label>
            <Select
              value={campo.condicao.quando}
              onValueChange={(v: 'sim' | 'nao') => onAlterar({ condicao: { id: campo.condicao!.id, quando: v } })}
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
        <Input value={campo.herdaDeVerificacao ?? ''} onChange={(e) => onAlterar({ herdaDeVerificacao: e.target.value || undefined })} />
      </div>

      <div className="flex flex-col gap-2">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={campo.obrigatorio ?? false} onCheckedChange={(v) => onAlterar({ obrigatorio: v === true })} />
          Obrigatório
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={campo.confirmacaoPos ?? false} onCheckedChange={(v) => onAlterar({ confirmacaoPos: v === true })} />
          Declarado antes, confirmado no pós-jogo
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={campo.permiteDefinirNaReuniao ?? false}
            onCheckedChange={(v) => onAlterar({ permiteDefinirNaReuniao: v === true })}
          />
          Pode ficar por definir até à reunião
        </label>
      </div>
    </div>
  )
}
