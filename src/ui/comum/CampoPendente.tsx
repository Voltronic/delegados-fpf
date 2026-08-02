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
}

const TIPOS_COM_TEXTO = new Set<Campo['tipo']>(['texto', 'numero', 'lista-repetivel', 'lista-numerica-com-soma'])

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
}

function LinhaPendente({ campo, jogoId, equipa, valorPersistido, nomePersistido }: LinhaPendenteProps) {
  const bufferiza = TIPOS_COM_TEXTO.has(campo.tipo)

  const [valor, setValor] = useState<ValorCampo['valor']>(() => valorInicial(campo, valorPersistido))
  const [nome, setNome] = useState(nomePersistido ?? '')

  useEffect(() => setValor(valorInicial(campo, valorPersistido)), [campo, valorPersistido])
  useEffect(() => setNome(nomePersistido ?? ''), [nomePersistido])

  const valorMudou = bufferiza && JSON.stringify(valor) !== JSON.stringify(valorInicial(campo, valorPersistido))
  const nomeMudou = !!campo.capturaNome && nome !== (nomePersistido ?? '')
  const sujo = valorMudou || nomeMudou

  const valorExibido = bufferiza ? valor : valorPersistido

  function onAlterarValor(novo: ValorCampo['valor']) {
    if (bufferiza) {
      setValor(novo)
      return
    }
    definirValorCampo(jogoId, campo.id, novo, equipa, nomePersistido)
  }

  function guardar() {
    definirValorCampo(jogoId, campo.id, bufferiza ? valor : (valorPersistido ?? null), equipa, campo.capturaNome ? nome : nomePersistido)
  }

  return (
    <div className="flex flex-col gap-2">
      <InputValorCampo campo={campo} valor={valorExibido} onAlterar={onAlterarValor} />
      {campo.capturaNome && valorExibido === true && (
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
 * Como `CampoComNome`, mas os campos de texto/número/lista e o "Nome" só gravam ao clicar
 * "Guardar" — sem isto, a linha desaparece do painel de pendentes a meio da escrita (a lista
 * reage de imediato a cada tecla). Decisão consciente só para este ecrã: as vistas de slide
 * (`EcraReuniao.tsx`, `ModoApresentacao.tsx`) continuam a gravar na hora, sem botão.
 */
export function CampoPendente({ campo, jogoId, valoresCampos, nomeEquipaVisitada, nomeEquipaVisitante }: CampoPendenteProps) {
  function valorDe(equipa?: 'visitada' | 'visitante') {
    return valoresCampos.find((v) => v.campoId === campo.id && v.equipa === equipa)?.valor
  }

  function nomeDe(equipa?: 'visitada' | 'visitante') {
    return valoresCampos.find((v) => v.campoId === campo.id && v.equipa === equipa)?.nome
  }

  return (
    <div className="flex flex-col gap-2">
      <Label>{campo.etiqueta}</Label>
      {campo.ambito === 'por-equipa' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(['visitada', 'visitante'] as const).map((equipa) => (
            <div key={equipa} className="flex flex-col gap-1">
              <span className="text-muted-foreground text-xs">
                {equipa === 'visitada' ? nomeEquipaVisitada : nomeEquipaVisitante}
              </span>
              <LinhaPendente campo={campo} jogoId={jogoId} equipa={equipa} valorPersistido={valorDe(equipa)} nomePersistido={nomeDe(equipa)} />
            </div>
          ))}
        </div>
      ) : (
        <LinhaPendente campo={campo} jogoId={jogoId} valorPersistido={valorDe(undefined)} nomePersistido={nomeDe(undefined)} />
      )}
    </div>
  )
}
