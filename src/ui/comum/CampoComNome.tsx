import { definirValorCampo } from '@/adapters/storage/valoresCampos'
import type { Campo, ValorCampo } from '@/domain/campo'
import { InputValorCampo } from './InputValorCampo'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

interface CampoComNomeProps {
  campo: Campo
  jogoId: string
  valoresCampos: ValorCampo[]
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
  /** Destaque a vermelho (usado na apresentação fullscreen e no painel de pendentes). */
  pendente?: boolean
}

export function CampoComNome({ campo, jogoId, valoresCampos, nomeEquipaVisitada, nomeEquipaVisitante, pendente }: CampoComNomeProps) {
  function valorDe(equipa?: 'visitada' | 'visitante') {
    return valoresCampos.find((v) => v.campoId === campo.id && v.equipa === equipa)?.valor
  }

  function nomeDe(equipa?: 'visitada' | 'visitante') {
    return valoresCampos.find((v) => v.campoId === campo.id && v.equipa === equipa)?.nome
  }

  const opcoesDeCampo = campo.opcoesDeCampo
    ? ((valoresCampos.find((v) => v.campoId === campo.opcoesDeCampo && v.equipa === undefined)?.valor as string[] | undefined) ?? [])
    : undefined

  function campoUnitario(equipa?: 'visitada' | 'visitante') {
    const valor = valorDe(equipa)
    return (
      <div className="flex flex-col gap-2">
        <InputValorCampo
          campo={campo}
          valor={valor}
          opcoesDeCampo={opcoesDeCampo}
          onAlterar={(valor) => definirValorCampo(jogoId, campo.id, valor, equipa, nomeDe(equipa))}
        />
        {campo.tipo === 'presenca' && typeof valor === 'boolean' && (
          <Input
            placeholder="Nome"
            value={nomeDe(equipa) ?? ''}
            onChange={(e) => definirValorCampo(jogoId, campo.id, valor, equipa, e.target.value)}
          />
        )}
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col gap-2', pendente && 'rounded-lg bg-destructive/10 p-3 ring-2 ring-destructive')}>
      <Label>
        {campo.etiqueta}
        {pendente && <span className="text-destructive"> · por preencher</span>}
      </Label>
      {campo.ambito === 'por-equipa' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(['visitada', 'visitante'] as const).map((equipa) => (
            <div key={equipa} className="flex flex-col gap-1">
              <span className="text-muted-foreground text-xs">
                {equipa === 'visitada' ? `${nomeEquipaVisitada} (Visitada)` : `${nomeEquipaVisitante} (Visitante)`}
              </span>
              {campoUnitario(equipa)}
            </div>
          ))}
        </div>
      ) : (
        campoUnitario(undefined)
      )}
    </div>
  )
}
