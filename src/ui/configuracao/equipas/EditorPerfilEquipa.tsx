import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { obterPerfilEquipa, definirValorPerfilEquipa } from '@/adapters/storage/perfilEquipa'
import { CAMPOS_REUTILIZAVEIS_POR_EQUIPA } from '@/domain/campo'
import type { Campo, ValorCampo } from '@/domain/campo'
import { InputValorCampo } from '@/ui/comum/InputValorCampo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ArrowLeft } from 'lucide-react'

interface EditorPerfilEquipaProps {
  equipaId: string
  nomeClube: string
  nomeCompeticao: string
  onVoltar: () => void
}

type Rascunho = Record<string, { valor: ValorCampo['valor']; nome?: string }>

/**
 * Ficha reutilizável de uma Equipa (clube+competição) — os valores que tendem a repetir-se de jogo
 * para jogo (`CAMPOS_REUTILIZAVEIS_POR_EQUIPA`, `domain/campo.ts`), fora de um jogo em concreto.
 * Ecrã de Configuração (rule 5 do `CLAUDE.md`): sem pressa, "Guardar" explícito — nunca escreve nada
 * antes disso, ao contrário dos ecrãs de jogo. Preencher aqui NUNCA responde a um jogo já criado —
 * só passa a valer para jogos novos desta equipa a partir de agora (`criarJogo`, sempre como
 * sugestão `'sugerido'`, nunca assumida).
 */
export function EditorPerfilEquipa({ equipaId, nomeClube, nomeCompeticao, onVoltar }: EditorPerfilEquipaProps) {
  const perfil = useLiveQuery(() => obterPerfilEquipa(equipaId), [equipaId])
  const bibliotecaCampos = useLiveQuery(() => db.campos.toArray())

  const [carregado, setCarregado] = useState(false)
  const [rascunho, setRascunho] = useState<Rascunho>({})
  const [aGuardar, setAGuardar] = useState(false)

  useEffect(() => {
    if (!carregado && perfil) {
      const inicial: Rascunho = {}
      for (const entrada of perfil) inicial[entrada.campoId] = { valor: entrada.valor, nome: entrada.nome }
      setRascunho(inicial)
      setCarregado(true)
    }
  }, [carregado, perfil])

  if (!carregado || !bibliotecaCampos) return null

  const campos = CAMPOS_REUTILIZAVEIS_POR_EQUIPA.map((id) => bibliotecaCampos.find((c) => c.id === id)).filter(
    (c): c is Campo => !!c,
  )
  const porEquipa = campos.filter((c) => c.ambito === 'por-equipa')
  const doRecinto = campos.filter((c) => c.ambito !== 'por-equipa')

  function alterarValor(campoId: string, valor: ValorCampo['valor']) {
    setRascunho((r) => ({ ...r, [campoId]: { valor, nome: r[campoId]?.nome } }))
  }

  function alterarNome(campoId: string, nome: string) {
    setRascunho((r) => ({ ...r, [campoId]: { valor: r[campoId]?.valor ?? null, nome } }))
  }

  async function guardar() {
    setAGuardar(true)
    try {
      await Promise.all(
        campos.map((campo) => {
          const entrada = rascunho[campo.id]
          return definirValorPerfilEquipa(equipaId, campo.id, entrada?.valor ?? null, entrada?.nome)
        }),
      )
      onVoltar()
    } finally {
      setAGuardar(false)
    }
  }

  function linha(campo: Campo) {
    const entrada = rascunho[campo.id]
    return (
      <div key={campo.id} className="flex flex-col gap-2">
        <Label>{campo.etiqueta}</Label>
        <InputValorCampo campo={campo} valor={entrada?.valor} onAlterar={(v) => alterarValor(campo.id, v)} jogoId="" />
        {campo.tipo === 'presenca' && entrada?.valor === true && (
          <Input placeholder="Nome" value={entrada?.nome ?? ''} onChange={(e) => alterarNome(campo.id, e.target.value)} />
        )}
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-6 pb-24" style={{ paddingTop: 'max(1.5rem, env(safe-area-inset-top))' }}>
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onVoltar} aria-label="Voltar">
          <ArrowLeft className="size-5" />
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-semibold tracking-tight">{nomeClube}</h1>
          <p className="text-muted-foreground text-sm">{nomeCompeticao} — ficha reutilizável</p>
        </div>
      </div>

      <p className="text-muted-foreground text-sm">
        Estes valores pré-preenchem os próximos jogos desta equipa nesta competição — sempre como sugestão, nunca assumidos: o delegado continua a ter de os
        aceitar ou alterar em cada jogo. Deixa em branco o que costuma variar.
      </p>

      {porEquipa.length > 0 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Representante da equipa</h2>
          {porEquipa.map(linha)}
        </div>
      )}

      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Organização do recinto (quando esta equipa joga em casa)</h2>
        {doRecinto.map(linha)}
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onVoltar}>
          Cancelar
        </Button>
        <Button onClick={guardar} disabled={aGuardar}>
          {aGuardar ? 'A guardar…' : 'Guardar'}
        </Button>
      </div>
    </div>
  )
}
