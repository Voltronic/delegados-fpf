import { useRef, useState } from 'react'
import logoFpf from '@/assets/fpf-logo.png'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  ClipboardCheck,
  FileText,
  ListChecks,
  Play,
  Settings,
  Share2,
  ShieldCheck,
  Users,
  Zap,
  X,
} from 'lucide-react'

interface TourInicialProps {
  onConcluido: () => void
}

interface ModoResumo {
  Icone: typeof ListChecks
  etiqueta: string
  descricao: string
}

const MODOS: ModoResumo[] = [
  { Icone: ListChecks, etiqueta: 'Contexto', descricao: 'reúne o contexto antes de saíres de casa' },
  { Icone: ClipboardCheck, etiqueta: 'Pré-jogo', descricao: 'verificações e procedimentos já no local' },
  { Icone: Users, etiqueta: 'Reunião', descricao: 'apresentação às equipas, antes do apito inicial' },
  { Icone: Play, etiqueta: 'Jogo', descricao: 'eventos e ocorrências registados em tempo real' },
  { Icone: FileText, etiqueta: 'Pós-jogo', descricao: 'gera o Boletim e o Relatório de Ocorrências' },
]

interface Slide {
  render: () => React.ReactNode
}

const SLIDES: Slide[] = [
  {
    render: () => (
      <>
        <img src={logoFpf} alt="" className="mb-6 h-24 w-auto" />
        <h1 className="mb-3 text-2xl font-semibold tracking-tight text-balance">Bem-vindo, Delegado FPF</h1>
        <p className="text-muted-foreground text-base text-balance">
          Esta app ajuda-te a preparar, acompanhar e reportar os jogos onde és delegado — futebol, futsal e futebol de praia. Uma volta rápida antes de
          começares.
        </p>
      </>
    ),
  },
  {
    render: () => (
      <>
        <ShieldCheck className="text-primary mb-6 size-16" strokeWidth={1.5} />
        <h1 className="mb-3 text-2xl font-semibold tracking-tight text-balance">Tudo fica no teu dispositivo</h1>
        <p className="text-muted-foreground text-base text-balance">
          Sem internet, sem conta, sem nuvem — tudo o que registas fica guardado só aqui. Para levar um jogo para outro telemóvel ou tablet, exporta um
          ficheiro e envia por partilha do Android (ex.: Quick Share).
        </p>
      </>
    ),
  },
  {
    render: () => (
      <>
        <h1 className="mb-5 text-2xl font-semibold tracking-tight text-balance">Um jogo, cinco modos</h1>
        <div className="flex w-full max-w-xs flex-col gap-3 text-left">
          {MODOS.map(({ Icone, etiqueta, descricao }) => (
            <div key={etiqueta} className="flex items-center gap-3">
              <span className="bg-secondary text-secondary-foreground flex size-10 shrink-0 items-center justify-center rounded-full">
                <Icone className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="font-medium">{etiqueta}</p>
                <p className="text-muted-foreground text-sm">{descricao}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="text-muted-foreground mt-5 text-sm text-balance">
          Muda de modo a qualquer momento na barra em baixo do ecrã. Cada um explica as suas próprias opções na primeira vez que o abrires.
        </p>
      </>
    ),
  },
  {
    render: () => (
      <>
        <Zap className="text-primary mb-6 size-16" strokeWidth={1.5} />
        <h1 className="mb-3 text-2xl font-semibold tracking-tight text-balance">Rápido onde importa</h1>
        <p className="text-muted-foreground text-base text-balance">
          Nos cinco modos de jogo, cada registo fica a três toques ou menos. Escreveste? Já está guardado — não há botão de "guardar" para carregar nem
          risco de perder o que escreveste.
        </p>
      </>
    ),
  },
  {
    render: () => (
      <>
        <Settings className="text-primary mb-6 size-16" strokeWidth={1.5} />
        <h1 className="mb-3 text-2xl font-semibold tracking-tight text-balance">Configuração, ao teu ritmo</h1>
        <p className="text-muted-foreground text-base text-balance">
          Guiões, campos, condições e competições configuram-se uma vez, em casa, sem pressa — acede pelo ícone de engrenagem na lista de jogos. O ícone de{' '}
          <Share2 className="mx-0.5 inline size-4 align-text-bottom" /> partilha exporta um jogo para enviar a outro dispositivo.
        </p>
      </>
    ),
  },
]

/**
 * Tour de boas-vindas — mostrado uma vez (ver `preferenciasApp.tourVisto`), pode ser saltado a
 * qualquer momento. Mesmo padrão visual de `ModoApresentacao.tsx` (overlay a preencher o ecrã,
 * swipe horizontal, "Anterior"/"Seguinte" em baixo) — nunca inventar um componente novo para algo
 * que já existe na app (regra 11 do `CLAUDE.md`).
 */
export function TourInicial({ onConcluido }: TourInicialProps) {
  const [indice, setIndice] = useState(0)
  const inicioXRef = useRef<number | null>(null)
  const naUltima = indice === SLIDES.length - 1

  function irPara(novoIndice: number) {
    setIndice(Math.max(0, Math.min(SLIDES.length - 1, novoIndice)))
  }

  function aoTocarInicio(e: React.TouchEvent) {
    inicioXRef.current = e.touches[0]!.clientX
  }

  function aoTocarFim(e: React.TouchEvent) {
    if (inicioXRef.current === null) return
    const delta = e.changedTouches[0]!.clientX - inicioXRef.current
    inicioXRef.current = null
    if (delta > 60) irPara(indice - 1)
    else if (delta < -60) naUltima ? onConcluido() : irPara(indice + 1)
  }

  return (
    <div className="bg-background fixed inset-0 z-50 flex flex-col" onTouchStart={aoTocarInicio} onTouchEnd={aoTocarFim}>
      <div className="flex items-center justify-between p-3" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
        <div className="flex gap-1.5 pl-1">
          {SLIDES.map((_, i) => (
            <span key={i} className={cn('size-1.5 rounded-full transition-colors', i === indice ? 'bg-primary' : 'bg-muted')} />
          ))}
        </div>
        <Button variant="ghost" size="sm" onClick={onConcluido} aria-label="Saltar tour" className="gap-1">
          Saltar
          <X className="size-4" />
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-8 text-center">{SLIDES[indice]!.render()}</div>

      <div className="flex items-center gap-3 border-t p-4" style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}>
        <Button variant="outline" size="lg" disabled={indice === 0} onClick={() => irPara(indice - 1)} className="h-12 flex-1">
          Anterior
        </Button>
        <Button size="lg" onClick={() => (naUltima ? onConcluido() : irPara(indice + 1))} className="h-12 flex-1">
          {naUltima ? 'Começar' : 'Seguinte'}
        </Button>
      </div>
    </div>
  )
}
