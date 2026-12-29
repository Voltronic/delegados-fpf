import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import {
  criarCompeticao,
  atualizarCompeticao,
  eliminarCompeticao,
  resumirEliminacaoCompeticao,
} from '@/adapters/storage/competicoes'
import { useConfirmarEliminar } from '@/ui/comum/useConfirmarEliminar'
import type { CampoObrigatorioCompeticao, Competicao } from '@/domain/competicao'
import { EditorCampoObrigatorio } from './EditorCampoObrigatorio'
import { SeccaoRegulamento } from './SeccaoRegulamento'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft, Plus, Trash2 } from 'lucide-react'

interface EditorCompeticaoProps {
  competicaoId: string | null
  onVoltar: () => void
}

interface EstadoFormulario {
  nome: string
  epoca: string
  desportoId: string
  guiaoSugeridoId: string
  permiteEmpate: boolean
  permiteProlongamento: boolean
  permitePenaltis: boolean
  camposObrigatorios: CampoObrigatorioCompeticao[]
  mvpPadrao: 'sim' | 'nao' | ''
}

function estadoInicial(competicao?: Competicao): EstadoFormulario {
  return {
    nome: competicao?.nome ?? '',
    epoca: competicao?.epoca ?? '',
    desportoId: competicao?.desportoId ?? '',
    guiaoSugeridoId: competicao?.guiaoSugeridoId ?? '',
    permiteEmpate: competicao?.permiteEmpate ?? true,
    permiteProlongamento: competicao?.permiteProlongamento ?? false,
    permitePenaltis: competicao?.permitePenaltis ?? false,
    camposObrigatorios: competicao?.camposObrigatorios ?? [],
    mvpPadrao: competicao?.mvpPadrao ?? '',
  }
}

function descricaoEliminacao(resumo?: { jogos: number; equipas: number; temRegulamento: boolean }): string {
  const partes: string[] = []
  if (resumo?.jogos) partes.push(`${resumo.jogos} ${resumo.jogos === 1 ? 'jogo' : 'jogos'} (com todos os registos, fotos, anexos e relatórios)`)
  if (resumo?.equipas) partes.push(`${resumo.equipas} ${resumo.equipas === 1 ? 'equipa' : 'equipas'} e as respetivas fichas`)
  if (resumo?.temRegulamento) partes.push('o regulamento')
  const dependentes = partes.length > 0 ? ` Vai também eliminar ${partes.join(', ')}.` : ''
  return `A competição deixa de existir neste dispositivo.${dependentes} Os clubes ficam. Não pode ser desfeito.`
}

