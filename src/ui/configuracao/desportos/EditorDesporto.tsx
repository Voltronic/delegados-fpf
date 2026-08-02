import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { criarDesporto, atualizarDesporto } from '@/adapters/storage/desportos'
import { normalizarIdsNovos } from '@/domain/desporto'
import { slugificar } from '@/domain/formatacao'
import type { Desporto, OrigemCronometro, PeriodoTempo, TipoEvento, ItemVerificacao } from '@/domain/desporto'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft } from 'lucide-react'
import { EditorListaLinhas } from '@/ui/comum/EditorListaLinhas'

interface EditorDesportoProps {
  desportoId: string | null
  onVoltar: () => void
}

interface EstadoFormulario {
  nome: string
  cronometro: OrigemCronometro
  registaEventos: boolean
  periodos: PeriodoTempo[]
  tiposEvento: TipoEvento[]
  catalogoVerificacoes: ItemVerificacao[]
}

function estadoInicial(desporto?: Desporto): EstadoFormulario {
  return {
    nome: desporto?.nome ?? '',
    cronometro: desporto?.cronometro ?? 'marcador',
    registaEventos: desporto?.registaEventos ?? false,
    periodos: desporto?.estruturaTempo.periodos ?? [],
    tiposEvento: desporto?.tiposEvento ?? [],
    catalogoVerificacoes: desporto?.catalogoVerificacoes ?? [],
  }
}

export function EditorDesporto({ desportoId, onVoltar }: EditorDesportoProps) {
  const desportoExistente = useLiveQuery(
    () => (desportoId ? db.desportos.get(desportoId) : undefined),
    [desportoId],
  )
  const [carregado, setCarregado] = useState(desportoId === null)
  const [form, setForm] = useState<EstadoFormulario>(() => estadoInicial())
  const [aGuardar, setAGuardar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!carregado && desportoExistente) {
      setForm(estadoInicial(desportoExistente))
      setCarregado(true)
    }
  }, [carregado, desportoExistente])

  if (!carregado) {
    return null
  }

  const valido = form.nome.trim() !== ''

  async function guardar() {
    if (!valido) return
    setAGuardar(true)
    setErro(null)
    try {
      const idsExistentes = {
        periodos: new Set((desportoExistente?.estruturaTempo.periodos ?? []).map((p) => p.id)),
        tiposEvento: new Set((desportoExistente?.tiposEvento ?? []).map((t) => t.id)),
        catalogoVerificacoes: new Set((desportoExistente?.catalogoVerificacoes ?? []).map((c) => c.id)),
      }
      const dados: Omit<Desporto, 'id'> = {
        nome: form.nome.trim(),
        cronometro: form.cronometro,
        estruturaTempo: {
          periodos: normalizarIdsNovos(form.periodos, idsExistentes.periodos, slugificar),
        },
        registaEventos: form.registaEventos,
        tiposEvento: form.registaEventos
          ? normalizarIdsNovos(form.tiposEvento, idsExistentes.tiposEvento, slugificar)
          : [],
        catalogoVerificacoes: normalizarIdsNovos(form.catalogoVerificacoes, idsExistentes.catalogoVerificacoes, slugificar),
      }
      if (desportoId) {
        await atualizarDesporto(desportoId, dados)
      } else {
        await criarDesporto(dados)
      }
      onVoltar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível guardar o desporto')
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
        <h1 className="text-xl font-semibold tracking-tight">{desportoId ? 'Editar desporto' : 'Novo desporto'}</h1>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="nome-desporto">Nome</Label>
        <Input id="nome-desporto" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="cronometro">Cronometragem</Label>
        <Select value={form.cronometro} onValueChange={(v: OrigemCronometro) => setForm({ ...form, cronometro: v })}>
          <SelectTrigger id="cronometro" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="app">Relógio na app</SelectItem>
            <SelectItem value="marcador">Lida do marcador</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Períodos</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <EditorListaLinhas
            itens={form.periodos}
            onAlterar={(periodos) => setForm({ ...form, periodos })}
            criarItem={() => ({ id: crypto.randomUUID(), etiqueta: '', duracaoMin: 45 })}
            placeholder="Ex.: 1.ª parte"
            campoExtra={(item, atualizar) => (
              <Input
                type="number"
                value={item.duracaoMin}
                onChange={(e) => atualizar({ duracaoMin: Number(e.target.value) })}
                className="w-24"
                aria-label="Duração em minutos"
              />
            )}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Eventos do jogo</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={form.registaEventos}
              onCheckedChange={(v) => setForm({ ...form, registaEventos: v === true })}
            />
            Regista eventos na app (desligado: o delegado fotografa a ficha do cronometrista em vez disso)
          </label>
          {form.registaEventos && (
            <EditorListaLinhas
              itens={form.tiposEvento}
              onAlterar={(tiposEvento) => setForm({ ...form, tiposEvento })}
              criarItem={() => ({ id: crypto.randomUUID(), etiqueta: '' })}
              placeholder="Ex.: Cartão amarelo"
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Catálogo de verificações</CardTitle>
        </CardHeader>
        <CardContent>
          <EditorListaLinhas
            itens={form.catalogoVerificacoes}
            onAlterar={(catalogoVerificacoes) => setForm({ ...form, catalogoVerificacoes })}
            criarItem={() => ({ id: crypto.randomUUID(), etiqueta: '' })}
            placeholder="Ex.: Relvado"
          />
        </CardContent>
      </Card>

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
