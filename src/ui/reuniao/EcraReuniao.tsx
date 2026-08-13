import { Fragment, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { avaliarCondicao } from '@/domain/condicaoJogo'
import { resolverSlides } from '@/domain/resolucaoGuiao'
import { textoPessoa } from '@/domain/guiao'
import type { Bullet, Slide } from '@/domain/guiao'
import { definirBulletDestaqueDoCampo } from '@/adapters/storage/valoresCampos'
import { concluirReuniao, iniciarApresentacaoReuniao, pararApresentacaoReuniao } from '@/adapters/storage/jogos'
import { CampoComNome } from '@/ui/comum/CampoComNome'
import { ModoApresentacao } from './ModoApresentacao'
import { DicaEcra } from '@/ui/comum/DicaEcra'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { Play, Users } from 'lucide-react'

interface EcraReuniaoProps {
  jogoId: string
}

/** Tema do primeiro slide de todos os guiões — só destaque visual (fundo ligeiramente diferente). */
const TEMA_DADOS_JOGO = 'Dados do jogo'

function posicaoIncerta(slide: Slide, condicoesJogo: Parameters<typeof avaliarCondicao>[1]): boolean {
  if (slide.ordemAlternativa) return avaliarCondicao(slide.ordemAlternativa.condicao, condicoesJogo) === 'indeterminado'
  if (slide.condicao) return avaliarCondicao(slide.condicao, condicoesJogo) === 'indeterminado'
  return false
}

export function EcraReuniao({ jogoId }: EcraReuniaoProps) {
  const [aApresentar, setAApresentar] = useState(false)
  const jogo = useLiveQuery(() => db.jogos.get(jogoId), [jogoId])
  const condicoesJogo = useLiveQuery(() => db.condicoesJogo.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const valoresCampos = useLiveQuery(() => db.valoresCampos.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const bibliotecaCampos = useLiveQuery(() => db.campos.toArray())
  const equipas = useLiveQuery(() => db.equipas.toArray())
  const clubes = useLiveQuery(() => db.clubes.toArray())
  const destaquesBullet = useLiveQuery(
    () => db.destaquesBulletGuiao.where('guiaoId').equals(jogo?.guiaoCongelado.id ?? '').toArray(),
    [jogo?.guiaoCongelado.id],
  )

  if (!jogo || !condicoesJogo || !valoresCampos || !bibliotecaCampos || !destaquesBullet) return null

  // Posição do bullet associado ao campo, DENTRO DESTE JOGO — a associação em si guarda o id do
  // bullet (`DestaqueBulletCampo.bulletId`), nunca uma posição, precisamente para sobreviver a
  // reordenações e a bullets condicionais (o mesmo bullet pode estar numa posição diferente, ou
  // nem aparecer, consoante as condições deste jogo em concreto).
  function numeroBulletDe(campoId: string, bullets: Bullet[]): number | null {
    const bulletId = destaquesBullet!.find((d) => d.campoId === campoId)?.bulletId
    if (!bulletId) return null
    const indice = bullets.findIndex((b) => b.id === bulletId)
    return indice === -1 ? null : indice + 1
  }

  function nomeEquipa(equipaId: string): string {
    const equipa = equipas?.find((e) => e.id === equipaId)
    const clube = equipa && clubes?.find((c) => c.id === equipa.clubeId)
    return clube?.nome ?? '—'
  }

  const guiao = jogo.guiaoCongelado
  const resolvidos = resolverSlides(guiao, condicoesJogo, bibliotecaCampos, jogo.competicaoId)

  function nomesDe(condicaoId: string): string[] {
    return condicoesJogo?.find((c) => c.condicaoId === condicaoId)?.nomes ?? []
  }

  return (
    <div className="flex flex-col gap-4 pb-44">
      <DicaEcra
        ecraId="reuniao"
        titulo="Reunião"
        itens={[
          { Icone: Users, titulo: 'Cartões de slides', descricao: 'Cada um mostra o tema, as perguntas e os campos a preencher (nomes, respostas) para essa parte da reunião.' },
          { Icone: Play, titulo: 'Apresentar', descricao: 'Abre o modo ecrã inteiro, slide a slide, para conduzires a reunião com as equipas; no fim marca-a como concluída.' },
        ]}
      />
      {aApresentar && (
        <ModoApresentacao
          jogoId={jogoId}
          guiao={guiao}
          resolvidos={resolvidos}
          bibliotecaCampos={bibliotecaCampos}
          nomeEquipaVisitada={nomeEquipa(jogo.equipaVisitadaId)}
          nomeEquipaVisitante={nomeEquipa(jogo.equipaVisitanteId)}
          onFechar={() => {
            setAApresentar(false)
            pararApresentacaoReuniao(jogoId)
          }}
        />
      )}

      <Button
        size="lg"
        className="shadow-elevation-3 fixed right-6 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] h-14 gap-2 rounded-full pr-6 pl-5 text-base"
        onClick={() => {
          setAApresentar(true)
          concluirReuniao(jogoId)
          iniciarApresentacaoReuniao(jogoId)
        }}
      >
        <Play className="size-5" />
        Apresentar
      </Button>

      <div className="flex flex-col gap-3">
        {resolvidos.map(({ slide, bullets, campos }) => (
          <Card
            key={slide.id ?? slide.tema}
            className={cn(slide.tema === TEMA_DADOS_JOGO && 'border-2 border-secondary bg-secondary/15')}
          >
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">{slide.tema || 'Slide sem tema'}</CardTitle>
                {posicaoIncerta(slide, condicoesJogo) && <Badge variant="secondary">Posição pode mudar</Badge>}
              </div>
              {slide.pessoa && (
                <CardDescription>
                  {textoPessoa(
                    guiao,
                    slide,
                    bibliotecaCampos,
                    valoresCampos,
                    condicoesJogo,
                    nomeEquipa(jogo.equipaVisitadaId),
                    nomeEquipa(jogo.equipaVisitanteId),
                  )}
                  {slide.pessoa.descricao && <span className="block text-xs">{slide.pessoa.descricao}</span>}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                {slide.avisoDestacado && (
                  <p className="rounded-md bg-amber-500/15 p-2 text-sm font-medium text-amber-700 dark:text-amber-400">
                    {slide.avisoDestacado}
                  </p>
                )}
                {bullets.length > 0 && (
                  <ol className="flex flex-col gap-1.5 list-decimal pl-5 text-sm marker:text-muted-foreground">
                    {bullets.map((bullet, index) => {
                      const nomes = bullet.condicao ? nomesDe(bullet.condicao.id) : []
                      return (
                        <Fragment key={index}>
                          {bullet.notaAntes && (
                            <p className="text-muted-foreground pl-0.5 text-xs italic">{bullet.notaAntes}</p>
                          )}
                          <li>
                            {bullet.texto}
                            {bullet.descricao && <span className="text-muted-foreground"> — {bullet.descricao}</span>}
                            {nomes.length > 0 && <span className="text-muted-foreground block text-xs">Nomes: {nomes.join(', ')}</span>}
                          </li>
                        </Fragment>
                      )
                    })}
                  </ol>
                )}
                {bullets.length === 0 && campos.length === 0 && (
                  <p className="text-muted-foreground text-sm">Sem perguntas nem campos.</p>
                )}
              </div>
              {campos.length > 0 && (
                <div className="flex flex-col gap-3 sm:w-[21rem] sm:shrink-0 sm:border-l sm:pl-4">
                  {campos.map((campo) => (
                    <div key={campo.id} className="flex items-start gap-2">
                      {bullets.length > 0 && (
                        <div className="flex shrink-0 flex-col gap-1 pt-7">
                          <Label htmlFor={`bullet-${campo.id}`} className="sr-only">
                            Bullet a que "{campo.etiqueta}" pertence, na apresentação
                          </Label>
                          <Input
                            id={`bullet-${campo.id}`}
                            type="number"
                            min={1}
                            max={bullets.length}
                            placeholder="—"
                            value={numeroBulletDe(campo.id, bullets) ?? ''}
                            onChange={(e) => {
                              const numero = e.target.value === '' ? null : Number(e.target.value)
                              const bulletId = numero === null ? null : (bullets[numero - 1]?.id ?? null)
                              definirBulletDestaqueDoCampo(guiao.id, campo.id, bulletId)
                            }}
                            className="h-9 w-12 px-1 text-center"
                          />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <CampoComNome
                          campo={campo}
                          jogoId={jogoId}
                          valoresCampos={valoresCampos}
                          nomeEquipaVisitada={nomeEquipa(jogo.equipaVisitadaId)}
                          nomeEquipaVisitante={nomeEquipa(jogo.equipaVisitanteId)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
