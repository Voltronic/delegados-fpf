import { useState } from 'react'
import { definirValorCampo } from '@/adapters/storage/valoresCampos'
import { TIPOS_COM_BOTOES, podeMarcarNaoAplicavel, resumoValorCampo, rotuloNaoAplicavel, valorTemConteudo } from '@/domain/campo'
import type { Campo, ValorCampo } from '@/domain/campo'
import { InputValorCampo } from './InputValorCampo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

interface CampoComNomeProps {
  campo: Campo
  jogoId: string
  valoresCampos: ValorCampo[]
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
  /** Destaque a vermelho (usado na apresentação fullscreen e no painel de pendentes). */
  pendente?: boolean
  /**
   * Só no modo apresentação, para poupar espaço: campos já respondidos (dos `TIPOS_COM_BOTOES`)
   * colapsam a uma linha de texto em vez dos botões/input. Toca na linha para reabrir a edição.
   */
  colapsavelSeCompleto?: boolean
  /**
   * Só no modo apresentação: texto mais pequeno — o painel lateral ali é mais estreito que o
   * da Reunião normal, com muitos campos empilhados ao mesmo tempo (alguns tablets mostravam
   * conteúdo a sair fora dos limites do ecrã).
   */
  compacto?: boolean
  /**
   * Só no modo apresentação: campos de presença (`tipo: 'presenca'`, ex.: AA1, Observador,
   * Diretor de Comunicação) marcados "Ausente" nem aparecem — nada a apresentar sobre alguém
   * que não vai estar na reunião. Na Reunião normal (edição) continuam sempre visíveis, mesmo
   * ausentes, para o delegado poder corrigir a resposta.
   */
  ocultarAusentes?: boolean
}

