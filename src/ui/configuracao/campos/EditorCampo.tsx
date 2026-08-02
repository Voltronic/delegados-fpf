import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { criarCampo, atualizarCampo } from '@/adapters/storage/campos'
import type { AmbitoCampo, Campo, MomentoCampo, TipoCampo } from '@/domain/campo'
import { TIPOS_CAMPO } from '@/domain/formatacao'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft } from 'lucide-react'

interface EditorCampoProps {
  campoId: string | null
  onVoltar: () => void
}

interface EstadoFormulario {
  etiqueta: string
  tipo: TipoCampo
  descricao: string
  momento: MomentoCampo | ''
  ambito: AmbitoCampo
  obrigatorio: boolean
  confirmacaoPos: boolean
  permiteDefinirNaReuniao: boolean
  condicaoId: string
  condicaoQuando: 'sim' | 'nao'
  herdaDeVerificacao: string
  opcoes: string
}

function estadoInicial(campo?: Campo): EstadoFormulario {
  return {
    etiqueta: campo?.etiqueta ?? '',
    tipo: campo?.tipo ?? 'texto',
    descricao: campo?.descricao ?? '',
    momento: campo?.momento ?? '',
    ambito: campo?.ambito ?? 'jogo',
    obrigatorio: campo?.obrigatorio ?? false,
    confirmacaoPos: campo?.confirmacaoPos ?? false,
    permiteDefinirNaReuniao: campo?.permiteDefinirNaReuniao ?? false,
    condicaoId: campo?.condicao?.id ?? '',
    condicaoQuando: campo?.condicao?.quando ?? 'sim',
    herdaDeVerificacao: campo?.herdaDeVerificacao ?? '',
    opcoes: campo?.opcoes?.join(', ') ?? '',
  }
}

export function EditorCampo({ campoId, onVoltar }: EditorCampoProps) {
  const campoExistente = useLiveQuery(() => (campoId ? db.campos.get(campoId) : undefined), [campoId])
  const condicoes = useLiveQuery(() => db.condicoes.toArray())
  const [carregado, setCarregado] = useState(campoId === null)
  const [form, setForm] = useState<EstadoFormulario>(() => estadoInicial())
  const [aGuardar, setAGuardar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!carregado && campoExistente) {
      setForm(estadoInicial(campoExistente))
      setCarregado(true)
    }
  }, [carregado, campoExistente])

  if (!carregado) return null

  const valido = form.etiqueta.trim() !== ''

  async function guardar() {
    if (!valido) return
    setAGuardar(true)
    setErro(null)
    try {
      const dados: Omit<Campo, 'id'> = {
        etiqueta: form.etiqueta.trim(),
        tipo: form.tipo,
        descricao: form.descricao.trim() || undefined,
        momento: form.momento || undefined,
        ambito: form.ambito,
        obrigatorio: form.obrigatorio || undefined,
        confirmacaoPos: form.confirmacaoPos || undefined,
        permiteDefinirNaReuniao: form.permiteDefinirNaReuniao || undefined,
        condicao: form.condicaoId ? { id: form.condicaoId, quando: form.condicaoQuando } : undefined,
        herdaDeVerificacao: form.herdaDeVerificacao.trim() || undefined,
        opcoes:
          (form.tipo === 'selecao' || form.tipo === 'escala-qualitativa') && form.opcoes.trim()
            ? form.opcoes.split(',').map((o) => o.trim()).filter(Boolean)
            : undefined,
      }
      if (campoId) {
        await atualizarCampo(campoId, dados)
      } else {
        await criarCampo(dados)
      }
      onVoltar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível guardar o campo')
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
        <h1 className="text-xl font-semibold tracking-tight">{campoId ? 'Editar campo' : 'Novo campo'}</h1>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="etiqueta-campo">Etiqueta</Label>
        <Input id="etiqueta-campo" value={form.etiqueta} onChange={(e) => setForm({ ...form, etiqueta: e.target.value })} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="tipo-campo">Tipo</Label>
        <Select value={form.tipo} onValueChange={(v: TipoCampo) => setForm({ ...form, tipo: v })}>
          <SelectTrigger id="tipo-campo" className="w-full">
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

      {(form.tipo === 'selecao' || form.tipo === 'escala-qualitativa') && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="opcoes-campo">Opções (separadas por vírgula)</Label>
          <Input id="opcoes-campo" value={form.opcoes} onChange={(e) => setForm({ ...form, opcoes: e.target.value })} />
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="descricao-campo">Descrição</Label>
        <Textarea id="descricao-campo" value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="momento-campo">Momento</Label>
          <Select value={form.momento || 'nenhum'} onValueChange={(v) => setForm({ ...form, momento: v === 'nenhum' ? '' : (v as MomentoCampo) })}>
            <SelectTrigger id="momento-campo" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="nenhum">Definido pela competição</SelectItem>
              <SelectItem value="pre">Pré-jogo</SelectItem>
              <SelectItem value="jogo">Durante o jogo</SelectItem>
              <SelectItem value="pos">Pós-jogo</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ambito-campo">Âmbito</Label>
          <Select value={form.ambito} onValueChange={(v: AmbitoCampo) => setForm({ ...form, ambito: v })}>
            <SelectTrigger id="ambito-campo" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="jogo">Jogo</SelectItem>
              <SelectItem value="por-equipa">Por equipa</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Condição</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="condicao-campo">Depende de</Label>
            <Select value={form.condicaoId || 'nenhuma'} onValueChange={(v) => setForm({ ...form, condicaoId: v === 'nenhuma' ? '' : v })}>
              <SelectTrigger id="condicao-campo" className="w-full">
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
          {form.condicaoId && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="condicao-quando">Quando</Label>
              <Select value={form.condicaoQuando} onValueChange={(v: 'sim' | 'nao') => setForm({ ...form, condicaoQuando: v })}>
                <SelectTrigger id="condicao-quando" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sim">Sim</SelectItem>
                  <SelectItem value="nao">Não</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-2">
        <Label htmlFor="herda-verificacao-campo">Herda de verificação (id)</Label>
        <Input
          id="herda-verificacao-campo"
          value={form.herdaDeVerificacao}
          onChange={(e) => setForm({ ...form, herdaDeVerificacao: e.target.value })}
          placeholder="Ex.: relvado"
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={form.obrigatorio} onCheckedChange={(v) => setForm({ ...form, obrigatorio: v === true })} />
          Obrigatório
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={form.confirmacaoPos} onCheckedChange={(v) => setForm({ ...form, confirmacaoPos: v === true })} />
          Declarado antes, confirmado no pós-jogo
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={form.permiteDefinirNaReuniao}
            onCheckedChange={(v) => setForm({ ...form, permiteDefinirNaReuniao: v === true })}
          />
          Pode ficar por definir até à reunião
        </label>
      </div>

      {erro && <p className="text-destructive text-sm">{erro}</p>}

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onVoltar}>
          Cancelar
        </Button>
        <Button onClick={guardar} disabled={!valido || aGuardar}>
          {aGuardar ? 'A guardar…' : 'Guardar'}
        </Button>
      </div>
    </div>
  )
}
