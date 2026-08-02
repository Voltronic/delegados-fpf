import { useEffect, useState } from 'react'
import { definirValorCampo } from '@/adapters/storage/valoresCampos'
import type { Campo, ValorCampo } from '@/domain/campo'
import { InputValorCampo } from './InputValorCampo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Save } from 'lucide-react'

interface CampoPendenteProps {
  campo: Campo
  jogoId: string
  valoresCampos: ValorCampo[]
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
  /** Quando definida, mostra só esta equipa — cada equipa de um campo `ambito: 'por-equipa'` é um pendente independente. */
  equipa?: 'visitada' | 'visitante'
}

function valorInicial(campo: Campo, valor: ValorCampo['valor'] | undefined): ValorCampo['valor'] {
  if (campo.tipo === 'lista-repetivel' || campo.tipo === 'lista-numerica-com-soma') return (valor as string[] | undefined) ?? []
  return valor ?? null
}

interface LinhaPendenteProps {
  campo: Campo
  jogoId: string
  equipa?: 'visitada' | 'visitante'
  valorPersistido: ValorCampo['valor'] | undefined
  nomePersistido: string | undefined
  opcoesDeCampo?: string[]
}

function LinhaPendente({ campo, jogoId, equipa, valorPersistido, nomePersistido, opcoesDeCampo }: LinhaPendenteProps) {
  const [valor, setValor] = useState<ValorCampo['valor']>(() => valorInicial(campo, valorPersistido))
  const [nome, setNome] = useState(nomePersistido ?? '')

  useEffect(() => setValor(valorInicial(campo, valorPersistido)), [campo, valorPersistido])
  useEffect(() => setNome(nomePersistido ?? ''), [nomePersistido])

  const valorMudou = JSON.stringify(valor) !== JSON.stringify(valorInicial(campo, valorPersistido))
  const nomeMudou = campo.tipo === 'presenca' && nome !== (nomePersistido ?? '')
  const sujo = valorMudou || nomeMudou

  function guardar() {
    definirValorCampo(jogoId, campo.id, valor, equipa, campo.tipo === 'presenca' ? nome : nomePersistido)
  }

  return (
    <div className="flex flex-col gap-2">
      <InputValorCampo campo={campo} valor={valor} opcoesDeCampo={opcoesDeCampo} onAlterar={setValor} />
      {campo.tipo === 'presenca' && typeof valor === 'boolean' && (
        <Input placeholder="Nome" value={nome} onChange={(e) => setNome(e.target.value)} />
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

/**
 * Como `CampoComNome`, mas nada grava ao tocar — todos os tipos (incluindo Sim/Não,
 * Presente/Ausente, seleção) ficam em rascunho local até "Guardar". Sem isto, um clique
 * único já bastava para a linha desaparecer do painel antes de o delegado poder preencher
 * o campo seguinte que essa escolha desbloqueia (ex.: Tipo de transmissão depois de
 * Transmissão = Sim), ou para reconsiderar a escolha. Decisão consciente só para este ecrã:
 * as vistas de slide (`EcraReuniao.tsx`, `ModoApresentacao.tsx`) continuam a gravar na hora.
 */
export function CampoPendente({ campo, jogoId, valoresCampos, nomeEquipaVisitada, nomeEquipaVisitante, equipa }: CampoPendenteProps) {
  function valorDe(eq?: 'visitada' | 'visitante') {
    return valoresCampos.find((v) => v.campoId === campo.id && v.equipa === eq)?.valor
  }

  function nomeDe(eq?: 'visitada' | 'visitante') {
    return valoresCampos.find((v) => v.campoId === campo.id && v.equipa === eq)?.nome
  }

  const opcoesDeCampo = campo.opcoesDeCampo
    ? ((valoresCampos.find((v) => v.campoId === campo.opcoesDeCampo && v.equipa === undefined)?.valor as string[] | undefined) ?? [])
    : undefined

  function nomeEquipa(eq: 'visitada' | 'visitante') {
    return eq === 'visitada' ? `${nomeEquipaVisitada} (Visitada)` : `${nomeEquipaVisitante} (Visitante)`
  }

  if (equipa) {
    return (
      <div className="flex flex-col gap-2">
        <Label>
          {campo.etiqueta}
          <span className="text-muted-foreground font-normal"> — {nomeEquipa(equipa)}</span>
        </Label>
        <LinhaPendente
          campo={campo}
          jogoId={jogoId}
          equipa={equipa}
          valorPersistido={valorDe(equipa)}
          nomePersistido={nomeDe(equipa)}
          opcoesDeCampo={opcoesDeCampo}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <Label>{campo.etiqueta}</Label>
      {campo.ambito === 'por-equipa' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(['visitada', 'visitante'] as const).map((eq) => (
            <div key={eq} className="flex flex-col gap-1">
              <span className="text-muted-foreground text-xs">{nomeEquipa(eq)}</span>
              <LinhaPendente
                campo={campo}
                jogoId={jogoId}
                equipa={eq}
                valorPersistido={valorDe(eq)}
                nomePersistido={nomeDe(eq)}
                opcoesDeCampo={opcoesDeCampo}
              />
            </div>
          ))}
        </div>
      ) : (
        <LinhaPendente
          campo={campo}
          jogoId={jogoId}
          valorPersistido={valorDe(undefined)}
          nomePersistido={nomeDe(undefined)}
          opcoesDeCampo={opcoesDeCampo}
        />
      )}
    </div>
  )
}
