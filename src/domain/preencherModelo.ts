/**
 * Substitui cada `{{chave}}` de `template` pelo valor correspondente em `valores`. Uma chave em
 * falta fica por substituir — o próprio `{{chave}}` continua visível no texto, sinal de que falta
 * preencher, em vez de desaparecer em silêncio (o texto gerado é sempre editável a seguir, por
 * isso corrigir à mão é sempre possível).
 */
export function preencherModelo(template: string, valores: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (correspondencia, chave: string) =>
    Object.hasOwn(valores, chave) ? valores[chave]! : correspondencia,
  )
}
