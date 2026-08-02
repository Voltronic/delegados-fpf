import type { FraseModelo } from '@/domain/fraseModelo'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'

interface EditorFraseModeloProps {
  frase: FraseModelo
  onAlterar: (parcial: Partial<FraseModelo>) => void
}

export function EditorFraseModelo({ frase, onAlterar }: EditorFraseModeloProps) {
  const temSubFrase = frase.subFrase !== undefined

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label>Secção (id)</Label>
          <Input value={frase.seccao} onChange={(e) => onAlterar({ seccao: e.target.value })} />
        </div>
        <div className="flex flex-col gap-2">
          <Label>Etiqueta</Label>
          <Input value={frase.etiqueta} onChange={(e) => onAlterar({ etiqueta: e.target.value })} />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label>Texto</Label>
        <Textarea
          value={frase.texto}
          onChange={(e) => onAlterar({ texto: e.target.value })}
          className="min-h-24"
          placeholder="Ex.: Aos {{tempo}} da {{parte}}, ..."
        />
      </div>

      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={temSubFrase}
          onCheckedChange={(v) => onAlterar({ subFrase: v === true ? '' : undefined })}
        />
        Tem sub-frase (linha repetida, ex.: lista de episódios)
      </label>
      {frase.subFrase !== undefined && (
        <div className="flex flex-col gap-2 pl-1">
          <Label>Sub-frase</Label>
          <Textarea
            value={frase.subFrase}
            onChange={(e) => onAlterar({ subFrase: e.target.value })}
            placeholder="Ex.: - Aos {{tempo}} da {{parte}}: &quot;{{expressao}}&quot;;"
          />
        </div>
      )}
    </div>
  )
}