export function EditorCompeticao({ competicaoId, onVoltar }: EditorCompeticaoProps) {
  const competicaoExistente = useLiveQuery(
    () => (competicaoId ? db.competicoes.get(competicaoId) : undefined),
    [competicaoId],
  )
  const desportos = useLiveQuery(() => db.desportos.toArray())
  const guioes = useLiveQuery(() => db.guioes.toArray())
  const bibliotecaCampos = useLiveQuery(() => db.campos.toArray())
  const condicoes = useLiveQuery(() => db.condicoes.toArray())

  const [carregado, setCarregado] = useState(competicaoId === null)
  const [form, setForm] = useState<EstadoFormulario>(() => estadoInicial())
  const [novoCampoRef, setNovoCampoRef] = useState('')
  const [aGuardar, setAGuardar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const resumoEliminacao = useLiveQuery(
    () => (competicaoId ? resumirEliminacaoCompeticao(competicaoId) : undefined),
    [competicaoId],
  )

  const { pedirConfirmacao: pedirEliminarCompeticao, dialogo: dialogoEliminarCompeticao } = useConfirmarEliminar<string>(
    async (id) => {
      setErro(null)
      try {
        await eliminarCompeticao(id)
        onVoltar()
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Não foi possível eliminar a competição')
      }
    },
    {
      titulo: `Eliminar "${competicaoExistente?.nome ?? 'competição'}"?`,
      descricao: descricaoEliminacao(resumoEliminacao),
    },
  )

  useEffect(() => {
    if (!carregado && competicaoExistente) {
      setForm(estadoInicial(competicaoExistente))
      setCarregado(true)
    }
  }, [carregado, competicaoExistente])

  if (!carregado) return null

  const valido = form.nome.trim() !== '' && form.desportoId !== ''
  const guioesDoDesporto = guioes?.filter((g) => g.desportoId === form.desportoId) ?? []
  const camposDisponiveis = (bibliotecaCampos ?? []).filter(
    (c) => !form.camposObrigatorios.some((r) => r.campoRef === c.id),
  )

  function alterarLinha(index: number, parcial: Partial<CampoObrigatorioCompeticao>) {
    setForm({
      ...form,
      camposObrigatorios: form.camposObrigatorios.map((r, i) => (i === index ? { ...r, ...parcial } : r)),
    })
  }

  function removerLinha(index: number) {
    setForm({ ...form, camposObrigatorios: form.camposObrigatorios.filter((_, i) => i !== index) })
  }

  function adicionarCampo() {
    if (!novoCampoRef) return
    setForm({
      ...form,
      camposObrigatorios: [...form.camposObrigatorios, { campoRef: novoCampoRef, momento: 'pre' }],
    })
    setNovoCampoRef('')
  }

  async function guardar() {
    if (!valido) return
    setAGuardar(true)
    setErro(null)
    try {
      const dados: Omit<Competicao, 'id'> = {
        nome: form.nome.trim(),
        epoca: form.epoca.trim(),
        desportoId: form.desportoId,
        guiaoSugeridoId: form.guiaoSugeridoId || undefined,
        permiteEmpate: form.permiteEmpate,
        permiteProlongamento: form.permiteProlongamento,
        permitePenaltis: form.permitePenaltis,
        camposObrigatorios: form.camposObrigatorios,
        mvpPadrao: form.mvpPadrao || undefined,
      }
      if (competicaoId) {
        await atualizarCompeticao(competicaoId, dados)
      } else {
        await criarCompeticao(dados)
      }
      onVoltar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível guardar a competição')
    } finally {
      setAGuardar(false)
    }
  }

  return (
    <div
      className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-6 pb-24"
      style={{ paddingTop: 'max(1.5rem, env(safe-area-inset-top))' }}
    >
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onVoltar} aria-label="Voltar">
          <ArrowLeft className="size-5" />
        </Button>
        <h1 className="text-xl font-semibold tracking-tight">{competicaoId ? 'Editar competição' : 'Nova competição'}</h1>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="nome-competicao">Nome</Label>
          <Input id="nome-competicao" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="epoca-competicao">Época</Label>
          <Input id="epoca-competicao" value={form.epoca} onChange={(e) => setForm({ ...form, epoca: e.target.value })} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="desporto-competicao">Desporto</Label>
          <Select value={form.desportoId} onValueChange={(v) => setForm({ ...form, desportoId: v, guiaoSugeridoId: '' })}>
            <SelectTrigger id="desporto-competicao" className="w-full">
              <SelectValue placeholder="Escolher desporto" />
            </SelectTrigger>
            <SelectContent>
              {desportos?.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="guiao-competicao">Guião sugerido</Label>
          <Select value={form.guiaoSugeridoId || 'nenhum'} onValueChange={(v) => setForm({ ...form, guiaoSugeridoId: v === 'nenhum' ? '' : v })}>
            <SelectTrigger id="guiao-competicao" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="nenhum">O primeiro do desporto (por omissão)</SelectItem>
              {guioesDoDesporto.map((g) => (
                <SelectItem key={g.id} value={g.id}>
                  {g.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={form.permiteEmpate} onCheckedChange={(v) => setForm({ ...form, permiteEmpate: v === true })} />
          Permite empate
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={form.permiteProlongamento}
            onCheckedChange={(v) => setForm({ ...form, permiteProlongamento: v === true })}
          />
          Permite prolongamento
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={form.permitePenaltis} onCheckedChange={(v) => setForm({ ...form, permitePenaltis: v === true })} />
          Permite penáltis
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="mvp-padrao-competicao">Jogo com MVP, por omissão</Label>
        <Select value={form.mvpPadrao || 'perguntar'} onValueChange={(v) => setForm({ ...form, mvpPadrao: v === 'perguntar' ? '' : (v as 'sim' | 'nao') })}>
          <SelectTrigger id="mvp-padrao-competicao" className="w-full sm:w-72">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="perguntar">Perguntar sempre (sem sugestão)</SelectItem>
            <SelectItem value="sim">Sim</SelectItem>
            <SelectItem value="nao">Não</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-muted-foreground text-xs">
          Sugestão para qualquer jogo novo desta competição, independente das equipas — o delegado continua a ter de confirmar em cada jogo.
        </p>
      </div>

      {competicaoId && <SeccaoRegulamento competicaoId={competicaoId} />}

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Campos obrigatórios</h2>

        {form.camposObrigatorios.map((ref, index) => (
          <EditorCampoObrigatorio
            key={ref.campoRef}
            valor={ref}
            bibliotecaCampos={bibliotecaCampos ?? []}
            condicoes={condicoes}
            onAlterar={(parcial) => alterarLinha(index, parcial)}
            onRemover={() => removerLinha(index)}
          />
        ))}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Adicionar campo</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Select value={novoCampoRef} onValueChange={setNovoCampoRef}>
              <SelectTrigger className="w-full min-w-0 sm:flex-1">
                <SelectValue placeholder="Escolher campo da biblioteca" />
              </SelectTrigger>
              <SelectContent>
                {camposDisponiveis.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.etiqueta}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="button" variant="outline" disabled={!novoCampoRef} onClick={adicionarCampo} className="shrink-0 gap-1">
              <Plus className="size-4" />
              Adicionar
            </Button>
          </CardContent>
        </Card>
      </div>

      {erro && <p className="text-destructive text-sm">{erro}</p>}

      <div className="flex flex-wrap items-center justify-between gap-2">
        {competicaoId ? (
          <Button
            variant="outline"
            onClick={() => pedirEliminarCompeticao(competicaoId)}
            className="text-destructive hover:text-destructive gap-1"
          >
            <Trash2 className="size-4" />
            Eliminar competição
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button variant="outline" onClick={onVoltar}>
            Cancelar
          </Button>
          <Button onClick={guardar} disabled={!valido} loading={aGuardar}>
            Guardar
          </Button>
        </div>
      </div>
      {dialogoEliminarCompeticao}
    </div>
  )
}
