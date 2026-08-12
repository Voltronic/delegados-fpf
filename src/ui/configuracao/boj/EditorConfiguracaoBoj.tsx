import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { atualizarDadosFicheiro } from '@/adapters/storage/configuracoesRelatorio'
import {
  seccoesFolha,
  type ConfiguracaoBoj,
  type SeccaoBoj,
  type SeccaoAgregada,
  type SeccaoTextoLivre,
  type BlocoOutrosComentarios,
  type InformacaoAdicionalBoj,
} from '@/domain/boletim'
import type { Campo } from '@/domain/campo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft, Plus, X } from 'lucide-react'

interface EditorConfiguracaoBojProps {
  onVoltar: () => void
}

const CONFIG_ID = 'boletim-organizacao-jogo'

export function EditorConfiguracaoBoj({ onVoltar }: EditorConfiguracaoBojProps) {
  const configuracaoExistente = useLiveQuery(() => db.configuracoesRelatorio.get(CONFIG_ID))
  const bibliotecaCampos = useLiveQuery(() => db.campos.toArray())

  const [carregado, setCarregado] = useState(false)
  const [config, setConfig] = useState<ConfiguracaoBoj | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!carregado && configuracaoExistente) {
      setConfig(configuracaoExistente.dadosFicheiro as ConfiguracaoBoj)
      setCarregado(true)
    }
  }, [carregado, configuracaoExistente])

  if (!carregado || !config) return null

  /** Substitui uma secção "de folha" (topo ou dentro de `subseccoes`), mantendo o resto da árvore igual. */
  function alterarSeccao(seccaoId: string, patch: Partial<SeccaoAgregada> & Partial<SeccaoTextoLivre>) {
    setConfig({
      ...config!,
      seccoes: config!.seccoes.map((seccao): SeccaoBoj => {
        if (seccao.tipo === 'subseccoes') {
          return { ...seccao, subseccoes: seccao.subseccoes.map((sub) => (sub.id === seccaoId ? ({ ...sub, ...patch } as typeof sub) : sub)) }
        }
        return seccao.id === seccaoId ? ({ ...seccao, ...patch } as SeccaoBoj) : seccao
      }),
    })
  }

  function alterarBloco(blocoId: string, patch: Partial<BlocoOutrosComentarios>) {
    setConfig({
      ...config!,
      outrosComentarios: {
        ...config!.outrosComentarios,
        blocos: config!.outrosComentarios.blocos.map((b) => (b.id === blocoId ? { ...b, ...patch } : b)),
      },
    })
  }

  function alterarInformacaoAdicional(itemId: string, patch: Partial<InformacaoAdicionalBoj>) {
    setConfig({
      ...config!,
      outrosComentarios: {
        ...config!.outrosComentarios,
        informacoesAdicionais: config!.outrosComentarios.informacoesAdicionais.map((i) => (i.id === itemId ? { ...i, ...patch } : i)),
      },
    })
  }

  async function guardar() {
    setAGuardar(true)
    setErro(null)
    try {
      await atualizarDadosFicheiro(CONFIG_ID, config)
      onVoltar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível guardar')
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
        <h1 className="text-xl font-semibold tracking-tight">Boletim de Organização de Jogo</h1>
      </div>
      <p className="text-muted-foreground text-sm">
        Já vem pré-configurado — este ecrã serve para ajustar que campos alimentam cada secção, não para começar do zero.
      </p>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Secções</h2>
        <Accordion type="single" collapsible className="rounded-lg border px-3">
          {seccoesFolha(config).map((seccao) => (
            <AccordionItem key={seccao.id} value={seccao.id}>
              <AccordionTrigger className="min-w-0">
                <span className="block min-w-0 truncate">{seccao.titulo}</span>
              </AccordionTrigger>
              <AccordionContent>
                <EditorSeccaoBoj seccao={seccao} bibliotecaCampos={bibliotecaCampos ?? []} onAlterar={(patch) => alterarSeccao(seccao.id, patch)} />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Blocos de "Outros comentários"</h2>
        <Accordion type="single" collapsible className="rounded-lg border px-3">
          {config.outrosComentarios.blocos.map((bloco) => (
            <AccordionItem key={bloco.id} value={bloco.id}>
              <AccordionTrigger className="min-w-0">
                <span className="block min-w-0 truncate">{bloco.id}</span>
              </AccordionTrigger>
              <AccordionContent>
                <EditorModeloTexto modelo={bloco.modelo} subFrase={bloco.subFrase} onAlterar={(patch) => alterarBloco(bloco.id, patch)} />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Informações adicionais</h2>
        <Accordion type="single" collapsible className="rounded-lg border px-3">
          {config.outrosComentarios.informacoesAdicionais.map((item) => (
            <AccordionItem key={item.id} value={item.id}>
              <AccordionTrigger className="min-w-0">
                <span className="block min-w-0 truncate">{item.titulo}</span>
              </AccordionTrigger>
              <AccordionContent>
                <EditorModeloTexto modelo={item.modelo} subFrase={item.subFrase} onAlterar={(patch) => alterarInformacaoAdicional(item.id, patch)} />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>

      {erro && <p className="text-destructive text-sm">{erro}</p>}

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

interface EditorSeccaoBojProps {
  seccao: SeccaoAgregada | SeccaoTextoLivre
  bibliotecaCampos: Campo[]
  onAlterar: (patch: Partial<SeccaoAgregada> & Partial<SeccaoTextoLivre>) => void
}

function EditorSeccaoBoj({ seccao, bibliotecaCampos, onAlterar }: EditorSeccaoBojProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label>Título</Label>
        <Input value={seccao.titulo} onChange={(e) => onAlterar({ titulo: e.target.value })} />
      </div>

      {seccao.tipo === 'texto-livre' && (
        <>
          <p className="text-muted-foreground text-sm">
            Secção de texto livre, respondida diretamente no wizard — os campos abaixo só compõem uma sugestão de arranque, a partir de dados já
            recolhidos noutro sítio da app.
          </p>
          <EditorListaCampos
            etiqueta="Campos que alimentam o texto sugerido"
            ids={seccao.camposReferenciados ?? []}
            bibliotecaCampos={bibliotecaCampos}
            onAlterar={(ids) => onAlterar({ camposReferenciados: ids })}
          />
        </>
      )}

      {seccao.tipo === 'texto-livre' && (
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={!!seccao.comEscala} onCheckedChange={(v) => onAlterar({ comEscala: v === true })} />
          Mostrar seletor de escala qualitativa (Excelente/Bom/Satisfatório/Insatisfatório)
        </label>
      )}

      {seccao.tipo === 'agregada' && (
        <div className="flex flex-col gap-2">
          <Label>Fontes automáticas</Label>
          <p className="text-muted-foreground text-sm">
            Verificações relacionadas com este tema entram sempre — não removível aqui, é o que define a secção.
          </p>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={seccao.alimentadoPor.some((o) => o.tipo === 'pontosValidar')}
              onCheckedChange={(v) => onAlterar({ alimentadoPor: alternarOrigem(seccao.alimentadoPor, 'pontosValidar', v === true) })}
            />
            Pontos a validar por resolver
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={seccao.alimentadoPor.some((o) => o.tipo === 'registosBoj')}
              onCheckedChange={(v) => onAlterar({ alimentadoPor: alternarOrigem(seccao.alimentadoPor, 'registosBoj', v === true) })}
            />
            Registos do BOJ marcados como anomalia
          </label>
        </div>
      )}
    </div>
  )
}

function alternarOrigem(atual: SeccaoAgregada['alimentadoPor'], tipo: 'pontosValidar' | 'registosBoj', incluir: boolean): SeccaoAgregada['alimentadoPor'] {
  if (incluir) return atual.some((o) => o.tipo === tipo) ? atual : [...atual, { tipo }]
  return atual.filter((o) => o.tipo !== tipo)
}

function EditorListaCampos({
  etiqueta,
  ids,
  bibliotecaCampos,
  onAlterar,
}: {
  etiqueta: string
  ids: string[]
  bibliotecaCampos: Campo[]
  onAlterar: (ids: string[]) => void
}) {
  const [novoCampoId, setNovoCampoId] = useState('')
  const disponiveis = bibliotecaCampos.filter((c) => !ids.includes(c.id))

  function adicionar() {
    if (!novoCampoId) return
    onAlterar([...ids, novoCampoId])
    setNovoCampoId('')
  }

  return (
    <div className="flex flex-col gap-2">
      <Label>{etiqueta}</Label>
      <div className="flex flex-col gap-1">
        {ids.map((id) => {
          const campo = bibliotecaCampos.find((c) => c.id === id)
          return (
            <div key={id} className="bg-muted flex items-center justify-between gap-2 rounded-md px-3 py-1.5 text-sm">
              <span className="min-w-0 truncate">{campo?.etiqueta ?? id}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Remover ${campo?.etiqueta ?? id}`}
                onClick={() => onAlterar(ids.filter((i) => i !== id))}
              >
                <X className="size-3.5" />
              </Button>
            </div>
          )
        })}
        {ids.length === 0 && <p className="text-muted-foreground text-sm">Nenhum campo ainda.</p>}
      </div>
      <div className="flex gap-2">
        <Select value={novoCampoId} onValueChange={setNovoCampoId}>
          <SelectTrigger className="w-full min-w-0 flex-1">
            <SelectValue placeholder="Escolher campo da biblioteca…" />
          </SelectTrigger>
          <SelectContent>
            {disponiveis.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.etiqueta}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="button" variant="outline" disabled={!novoCampoId} onClick={adicionar} className="shrink-0 gap-1">
          <Plus className="size-4" />
          Adicionar
        </Button>
      </div>
    </div>
  )
}

function EditorModeloTexto({
  modelo,
  subFrase,
  onAlterar,
}: {
  modelo: string
  subFrase?: string
  onAlterar: (patch: { modelo?: string; subFrase?: string }) => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label>Modelo</Label>
        <Textarea value={modelo} onChange={(e) => onAlterar({ modelo: e.target.value })} className="min-h-24" placeholder="Ex.: Aos {{tempo}} da {{parte}}, ..." />
      </div>
      {subFrase !== undefined && (
        <div className="flex flex-col gap-2">
          <Label>Sub-frase (linha repetida)</Label>
          <Textarea value={subFrase} onChange={(e) => onAlterar({ subFrase: e.target.value })} />
        </div>
      )}
    </div>
  )
}
