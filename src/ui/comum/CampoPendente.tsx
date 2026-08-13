import { useEffect, useState } from 'react'
import { definirValorCampo } from '@/adapters/storage/valoresCampos'
import { podeMarcarNaoAplicavel, rotuloNaoAplicavel, valorTemConteudo } from '@/domain/campo'
import type { Campo, EstadoValorCampo, ValorCampo } from '@/domain/campo'
import { InputValorCampo } from './InputValorCampo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { Check, Save } from 'lucide-react'

interface CampoPendenteProps {
  campo: Campo
  jogoId: string
  valoresCampos: ValorCampo[]
  /** Só faz sentido para campos com `Campo.emailDestino` (ex.: lineups) — usada para compor o assunto do email. */
  nomeCompeticao?: string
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
  estadoPersistido: EstadoValorCampo | undefined
  opcoesDeCampo?: string[]
  nomeCompeticao?: string
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
}

function LinhaPendente({
  campo,
  jogoId,
  equipa,
  valorPersistido,
  nomePersistido,
  estadoPersistido,
  opcoesDeCampo,
  nomeCompeticao,
  nomeEquipaVisitada,
  nomeEquipaVisitante,
}: LinhaPendenteProps) {
  const [valor, setValor] = useState<ValorCampo['valor']>(() => valorInicial(campo, valorPersistido))
  const [nome, setNome] = useState(nomePersistido ?? '')
  const [naoAplicavel, setNaoAplicavel] = useState(estadoPersistido === 'nao-aplicavel')
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => setValor(valorInicial(campo, valorPersistido)), [campo, valorPersistido])
  useEffect(() => setNome(nomePersistido ?? ''), [nomePersistido])
  useEffect(() => setNaoAplicavel(estadoPersistido === 'nao-aplicavel'), [estadoPersistido])

  const valorMudou = JSON.stringify(valor) !== JSON.stringify(valorInicial(campo, valorPersistido))
  const nomeMudou = campo.tipo === 'presenca' && nome !== (nomePersistido ?? '')
  const naoAplicavelMudou = naoAplicavel !== (estadoPersistido === 'nao-aplicavel')
  const sujo = valorMudou || nomeMudou || naoAplicavelMudou

  // Válido para gravar como "preenchido" só se `valorTemConteudo` concordar — sem isto, um campo
  // composto a meio (ex.: "Não" escolhido num sim-nao-com-texto-se-nao, sem o motivo escrito
  // ainda) gravava na mesma como respondido, sem avisar que falta informação obrigatória.
  function guardar() {
    const nomeAGravar = campo.tipo === 'presenca' ? nome : nomePersistido
    if (
      !naoAplicavel &&
      !valorTemConteudo(campo, { nome: nomeAGravar, valor, estado: 'preenchido' })
    ) {
      setErro('Falta preencher informação obrigatória deste campo.')
      return
    }
    setErro(null)
    definirValorCampo(jogoId, campo.id, valor, equipa, nomeAGravar, naoAplicavel ? 'nao-aplicavel' : 'preenchido')
  }

  function alterarValor(novoValor: ValorCampo['valor']) {
    setValor(novoValor)
    setNaoAplicavel(false)
    setErro(null)
  }

  /** Aceita a sugestão tal como está — sem editar nada, só confirma (mesmo "aceitar ou alterar" do `guardar()`, mas sem exigir uma mudança primeiro). */
  function aceitarSugestao() {
    const nomeAGravar = campo.tipo === 'presenca' ? nome : nomePersistido
    definirValorCampo(jogoId, campo.id, valor, equipa, nomeAGravar, 'preenchido')
  }

  const mostrarNaoAplicavel = podeMarcarNaoAplicavel(campo, valor)
  // Sugestão ainda por confirmar (ficha da equipa/competição) — só enquanto o delegado não mexeu
  // em nada; assim que edita, `sujo` já trata disto como uma resposta normal a gravar.
  const sugestaoPorConfirmar = estadoPersistido === 'sugerido' && !sujo

  return (
    <div className={cn('flex flex-col gap-2', sugestaoPorConfirmar && 'rounded-lg border border-amber-500/40 bg-amber-500/10 p-2')}>
      {sugestaoPorConfirmar && (
        <Badge variant="outline" className="self-start border-amber-500/50 text-amber-700 dark:text-amber-400">
          Sugestão — por confirmar
        </Badge>
      )}
      <InputValorCampo
        campo={campo}
        valor={valor}
        jogoId={jogoId}
        opcoesDeCampo={opcoesDeCampo}
        onAlterar={alterarValor}
        nomeCompeticao={nomeCompeticao}
        nomeEquipaVisitada={nomeEquipaVisitada}
        nomeEquipaVisitante={nomeEquipaVisitante}
      />
      {campo.tipo === 'presenca' && valor === true && (
        <Input
          placeholder="Nome"
          value={nome}
          onChange={(e) => {
            setNome(e.target.value)
            setErro(null)
          }}
        />
      )}
      {mostrarNaoAplicavel && (
        <Button
          type="button"
          size="sm"
          variant={naoAplicavel ? 'default' : 'outline'}
          className="self-start"
          onClick={() => {
            setNaoAplicavel(!naoAplicavel)
            setErro(null)
          }}
        >
          {rotuloNaoAplicavel(campo)}
        </Button>
      )}
      {erro && <p className="text-destructive text-sm">{erro}</p>}
      {sugestaoPorConfirmar && (
        <Button type="button" size="sm" className="gap-1 self-start" onClick={aceitarSugestao}>
          <Check className="size-4" />
          Aceitar
        </Button>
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
 * Presente/Ausente, seleção) ficam em rascunho local até "Guardar", sempre um só botão por
 * campo mesmo quando há mais do que uma parte (ex.: `presenca` = booleano + nome). Sem isto,
 * um clique único já bastava para a linha desaparecer do painel antes de o delegado poder
 * preencher o resto (ex.: o nome depois de "Presente", ou reconsiderar a escolha). Isto
 * significa que um campo que desperta a condição de outro (ex.: Tipo de transmissão depois
 * de Transmissão = Sim) só o revela depois de "Guardar" — aceite conscientemente: prioridade
 * é nunca perder a hipótese de o delegado reconsiderar antes de gravar. Decisão consciente só
 * para este ecrã: as vistas de slide (`EcraReuniao.tsx`, `ModoApresentacao.tsx`) continuam a
 * gravar na hora.
 */
export function CampoPendente({ campo, jogoId, valoresCampos, nomeCompeticao, nomeEquipaVisitada, nomeEquipaVisitante, equipa }: CampoPendenteProps) {
  function valorDe(eq?: 'visitada' | 'visitante') {
    return valoresCampos.find((v) => v.campoId === campo.id && v.equipa === eq)?.valor
  }

  function nomeDe(eq?: 'visitada' | 'visitante') {
    return valoresCampos.find((v) => v.campoId === campo.id && v.equipa === eq)?.nome
  }

  function estadoDe(eq?: 'visitada' | 'visitante') {
    return valoresCampos.find((v) => v.campoId === campo.id && v.equipa === eq)?.estado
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
          estadoPersistido={estadoDe(equipa)}
          opcoesDeCampo={opcoesDeCampo}
          nomeCompeticao={nomeCompeticao}
          nomeEquipaVisitada={nomeEquipaVisitada}
          nomeEquipaVisitante={nomeEquipaVisitante}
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
                estadoPersistido={estadoDe(eq)}
                opcoesDeCampo={opcoesDeCampo}
                nomeCompeticao={nomeCompeticao}
                nomeEquipaVisitada={nomeEquipaVisitada}
                nomeEquipaVisitante={nomeEquipaVisitante}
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
          estadoPersistido={estadoDe(undefined)}
          opcoesDeCampo={opcoesDeCampo}
          nomeCompeticao={nomeCompeticao}
          nomeEquipaVisitada={nomeEquipaVisitada}
          nomeEquipaVisitante={nomeEquipaVisitante}
        />
      )}
    </div>
  )
}
