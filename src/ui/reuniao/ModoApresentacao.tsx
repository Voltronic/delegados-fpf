import { Fragment, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { campoPreenchido } from '@/domain/pendentes'
import { formatarTempo } from '@/domain/relogio'
import type { SlideResolvido } from '@/domain/resolucaoGuiao'
import { textoPessoa } from '@/domain/guiao'
import type { Guiao } from '@/domain/guiao'
import type { Campo } from '@/domain/campo'
import { CampoComNome } from '@/ui/comum/CampoComNome'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ChevronLeft, ChevronRight, Timer, X } from 'lucide-react'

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
  const [bulletAtivo, setBulletAtivo] = useState(0)
  const valoresCampos = useLiveQuery(() => db.valoresCampos.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const verificacoes = useLiveQuery(() => db.verificacoes.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const condicoesJogo = useLiveQuery(() => db.condicoesJogo.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const destaquesBullet = useLiveQuery(() => db.destaquesBulletGuiao.where('guiaoId').equals(guiao.id).toArray(), [guiao.id])
  const inicioXRef = useRef<number | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  /** Momento em que a apresentação abriu — capturado uma única vez, nunca reposto enquanto este ecrã estiver montado (regra 3 do `CLAUDE.md`: o timer é sempre derivado deste instante, nunca um contador acumulado). */
  const inicioApresentacaoRef = useRef(Date.now())
  const [agora, setAgora] = useState(() => Date.now())

  useEffect(() => {
    const intervalo = window.setInterval(() => setAgora(Date.now()), 1000)
    return () => window.clearInterval(intervalo)
  }, [])

  const indiceSeguro = Math.min(indice, Math.max(resolvidos.length - 1, 0))

  // Cada slide começa sempre no topo — sem isto, mudar de slide mantinha a posição do scroll do
  // slide anterior. O destaque do bullet é tratado em `irPara`, não aqui: ao entrar num slide a
  // avançar começa no 1.º bullet, mas a recuar (setas de cima, "Anterior", swipe) começa no último.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [indiceSeguro])

  // Setas esquerda/direita mudam de slide; cima/baixo (e espaço, como as setas para avançar —
  // pedido explícito, mesma tecla usada noutros apresentadores de slides) passam o destaque entre
  // bullets do slide atual, avançando/recuando de slide ao passar do último/primeiro bullet.
  // Ignorado a escrever num campo de texto ou com um botão focado (Presente/Ausente, Anterior/
  // Seguinte, ...), para nunca roubar a tecla ao que já lá está focado.
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      const alvo = e.target as HTMLElement | null
      if (alvo && (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.tagName === 'BUTTON')) return
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        irPara(indiceSeguro + 1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        irPara(indiceSeguro - 1)
      } else if (e.key === 'ArrowDown' || e.key === ' ') {
        e.preventDefault()
        moverBullet(1)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        moverBullet(-1)
      }
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [indiceSeguro, bulletAtivo])

  if (!valoresCampos || !verificacoes || !condicoesJogo || !destaquesBullet || resolvidos.length === 0) return null

  const atual = resolvidos[indiceSeguro]!
  // Sem linha em `destaquesBullet` para o campo, aparece sempre; com linha, só quando o bullet
  // associado (definido na Reunião normal, não aqui) está em destaque — reduz quantos campos
  // aparecem ao mesmo tempo no painel, o motivo de estar a sair dos limites do ecrã com slides
  // que têm muitos campos de uma vez.
  // Campos de presença (`tipo: 'presenca'`, sem `ambito: 'por-equipa'`) marcados "Ausente" nem
  // entram na contagem — mesma condição de `ocultarAusentes` em `CampoComNome`, aqui só para o
  // "sm:border-l" do painel lateral não aparecer vazio quando todos os campos restantes forem
  // pessoas ausentes (`CampoComNome` já devolve `null` para esses, individualmente).
  const camposVisiveis = atual.campos.filter((campo) => {
    const destaque = destaquesBullet.find((d) => d.campoId === campo.id)
    if (destaque && destaque.bulletId !== atual.bullets[bulletAtivo]?.id) return false
    if (campo.tipo === 'presenca' && campo.ambito !== 'por-equipa') {
      const valor = valoresCampos.find((v) => v.campoId === campo.id && v.equipa === undefined)?.valor
      if (valor === false) return false
    }
    return true
  })

  function irPara(novoIndice: number) {
    const alvo = Math.max(0, Math.min(resolvidos.length - 1, novoIndice))
    if (alvo === indiceSeguro) return
    setIndice(alvo)
    // A recuar de slide, o destaque começa no último bullet (pedido explícito); a avançar, no
    // primeiro — como se a apresentação estivesse sempre a "continuar" na direção em que se anda.
    if (alvo < indiceSeguro) {
      const totalDoAlvo = resolvidos[alvo]?.bullets.length ?? 0
      setBulletAtivo(Math.max(0, totalDoAlvo - 1))
    } else {
      setBulletAtivo(0)
    }
  }

  function moverBullet(direcao: 1 | -1) {
    const totalBullets = resolvidos[indiceSeguro]?.bullets.length ?? 0
    if (totalBullets === 0) {
      irPara(indiceSeguro + direcao)
      return
    }
    const novo = bulletAtivo + direcao
    if (novo < 0) irPara(indiceSeguro - 1)
    else if (novo >= totalBullets) irPara(indiceSeguro + 1)
    else setBulletAtivo(novo)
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
        className="flex items-center justify-between p-3"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <Button variant="ghost" size="icon" onClick={onFechar} aria-label="Fechar apresentação">
          <X className="size-6" />
        </Button>
        <div className="flex items-center gap-3">
          <span className="text-muted-foreground flex items-center gap-1 text-sm tabular-nums" aria-label="Tempo de apresentação">
            <Timer className="size-4" />
            {formatarTempo(Math.floor((agora - inicioApresentacaoRef.current) / 1000))}
          </span>
          <span className="text-muted-foreground text-sm">
            {indiceSeguro + 1} de {resolvidos.length}
          </span>
        </div>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-6 pt-2 pb-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1 overflow-x-hidden">
            <h1 className="mb-4 text-2xl font-bold tracking-tight break-words text-balance">{atual.slide.tema || 'Slide sem tema'}</h1>

            {atual.slide.pessoa && (
              <p className="text-muted-foreground mb-4 text-lg break-words">
                {textoPessoa(guiao, atual.slide, bibliotecaCampos, valoresCampos, condicoesJogo, nomeEquipaVisitada, nomeEquipaVisitante)}
                {atual.slide.pessoa.descricao && <span className="block text-sm">{atual.slide.pessoa.descricao}</span>}
              </p>
            )}

            {atual.slide.avisoDestacado && (
              <p className="mb-6 rounded-lg bg-amber-500/15 p-4 text-lg font-medium break-words text-amber-700 dark:text-amber-400">
                {atual.slide.avisoDestacado}
              </p>
            )}

            {atual.bullets.length > 0 && (
              <ol className="flex flex-col gap-2 text-xl leading-snug">
                {atual.bullets.map((bullet, index) => {
                  const nomes = bullet.condicao ? nomesDeCondicao(bullet.condicao.id) : []
                  const ativo = index === bulletAtivo
                  return (
                    <Fragment key={index}>
                      {bullet.notaAntes && (
                        <p className="text-muted-foreground pl-9 text-base italic break-words opacity-80">{bullet.notaAntes}</p>
                      )}
                      <li
                        onClick={() => setBulletAtivo(index)}
                        className={cn(
                          'flex cursor-pointer gap-3 rounded-md px-2 py-1 break-words transition-colors',
                          ativo ? 'bg-primary/10 font-semibold text-foreground' : 'text-muted-foreground/60',
                        )}
                      >
                        <span className={cn('shrink-0', ativo ? 'text-primary font-bold' : 'text-muted-foreground/50')}>
                          {index + 1}.
                        </span>
                        <span>
                          {bullet.texto}
                          {bullet.descricao && <span className="block text-base font-normal opacity-80">{bullet.descricao}</span>}
                          {nomes.length > 0 && <span className="block text-base font-normal opacity-80">Nomes: {nomes.join(', ')}</span>}
                        </span>
                      </li>
                    </Fragment>
                  )
                })}
              </ol>
            )}
          </div>

          {camposVisiveis.length > 0 && (
            <div className="flex flex-col gap-3 sm:w-72 sm:shrink-0 sm:border-l sm:pl-4">
              {camposVisiveis.map((campo) => (
                <CampoComNome
                  key={campo.id}
                  campo={campo}
                  jogoId={jogoId}
                  valoresCampos={valoresCampos}
                  pendente={pendente(campo)}
                  nomeEquipaVisitada={nomeEquipaVisitada}
                  nomeEquipaVisitante={nomeEquipaVisitante}
                  colapsavelSeCompleto
                  compacto
                  ocultarAusentes
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <div
        className="flex items-center gap-3 border-t p-4"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      >
        <Button
          variant="outline"
          size="lg"
          disabled={indiceSeguro === 0}
          onClick={() => irPara(indiceSeguro - 1)}
          className="h-12 flex-1 gap-1"
        >
          <ChevronLeft className="size-5" />
          Anterior
        </Button>
        <Button
          variant="outline"
          size="lg"
          disabled={indiceSeguro === resolvidos.length - 1}
          onClick={() => irPara(indiceSeguro + 1)}
          className="h-12 flex-1 gap-1"
        >
          Seguinte
          <ChevronRight className="size-5" />
        </Button>
      </div>
    </div>
  )
}
