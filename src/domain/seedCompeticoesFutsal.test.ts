import { describe, expect, it } from 'vitest'
import competicoesSeed from '../../seed/competicoes.json'
import camposSeed from '../../seed/campos.json'
import bojSeed from '../../seed/boletim-organizacao-jogo.json'

const ORIGEM = 'liga-placard-futsal'
const NOVA = 'cn-futsal-2-divisao'

function listasDeCompeticoes(no: unknown, achadas: string[][] = []): string[][] {
  if (Array.isArray(no)) {
    no.forEach((item) => listasDeCompeticoes(item, achadas))
  } else if (typeof no === 'object' && no !== null) {
    for (const [chave, valor] of Object.entries(no)) {
      if ((chave === 'competicoes' || chave === 'excluirCompeticoes') && Array.isArray(valor)) achadas.push(valor as string[])
      else listasDeCompeticoes(valor, achadas)
    }
  }
  return achadas
}

describe('CN Futsal 2ª Divisão no seed', () => {
  const competicoes = competicoesSeed.competicoes
  const origem = competicoes.find((c) => c.id === ORIGEM)
  const nova = competicoes.find((c) => c.id === NOVA)

  it('existe e tem o mesmo desporto, regras e campos que a Liga Placard (Futsal)', () => {
    expect(origem).toBeDefined()
    expect(nova).toBeDefined()
    expect(nova?.nome).toBe('CN Futsal 2ª Divisão')
    const { id: _idOrigem, nome: _nomeOrigem, ...restoOrigem } = origem!
    const { id: _idNova, nome: _nomeNova, ...restoNova } = nova!
    expect(restoNova).toEqual(restoOrigem)
  })

  it('aparece em todas as listas de campos e do BOJ onde a Liga Placard (Futsal) aparece', () => {
    const listas = [...listasDeCompeticoes(camposSeed), ...listasDeCompeticoes(bojSeed)]
    const comOrigem = listas.filter((l) => l.includes(ORIGEM))
    expect(comOrigem.length).toBeGreaterThan(0)
    for (const lista of comOrigem) expect(lista).toContain(NOVA)
  })

  it('os ids de competição são únicos', () => {
    const ids = competicoes.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
