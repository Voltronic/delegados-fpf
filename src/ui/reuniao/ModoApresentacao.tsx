import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { campoPreenchido } from '@/domain/pendentes'
import type { SlideResolvido } from '@/domain/resolucaoGuiao'
import { textoPessoa } from '@/domain/guiao'
import type { Guiao } from '@/domain/guiao'
import type { Campo } from '@/domain/campo'
import { CampoComNome } from '@/ui/comum/CampoComNome'
import { Button } from '@/components/ui/button'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

interface ModoApresentacaoProps {
  jogoId: string
  guiao: Guiao
  resolvidos: SlideResolvido[]
  bibliotecaCampos: Campo[]
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
  onFechar: () => void
}

export function ModoApresentacao({
  jogoId,
  guiao,
  resolvidos,
  bibliotecaCampos,
  nomeEquipaVisitada,
  nomeEquipaVisitante,
  onFechar,
}: ModoApresentacaoProps) {
  const [indice, setIndice] = useState(0)
  const valoresCampos = useLiveQuery(() => db.valoresCampos.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const verificacoes = useLiveQuery(() => db.verificacoes.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const condicoesJogo = useLiveQuery(() => db.condicoesJogo.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const inicioXRef = useRef<number | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const indiceSeguro = Math.min(indice, Math.max(resolvidos.length - 1, 0))

  // Cada slide começa sempre no topo — sem isto, mudar de slide mantinha a posição do scroll do
  // slide anterior, mostrando o meio/fim do slide novo em vez do título.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [indiceSeguro])

  if (!valoresCampos || !verificacoes || !condicoesJogo || resolvidos.length === 0) return null

  const atual = resolvidos[indiceSeguro]!

  function irPara(novoIndice: number) {
    setIndice(Math.max(0, Math.min(resolvidos.length - 1, novoIndice)))
  }

  function aoTocarInicio(e: React.TouchEvent) {
    inicioXRef.current = e.touches[0]!.clientX
  }

  function aoTocarFim(e: React.TouchEvent) {
    if (inicioXRef.current === null) return
    const delta = e.changedTouches[0]!.clientX - inicioXRef.current
    inicioXRef.current = null
    if (delta > 60) irPara(indiceSeguro - 1)
    else if (delta < -60) irPara(indiceSeguro + 1)
  }

  function nomesDeCondicao(condicaoId: string): string[] {
    return condicoesJogo!.find((c) => c.condicaoId === condicaoId)?.nomes ?? []
  }

  function pendente(campo: Campo): boolean {
    return !campoPreenchido(campo, valoresCampos!, verificacoes!)
  }

  return (
    <div
      className="bg-background fixed inset-0 z-50 flex flex-col"
      onTouchStart={aoTocarInicio}
      onTouchEnd={aoTocarFim}
    >
      <div
        className="flex items-center justify-between p-4"
        style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
      >
        <Button variant="ghost" size="icon" onClick={onFechar} aria-label="Fechar apresentação">
          <X className="size-6" />
        </Button>
        <span className="text-muted-foreground text-sm">
          {indiceSeguro + 1} de {resolvidos.length}
        </span>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <h1 className="mb-4 text-2xl font-bold tracking-tight text-balance">{atual.slide.tema || 'Slide sem tema'}</h1>

            {atual.slide.pessoa && (
              <p className="text-muted-foreground mb-4 text-lg">
                {textoPessoa(guiao, atual.slide, bibliotecaCampos, valoresCampos, condicoesJogo, nomeEquipaVisitada, nomeEquipaVisitante)}
              </p>
            )}

            {atual.slide.avisoDestacado && (
              <p className="mb-6 rounded-lg bg-amber-500/15 p-4 text-lg font-medium text-amber-700 dark:text-amber-400">
                {atual.slide.avisoDestacado}
              </p>
            )}

            {atual.bullets.length > 0 && (
              <ol className="flex flex-col gap-6 list-decimal pl-7 text-xl leading-snug marker:text-muted-foreground">
                {atual.bullets.map((bullet, index) => {
                  const nomes = bullet.condicao ? nomesDeCondicao(bullet.condicao.id) : []
                  return (
                    <li key={index}>
                      {bullet.texto}
                      {bullet.descricao && <span className="text-muted-foreground block text-base">{bullet.descricao}</span>}
                      {nomes.length > 0 && <span className="text-muted-foreground block text-base">Nomes: {nomes.join(', ')}</span>}
                    </li>
                  )
                })}
              </ol>
            )}
          </div>

          {atual.campos.length > 0 && (
            <div className="flex flex-col gap-4 sm:w-80 sm:shrink-0">
              {atual.campos.map((campo) => (
                <CampoComNome
                  key={campo.id}
                  campo={campo}
                  jogoId={jogoId}
                  valoresCampos={valoresCampos}
                  pendente={pendente(campo)}
                  nomeEquipaVisitada={nomeEquipaVisitada}
                  nomeEquipaVisitante={nomeEquipaVisitante}
                  colapsavelSeCompleto
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <div
        className="flex items-center justify-between gap-3 border-t p-4"
        style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
      >
        <Button variant="outline" size="lg" disabled={indiceSeguro === 0} onClick={() => irPara(indiceSeguro - 1)} className="gap-1">
          <ChevronLeft className="size-5" />
          Anterior
        </Button>
        <Button
          variant="outline"
          size="lg"
          disabled={indiceSeguro === resolvidos.length - 1}
          onClick={() => irPara(indiceSeguro + 1)}
          className="gap-1"
        >
          Seguinte
          <ChevronRight className="size-5" />
        </Button>
      </div>
    </div>
  )
}
