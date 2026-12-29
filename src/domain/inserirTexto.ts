export interface ResultadoInsercaoTexto {
  texto: string
  /** Posição, no `texto` resultante, logo a seguir ao que acabou de ser inserido — para repor o cursor aí depois de o `<textarea>` remontar (ver uso em `EcraGeracaoBoj.tsx`/`EcraGeracaoRo.tsx`). */
  posicaoCursor: number
}

/**
 * Insere `textoNovo` na posição do cursor (ou substitui a seleção) dentro de `textoAtual` — usado
 * no BOJ/RO para inserir um candidato onde o delegado estava a escrever, não sempre no fim (pedido
 * do utilizador: "devem ficar no local onde está o prompt e não sempre no fim"). Acrescenta uma
 * quebra de linha antes/depois quando necessário, para nunca colar o texto novo ao que já lá
 * estava. Sem posição nenhuma (`null` — ex.: o campo nunca foi tocado, sem `<textarea>` para ler),
 * cai para o comportamento anterior: acrescentar sempre no fim.
 */
export function inserirNoCursor(textoAtual: string, textoNovo: string, posicao: { inicio: number; fim: number } | null): ResultadoInsercaoTexto {
  if (!posicao) {
    const texto = textoAtual ? `${textoAtual}\n${textoNovo}` : textoNovo
    return { texto, posicaoCursor: texto.length }
  }

  const antes = textoAtual.slice(0, posicao.inicio)
  const depois = textoAtual.slice(posicao.fim)

  // Uma seleção (não só o cursor) é substituição em linha — o delegado escolheu exatamente aquele
  // trecho, não faz sentido isolar o texto novo em linhas próprias no meio da frase.
  if (posicao.inicio !== posicao.fim) {
    const texto = `${antes}${textoNovo}${depois}`
    return { texto, posicaoCursor: antes.length + textoNovo.length }
  }

  const quebraAntes = antes.length > 0 && !antes.endsWith('\n') ? '\n' : ''
  const quebraDepois = depois.length > 0 && !depois.startsWith('\n') ? '\n' : ''
  const texto = `${antes}${quebraAntes}${textoNovo}${quebraDepois}${depois}`
  return { texto, posicaoCursor: antes.length + quebraAntes.length + textoNovo.length }
}
