import { Fragment } from 'react'

interface TextoComEnfaseProps {
  texto: string
  className?: string
}

/**
 * Texto livre com negrito (`**assim**`), quebras de linha (`\n`) e sub-bullets (linha a começar
 * por `- `) — usado na descrição de bullets do guião (`Bullet.descricao`), o único sítio da app
 * com texto longo o suficiente para precisar de ênfase/estrutura. Sintaxe deliberadamente mínima
 * (sem itálico/listas numeradas/etc.) — nunca guardado como HTML (regra: nada de
 * `dangerouslySetInnerHTML`, sempre texto simples interpretado em runtime).
 */
export function TextoComEnfase({ texto, className }: TextoComEnfaseProps) {
  const linhas = texto.split('\n')
  return (
    <>
      {linhas.map((linha, i) => {
        const subBullet = /^-\s+/.exec(linha)
        const conteudo = subBullet ? linha.slice(subBullet[0].length) : linha
        return (
          <Fragment key={i}>
            {i > 0 && <br />}
            <span className={className}>
              {subBullet && <span className="pl-4">• </span>}
              {formatarLinha(conteudo)}
            </span>
          </Fragment>
        )
      })}
    </>
  )
}

function formatarLinha(linha: string) {
  const partes = linha.split(/(\*\*[^*]+\*\*)/g)
  return partes.map((parte, i) => {
    const negrito = /^\*\*([^*]+)\*\*$/.exec(parte)
    return negrito ? <strong key={i}>{negrito[1]}</strong> : parte
  })
}