export function CampoComNome({
  campo,
  jogoId,
  valoresCampos,
  nomeEquipaVisitada,
  nomeEquipaVisitante,
  pendente,
  colapsavelSeCompleto,
  compacto,
  ocultarAusentes,
}: CampoComNomeProps) {
  function valorDe(equipa?: 'visitada' | 'visitante') {
    return valoresCampos.find((v) => v.campoId === campo.id && v.equipa === equipa)?.valor
  }

  function ausente(equipa?: 'visitada' | 'visitante') {
    return campo.tipo === 'presenca' && valorDe(equipa) === false
  }

  function nomeDe(equipa?: 'visitada' | 'visitante') {
    return valoresCampos.find((v) => v.campoId === campo.id && v.equipa === equipa)?.nome
  }

  function estadoDe(equipa?: 'visitada' | 'visitante') {
    return valoresCampos.find((v) => v.campoId === campo.id && v.equipa === equipa)?.estado
  }

  function completo(equipa?: 'visitada' | 'visitante') {
    return (
      !!colapsavelSeCompleto &&
      TIPOS_COM_BOTOES.includes(campo.tipo) &&
      valorTemConteudo(campo, { valor: valorDe(equipa), nome: nomeDe(equipa), estado: estadoDe(equipa) })
    )
  }

  /**
   * Abre por omissão qualquer campo ainda por preencher no momento em que este slide é montado.
   * Fica aberto enquanto se escreve (só colapsa ao perder o foco, nunca a meio — colapsar logo ao
   * primeiro dígito de um número não deixava escrever o resto) e ao tocar para reabrir um já colapsado.
   */
  const [abertos, setAbertos] = useState<Set<'visitada' | 'visitante' | 'unica'>>(() => {
    const chaves: ('visitada' | 'visitante' | 'unica')[] = campo.ambito === 'por-equipa' ? ['visitada', 'visitante'] : ['unica']
    return new Set(chaves.filter((chave) => !completo(chave === 'unica' ? undefined : chave)))
  })

  function aoPerderFoco(e: React.FocusEvent<HTMLDivElement>, equipa: 'visitada' | 'visitante' | undefined, chave: 'visitada' | 'visitante' | 'unica') {
    if (!colapsavelSeCompleto) return
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
    if (!completo(equipa)) return
    setAbertos((atual) => {
      const novo = new Set(atual)
      novo.delete(chave)
      return novo
    })
  }

  const opcoesDeCampo = campo.opcoesDeCampo
    ? ((valoresCampos.find((v) => v.campoId === campo.opcoesDeCampo && v.equipa === undefined)?.valor as string[] | undefined) ?? [])
    : undefined

  function campoUnitario(equipa?: 'visitada' | 'visitante') {
    const valor = valorDe(equipa)
    const nome = nomeDe(equipa)
    const estado = estadoDe(equipa)
    const naoAplicavel = estado === 'nao-aplicavel'
    const mostrarNaoAplicavel = podeMarcarNaoAplicavel(campo, valor)

    const chave = equipa ?? 'unica'
    if (completo(equipa) && !abertos.has(chave)) {
      return (
        <button
          type="button"
          onClick={() => setAbertos((atual) => new Set(atual).add(chave))}
          className={cn(
            // `flex items-center`, sempre: no modo apresentação (`compacto`), o wrapper à volta
            // força `h-6`/`min-h-6` em TODOS os `<button>` lá dentro (incluindo este) — com
            // `box-sizing: border-box`, um `py-2` fixo por cima dessa altura forçada ficava sem
            // espaço para o texto (16px de padding vertical num botão de 24px), empurrando-o para
            // fora do centro em vez de o cortar por igual dos dois lados. `items-center` resolve
            // isto seja qual for a altura final, sem depender de padding para centrar.
            'bg-muted hover:bg-muted/70 flex items-center rounded-md pr-3 pl-1 text-left',
            compacto ? 'text-xs' : 'py-2 text-sm',
          )}
        >
          {resumoValorCampo(campo, valor, nome)}
        </button>
      )
    }

    return (
      <div className="flex flex-col gap-2" onBlur={(e) => aoPerderFoco(e, equipa, chave)}>
        <InputValorCampo
          campo={campo}
          valor={valor}
          jogoId={jogoId}
          opcoesDeCampo={opcoesDeCampo}
          onAlterar={(valor) => definirValorCampo(jogoId, campo.id, valor, equipa, nomeDe(equipa))}
          nomeEquipaVisitada={nomeEquipaVisitada}
          nomeEquipaVisitante={nomeEquipaVisitante}
        />
        {campo.tipo === 'presenca' && valor === true && (
          <Input
            placeholder="Nome"
            value={nomeDe(equipa) ?? ''}
            onChange={(e) => definirValorCampo(jogoId, campo.id, valor, equipa, e.target.value)}
          />
        )}
        {mostrarNaoAplicavel && (
          <Button
            type="button"
            size={compacto ? 'xs' : 'sm'}
            variant={naoAplicavel ? 'default' : 'outline'}
            className="self-start"
            onClick={() => definirValorCampo(jogoId, campo.id, valor ?? null, equipa, nomeDe(equipa), naoAplicavel ? 'preenchido' : 'nao-aplicavel')}
          >
            {rotuloNaoAplicavel(campo)}
          </Button>
        )}
      </div>
    )
  }

  if (ocultarAusentes && campo.ambito !== 'por-equipa' && ausente(undefined)) return null

  const equipasVisiveis =
    campo.ambito === 'por-equipa' ? (['visitada', 'visitante'] as const).filter((equipa) => !(ocultarAusentes && ausente(equipa))) : []
  if (campo.ambito === 'por-equipa' && equipasVisiveis.length === 0) return null

  return (
    <div
      className={cn(
        'flex flex-col gap-2',
        pendente && (compacto ? 'rounded-md bg-destructive/10 p-1.5 ring-1 ring-destructive' : 'rounded-lg bg-destructive/10 p-3 ring-2 ring-destructive'),
        // Sem prop própria em cada uso do InputValorCampo: força tudo lá dentro a encolher. Os alvos
        // têm de ser mais pequenos do que o tamanho "sm"/altura por omissão do Button/Input (h-7/h-8)
        // — pedir o mesmo valor que já é o padrão não muda nada (confirmado ao vivo antes de enviar).
        compacto &&
          '[&_button]:h-6 [&_button]:min-h-6 [&_button]:gap-1 [&_button]:px-1.5 [&_button]:text-[11px] [&_input]:h-7 [&_input]:min-h-0 [&_input]:px-1.5 [&_input]:text-[11px]',
      )}
    >
      <Label className={cn(compacto && 'text-xs')}>
        {campo.etiqueta}
        {pendente && <span className="text-destructive"> · por preencher</span>}
      </Label>
      {campo.ambito === 'por-equipa' ? (
        // Sempre uma coluna: este componente só aparece em painéis laterais estreitos (Reunião e
        // apresentação), nunca numa coluna larga — `sm:grid-cols-2` reage à largura da janela, não
        // à do painel, e espremia os dois campos lado a lado mesmo em ecrãs de tablet.
        <div className="grid grid-cols-1 gap-3">
          {equipasVisiveis.map((equipa) => (
            <div key={equipa} className="flex flex-col gap-1">
              <span className="text-muted-foreground text-xs">
                {equipa === 'visitada' ? `${nomeEquipaVisitada} (Visitada)` : `${nomeEquipaVisitante} (Visitante)`}
              </span>
              {campoUnitario(equipa)}
            </div>
          ))}
        </div>
      ) : (
        campoUnitario(undefined)
      )}
    </div>
  )
}
