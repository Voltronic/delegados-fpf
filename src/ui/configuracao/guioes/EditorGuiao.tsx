import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { atualizarGuiao } from '@/adapters/storage/guioes'
import { atribuirIdsSlides } from '@/domain/guiao'
import type { Guiao, Slide } from '@/domain/guiao'
import { EditorSlide, normalizarCamposSlide } from './EditorSlide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Trash2 } from 'lucide-react'

interface EditorGuiaoProps {
  guiaoId: string
  onVoltar: () => void
}

export function EditorGuiao({ guiaoId, onVoltar }: EditorGuiaoProps) {
  const guiaoExistente = useLiveQuery(() => db.guioes.get(guiaoId), [guiaoId])
  const desportos = useLiveQuery(() => db.desportos.toArray())
  const condicoes = useLiveQuery(() => db.condicoes.toArray())

  const [carregado, setCarregado] = useState(false)
  const [nome, setNome] = useState('')
  const [slides, setSlides] = useState<Slide[]>([])
  const slidesOriginaisRef = useRef<Slide[]>([])
  const [aGuardar, setAGuardar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!carregado && guiaoExistente) {
      const comIds = atribuirIdsSlides(guiaoExistente.slides)
      setNome(guiaoExistente.nome)
      setSlides(comIds)
      slidesOriginaisRef.current = comIds
      setCarregado(true)
    }
  }, [carregado, guiaoExistente])

  if (!carregado) return null

  const valido = nome.trim() !== ''
  const nomeDesporto = desportos?.find((d) => d.id === guiaoExistente?.desportoId)?.nome ?? guiaoExistente?.desportoId

  function alterarSlide(index: number, parcial: Partial<Slide>) {
    setSlides(slides.map((s, i) => (i === index ? { ...s, ...parcial } : s)))
  }

  function removerSlide(index: number) {
    setSlides(slides.filter((_, i) => i !== index).map((s, i) => ({ ...s, ordem: i + 1 })))
  }

  function moverSlide(index: number, destino: number) {
    const copia = [...slides]
    const [item] = copia.splice(index, 1)
    copia.splice(destino, 0, item!)
    setSlides(copia.map((s, i) => ({ ...s, ordem: i + 1 })))
  }

  function adicionarSlide() {
    setSlides([...slides, { id: crypto.randomUUID(), ordem: slides.length + 1, tema: '', bullets: [], campos: [] }])
  }

  async function guardar() {
    if (!valido) return
    setAGuardar(true)
    setErro(null)
    try {
      const slidesNormalizados = slides.map((slide) => {
        const original = slidesOriginaisRef.current.find((s) => s.id === slide.id)
        const idsExistentes = new Set((original?.campos ?? []).map((c) => c.id))
        return { ...slide, campos: normalizarCamposSlide(slide.campos, idsExistentes) }
      })
      const dados: Omit<Guiao, 'id' | 'desportoId'> = { nome: nome.trim(), slides: slidesNormalizados }
      await atualizarGuiao(guiaoId, dados)
      onVoltar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível guardar o guião')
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
        <h1 className="text-xl font-semibold tracking-tight">Editar guião</h1>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="nome-guiao">Nome</Label>
          <Input id="nome-guiao" value={nome} onChange={(e) => setNome(e.target.value)} />
        </div>
        <div className="flex flex-col gap-2">
          <Label>Desporto</Label>
          <p className="text-muted-foreground flex h-9 items-center text-sm">{nomeDesporto}</p>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Slides ({slides.length})</h2>

        <Accordion type="single" collapsible className="rounded-lg border px-3">
          {slides.map((slide, index) => (
            <AccordionItem key={slide.id} value={slide.id!}>
              <div className="flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <AccordionTrigger className="min-w-0">
                    <span className="block min-w-0 truncate">{slide.tema || 'Slide sem tema'}</span>
                  </AccordionTrigger>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button type="button" variant="ghost" size="icon" aria-label="Mover para cima" disabled={index === 0} onClick={() => moverSlide(index, index - 1)}>
                    <ArrowUp className="size-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" aria-label="Mover para baixo" disabled={index === slides.length - 1} onClick={() => moverSlide(index, index + 1)}>
                    <ArrowDown className="size-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" aria-label="Remover slide" onClick={() => removerSlide(index)}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
              <AccordionContent>
                <EditorSlide
                  slide={slide}
                  condicoes={condicoes}
                  outrosSlides={slides.filter((s) => s.id !== slide.id)}
                  onAlterar={(parcial) => alterarSlide(index, parcial)}
                />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>

        <Button type="button" variant="outline" className="gap-1 self-start" onClick={adicionarSlide}>
          <Plus className="size-4" />
          Adicionar slide
        </Button>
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
