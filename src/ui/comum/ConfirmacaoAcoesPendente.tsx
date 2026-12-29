import { useEffect, useState } from 'react'
import { definirConfirmacaoAcao, definirConfirmacaoComposta } from '@/adapters/storage/valoresCampos'
import { textosEntradasLista } from '@/domain/campo'
import type { Campo, ConfirmacaoAcao, EstadoConfirmacaoAcao, ValorCampo } from '@/domain/campo'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Save } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ConfirmacaoAcoesPendenteProps {
  campo: Campo
  jogoId: string
  valoresCampos: ValorCampo[]
}

const ESTADOS: { valor: EstadoConfirmacaoAcao; etiqueta: string }[] = [
  { valor: 'conforme', etiqueta: 'Conforme' },
  { valor: 'problema', etiqueta: 'Problema' },
  { valor: 'nao-ocorreu', etiqueta: 'Não ocorreu' },
]

interface LinhaConfirmacaoAcaoProps {
  jogoId: string
  campoId: string
  entrada: string
  confirmacaoPersistida: ConfirmacaoAcao | undefined
}

/** Como `CampoPendente` — rascunho local até "Guardar". Sem isto, escolher "Problema" e a entrada ficar logo
 * confirmada (por já ter estado) fazia a linha — e o campo de nota que só aparece a seguir — desaparecer
 * antes de o delegado poder escrever a nota. */
function LinhaConfirmacaoAcao({ jogoId, campoId, entrada, confirmacaoPersistida }: LinhaConfirmacaoAcaoProps) {
  const [estado, setEstado] = useState<EstadoConfirmacaoAcao | undefined>(confirmacaoPersistida?.estado)
  const [nota, setNota] = useState(confirmacaoPersistida?.nota ?? '')

  useEffect(() => setEstado(confirmacaoPersistida?.estado), [confirmacaoPersistida?.estado])
  useEffect(() => setNota(confirmacaoPersistida?.nota ?? ''), [confirmacaoPersistida?.nota])

  const sujo = estado !== confirmacaoPersistida?.estado || nota !== (confirmacaoPersistida?.nota ?? '')

  function guardar() {
    if (!estado) return
    definirConfirmacaoAcao(jogoId, campoId, entrada, estado, estado === 'problema' ? nota : undefined)
  }

  return (
    <div className="flex flex-col gap-2 border-b pb-3 last:border-b-0 last:pb-0">
      <span className="text-sm">{entrada}</span>
      <div className="flex flex-wrap gap-2">
        {ESTADOS.map((e) => (
          <Button
            key={e.valor}
            type="button"
            size="sm"
            variant={estado === e.valor ? 'default' : 'outline'}
            className={cn(estado === e.valor && e.valor === 'problema' && 'bg-destructive text-destructive-foreground')}
            onClick={() => setEstado(e.valor)}
          >
            {e.etiqueta}
          </Button>
        ))}
      </div>
      {estado === 'problema' && (
        <Textarea placeholder="Descreve o problema…" value={nota} onChange={(e) => setNota(e.target.value)} className="text-sm" />
      )}
      {sujo && (
        <Button type="button" size="sm" variant="secondary" className="gap-1 self-start" onClick={guardar}>
          <Save className="size-4" />
          Guardar
        </Button>
      )}
    </div>
  )
}

/** Confirmação pós-jogo, uma linha por entrada já declarada — nunca aparece antes de haver algo para confirmar. */
export function ConfirmacaoAcoesPendente({ campo, jogoId, valoresCampos }: ConfirmacaoAcoesPendenteProps) {
  const registo = valoresCampos.find((v) => v.campoId === campo.id && v.equipa === undefined)
  const entradas = textosEntradasLista(campo, registo?.valor)
  const confirmacoes = registo?.confirmacoesAcoes ?? {}

  return (
    <div className="flex flex-col gap-3">
      <Label>{campo.etiqueta} — como correu</Label>
      {entradas.map((entrada) => (
        <LinhaConfirmacaoAcao key={entrada} jogoId={jogoId} campoId={campo.id} entrada={entrada} confirmacaoPersistida={confirmacoes[entrada]} />
      ))}
    </div>
  )
}

interface ConfirmacaoComposicaoPendenteProps {
  campo: Campo
  jogoId: string
  valoresCampos: ValorCampo[]
}

/**
 * Como `ConfirmacaoAcoesPendente`, mas para campos compostos (não listas) `confirmacaoPos: true`
 * — uma só confirmação, não uma por entrada (ex.: Controlo Antidopagem: uma declaração, um
 * "como correu"). Mesmo rascunho-até-Guardar de `LinhaConfirmacaoAcao`, para não perder a
 * hipótese de reconsiderar antes de gravar.
 */
export function ConfirmacaoComposicaoPendente({ campo, jogoId, valoresCampos }: ConfirmacaoComposicaoPendenteProps) {
  const registo = valoresCampos.find((v) => v.campoId === campo.id && v.equipa === undefined)
  const confirmacaoPersistida = registo?.confirmacaoComposta

  const [estado, setEstado] = useState<EstadoConfirmacaoAcao | undefined>(confirmacaoPersistida?.estado)
  const [nota, setNota] = useState(confirmacaoPersistida?.nota ?? '')

  useEffect(() => setEstado(confirmacaoPersistida?.estado), [confirmacaoPersistida?.estado])
  useEffect(() => setNota(confirmacaoPersistida?.nota ?? ''), [confirmacaoPersistida?.nota])

  const sujo = estado !== confirmacaoPersistida?.estado || nota !== (confirmacaoPersistida?.nota ?? '')

  function guardar() {
    if (!estado) return
    definirConfirmacaoComposta(jogoId, campo.id, estado, estado === 'problema' ? nota : undefined)
  }

  return (
    <div className="flex flex-col gap-2">
      <Label>{campo.etiqueta} — como correu</Label>
      <div className="flex flex-wrap gap-2">
        {ESTADOS.map((e) => (
          <Button
            key={e.valor}
            type="button"
            size="sm"
            variant={estado === e.valor ? 'default' : 'outline'}
            className={cn(estado === e.valor && e.valor === 'problema' && 'bg-destructive text-destructive-foreground')}
            onClick={() => setEstado(e.valor)}
          >
            {e.etiqueta}
          </Button>
        ))}
      </div>
      {estado === 'problema' && (
        <Textarea placeholder="Descreve o problema…" value={nota} onChange={(e) => setNota(e.target.value)} className="text-sm" />
      )}
      {sujo && (
        <Button type="button" size="sm" variant="secondary" className="gap-1 self-start" onClick={guardar}>
          <Save className="size-4" />
          Guardar
        </Button>
      )}
    </div>
  )
}
