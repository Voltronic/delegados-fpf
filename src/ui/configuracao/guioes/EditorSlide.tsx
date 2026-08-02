import type { Condicao } from '@/domain/condicao'
import type { Bullet, Slide } from '@/domain/guiao'
import type { Campo } from '@/domain/campo'
import { normalizarIdsNovos } from '@/domain/desporto'
import { slugificar } from '@/domain/formatacao'
import { EditorBullet } from './EditorBullet'
import { EditorCampoSlide } from './EditorCampoSlide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Plus, Trash2 } from 'lucide-react'

interface EditorSlideProps {
  slide: Slide
  condicoes: Condicao[] | undefined
  outrosSlides: Slide[]
  onAlterar: (parcial: Partial<Slide>) => void
}

export function EditorSlide({ slide, condicoes, outrosSlides, onAlterar }: EditorSlideProps) {
  const temPessoa = slide.pessoa !== undefined
  const temCondicao = slide.condicao !== undefined

  function alterarBullet(index: number, parcial: Partial<Bullet>) {
    onAlterar({ bullets: slide.bullets.map((b, i) => (i === index ? { ...b, ...parcial } : b)) })
  }

  function removerBullet(index: number) {
    onAlterar({ bullets: slide.bullets.filter((_, i) => i !== index) })
  }

  function adicionarBullet() {
    onAlterar({ bullets: [...slide.bullets, { texto: '' }] })
  }

  function alterarCampo(index: number, parcial: Partial<Campo>) {
    onAlterar({ campos: slide.campos.map((c, i) => (i === index ? { ...c, ...parcial } : c)) })
  }

  function removerCampo(index: number) {
    onAlterar({ campos: slide.campos.filter((_, i) => i !== index) })
  }

  function adicionarCampo() {
    onAlterar({ campos: [...slide.campos, { id: crypto.randomUUID(), etiqueta: '', tipo: 'texto' }] })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label>Tema</Label>
        <Input value={slide.tema} onChange={(e) => onAlterar({ tema: e.target.value })} />
      </div>

      <div className="flex flex-col gap-2">
        <Label>Tipo</Label>
        <Select
          value={slide.tipo ?? 'normal'}
          onValueChange={(v) => onAlterar({ tipo: v === 'apenas-dados' ? 'apenas-dados' : undefined })}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="normal">Normal</SelectItem>
            <SelectItem value="apenas-dados">Apenas dados</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-2">
        <Label>Aviso destacado (opcional)</Label>
        <Textarea value={slide.avisoDestacado ?? ''} onChange={(e) => onAlterar({ avisoDestacado: e.target.value || undefined })} />
      </div>

      <div className="flex flex-col gap-3 border-t pt-4">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={temPessoa}
            onCheckedChange={(v) => onAlterar({ pessoa: v === true ? { etiqueta: '' } : undefined })}
          />
          Tem pessoa associada
        </label>
        {slide.pessoa && (
          <div className="flex flex-col gap-3 pl-1">
            <div className="flex flex-col gap-2">
              <Label>Etiqueta</Label>
              <Input
                value={slide.pessoa.etiqueta}
                onChange={(e) => onAlterar({ pessoa: { ...slide.pessoa!, etiqueta: e.target.value } })}
                placeholder="Ex.: Nome do comandante"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Descrição (opcional)</Label>
              <Input
                value={slide.pessoa.descricao ?? ''}
                onChange={(e) => onAlterar({ pessoa: { ...slide.pessoa!, descricao: e.target.value || undefined } })}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={slide.pessoa.obrigatorio ?? false}
                onCheckedChange={(v) => onAlterar({ pessoa: { ...slide.pessoa!, obrigatorio: v === true } })}
              />
              Obrigatório
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={slide.pessoa.multiplo ?? false}
                onCheckedChange={(v) => onAlterar({ pessoa: { ...slide.pessoa!, multiplo: v === true } })}
              />
              Permite várias pessoas
            </label>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 border-t pt-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label>Depende de</Label>
            <Select
              value={slide.condicao?.id ?? 'nenhuma'}
              onValueChange={(v) =>
                onAlterar({ condicao: v === 'nenhuma' ? undefined : { id: v, quando: slide.condicao?.quando ?? 'sim' } })
              }
            >
              <SelectTrigger className="w-full">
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
          {temCondicao && (
            <div className="flex flex-col gap-2">
              <Label>Quando</Label>
              <Select
                value={slide.condicao!.quando}
                onValueChange={(v: 'sim' | 'nao') => onAlterar({ condicao: { id: slide.condicao!.id, quando: v } })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sim">Sim</SelectItem>
                  <SelectItem value="nao">Não</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {temCondicao && (
          <div className="flex flex-col gap-3 pl-1">
            <p className="text-muted-foreground text-sm">
              Posição alternativa — para onde este slide sobe quando a condição inversa se verifica.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label>Nova ordem</Label>
                <Input
                  type="number"
                  value={slide.ordemAlternativa?.ordem ?? ''}
                  onChange={(e) =>
                    onAlterar({
                      ordemAlternativa: e.target.value
                        ? {
                            condicao: slide.ordemAlternativa?.condicao ?? { id: slide.condicao!.id, quando: slide.condicao!.quando === 'sim' ? 'nao' : 'sim' },
                            ordem: Number(e.target.value),
                            nota: slide.ordemAlternativa?.nota,
                          }
                        : undefined,
                    })
                  }
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label>Nota (opcional)</Label>
                <Input
                  value={slide.ordemAlternativa?.nota ?? ''}
                  onChange={(e) =>
                    onAlterar({
                      ordemAlternativa: slide.ordemAlternativa
                        ? { ...slide.ordemAlternativa, nota: e.target.value || undefined }
                        : undefined,
                    })
                  }
                  disabled={!slide.ordemAlternativa}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t pt-4">
        <h3 className="text-sm font-semibold">Perguntas ({slide.bullets.length})</h3>
        <Accordion type="single" collapsible>
          {slide.bullets.map((bullet, index) => (
            <AccordionItem key={index} value={String(index)}>
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <AccordionTrigger className="min-w-0">
                    <span className="block min-w-0 truncate">{bullet.texto || 'Pergunta sem texto'}</span>
                  </AccordionTrigger>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="shrink-0"
                  aria-label="Remover pergunta"
                  onClick={() => removerBullet(index)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
              <AccordionContent>
                <EditorBullet
                  bullet={bullet}
                  condicoes={condicoes}
                  outrosSlides={outrosSlides}
                  onAlterar={(parcial) => alterarBullet(index, parcial)}
                />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <Button type="button" variant="outline" size="sm" className="gap-1 self-start" onClick={adicionarBullet}>
          <Plus className="size-4" />
          Adicionar pergunta
        </Button>
      </div>

      <div className="flex flex-col gap-2 border-t pt-4">
        <h3 className="text-sm font-semibold">Campos ({slide.campos.length})</h3>
        <Accordion type="single" collapsible>
          {slide.campos.map((campo, index) => (
            <AccordionItem key={campo.id} value={campo.id}>
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <AccordionTrigger className="min-w-0">
                    <span className="block min-w-0 truncate">{campo.etiqueta || 'Campo sem etiqueta'} — {campo.tipo}</span>
                  </AccordionTrigger>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="shrink-0"
                  aria-label="Remover campo"
                  onClick={() => removerCampo(index)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
              <AccordionContent>
                <EditorCampoSlide campo={campo} condicoes={condicoes} onAlterar={(parcial) => alterarCampo(index, parcial)} />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <Button type="button" variant="outline" size="sm" className="gap-1 self-start" onClick={adicionarCampo}>
          <Plus className="size-4" />
          Adicionar campo
        </Button>
      </div>
    </div>
  )
}

/** Dá ids legíveis aos campos novos de um slide, sem tocar nos já existentes. */
export function normalizarCamposSlide(campos: Campo[], idsExistentes: ReadonlySet<string>): Campo[] {
  return normalizarIdsNovos(campos, idsExistentes, slugificar)
}
