import { definirConfirmacaoAcao } from '@/adapters/storage/valoresCampos'
import type { Campo, EstadoConfirmacaoAcao, ValorCampo } from '@/domain/campo'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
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

/** Confirmação pós-jogo, uma linha por entrada já declarada — nunca aparece antes de haver algo para confirmar. */
export function ConfirmacaoAcoesPendente({ campo, jogoId, valoresCampos }: ConfirmacaoAcoesPendenteProps) {
  const registo = valoresCampos.find((v) => v.campoId === campo.id && v.equipa === undefined)
  const entradas = (Array.isArray(registo?.valor) ? registo.valor : []).filter((item) => item.trim() !== '')
  const confirmacoes = registo?.confirmacoesAcoes ?? {}

  return (
    <div className="flex flex-col gap-3">
      <Label>{campo.etiqueta} — como correu</Label>
      {entradas.map((entrada) => {
        const confirmacao = confirmacoes[entrada]
        return (
          <div key={entrada} className="flex flex-col gap-2 border-b pb-3 last:border-b-0 last:pb-0">
            <span className="text-sm">{entrada}</span>
            <div className="flex flex-wrap gap-2">
              {ESTADOS.map((e) => (
                <Button
                  key={e.valor}
                  type="button"
                  size="sm"
                  variant={confirmacao?.estado === e.valor ? 'default' : 'outline'}
                  className={cn(confirmacao?.estado === e.valor && e.valor === 'problema' && 'bg-destructive text-destructive-foreground')}
                  onClick={() => definirConfirmacaoAcao(jogoId, campo.id, entrada, e.valor, confirmacao?.nota)}
                >
                  {e.etiqueta}
                </Button>
              ))}
            </div>
            {confirmacao?.estado === 'problema' && (
              <Textarea
                placeholder="Descreve o problema…"
                defaultValue={confirmacao.nota ?? ''}
                onBlur={(e) => definirConfirmacaoAcao(jogoId, campo.id, entrada, 'problema', e.target.value)}
                className="text-sm"
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
