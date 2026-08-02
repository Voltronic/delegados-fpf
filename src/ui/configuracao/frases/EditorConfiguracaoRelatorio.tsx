import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { atualizarFrasesEFragmentos } from '@/adapters/storage/configuracoesRelatorio'
import { normalizarIdsNovos } from '@/domain/desporto'
import { slugificar } from '@/domain/formatacao'
import type { FraseModelo, Fragmento } from '@/domain/fraseModelo'
import { EditorFraseModelo } from './EditorFraseModelo'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { ArrowLeft, Copy, Plus, Trash2 } from 'lucide-react'

interface EditorConfiguracaoRelatorioProps {
  configuracaoId: string
  onVoltar: () => void
}

export function EditorConfiguracaoRelatorio({ configuracaoId, onVoltar }: EditorConfiguracaoRelatorioProps) {
  const configuracaoExistente = useLiveQuery(() => db.configuracoesRelatorio.get(configuracaoId), [configuracaoId])

  const [carregado, setCarregado] = useState(false)
  const [frasesModelo, setFrasesModelo] = useState<FraseModelo[]>([])
  const [fragmentos, setFragmentos] = useState<Fragmento[]>([])
  const idsOriginaisRef = useRef<Set<string>>(new Set())
  const [aGuardar, setAGuardar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!carregado && configuracaoExistente) {
      setFrasesModelo(configuracaoExistente.frasesModelo)
      setFragmentos(configuracaoExistente.fragmentos)
      idsOriginaisRef.current = new Set(configuracaoExistente.frasesModelo.map((f) => f.id))
      setCarregado(true)
    }
  }, [carregado, configuracaoExistente])

  if (!carregado || !configuracaoExistente) return null

  function alterarFrase(index: number, parcial: Partial<FraseModelo>) {
    setFrasesModelo(frasesModelo.map((f, i) => (i === index ? { ...f, ...parcial } : f)))
  }

  function removerFrase(index: number) {
    setFrasesModelo(frasesModelo.filter((_, i) => i !== index))
  }

  function duplicarFrase(index: number) {
    const original = frasesModelo[index]!
    const copia: FraseModelo = { ...original, id: crypto.randomUUID(), etiqueta: `${original.etiqueta} (cópia)` }
    setFrasesModelo([...frasesModelo.slice(0, index + 1), copia, ...frasesModelo.slice(index + 1)])
  }

  function adicionarFrase() {
    setFrasesModelo([...frasesModelo, { id: crypto.randomUUID(), seccao: '', etiqueta: '', texto: '' }])
  }

  function alterarFragmento(index: number, texto: string) {
    setFragmentos(fragmentos.map((f, i) => (i === index ? { ...f, texto } : f)))
  }

  function removerFragmento(index: number) {
    setFragmentos(fragmentos.filter((_, i) => i !== index))
  }

  function adicionarFragmento() {
    setFragmentos([...fragmentos, { id: crypto.randomUUID(), texto: '' }])
  }

  async function guardar() {
    setAGuardar(true)
    setErro(null)
    try {
      const frasesNormalizadas = normalizarIdsNovos(frasesModelo, idsOriginaisRef.current, slugificar)
      await atualizarFrasesEFragmentos(configuracaoId, frasesNormalizadas, fragmentos)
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
        <h1 className="text-xl font-semibold tracking-tight">{configuracaoExistente.nome}</h1>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Frases-modelo ({frasesModelo.length})</h2>
        <Accordion type="single" collapsible className="rounded-lg border px-3">
          {frasesModelo.map((frase, index) => (
            <AccordionItem key={frase.id} value={frase.id}>
              <div className="flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <AccordionTrigger className="min-w-0">
                    <span className="block min-w-0 truncate">{frase.etiqueta || 'Frase sem etiqueta'}</span>
                  </AccordionTrigger>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button type="button" variant="ghost" size="icon" aria-label="Duplicar frase" onClick={() => duplicarFrase(index)}>
                    <Copy className="size-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" aria-label="Remover frase" onClick={() => removerFrase(index)}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
              <AccordionContent>
                <EditorFraseModelo frase={frase} onAlterar={(parcial) => alterarFrase(index, parcial)} />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <Button type="button" variant="outline" className="gap-1 self-start" onClick={adicionarFrase}>
          <Plus className="size-4" />
          Adicionar frase
        </Button>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Fragmentos ({fragmentos.length})</h2>
        <div className="flex flex-col gap-3">
          {fragmentos.map((fragmento, index) => (
            <div key={fragmento.id} className="flex items-start gap-2">
              <Textarea
                value={fragmento.texto}
                onChange={(e) => alterarFragmento(index, e.target.value)}
                placeholder="Texto do fragmento…"
                className="flex-1"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0"
                aria-label="Remover fragmento"
                onClick={() => removerFragmento(index)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
        </div>
        <Button type="button" variant="outline" className="gap-1 self-start" onClick={adicionarFragmento}>
          <Plus className="size-4" />
          Adicionar fragmento
        </Button>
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
