/**
 * Bloco para colar no Portal do Parceiro: nome, descrição e preço iFood.
 * Partes vazias saem; o que resta junta com linha em branco.
 */
export function buildIFoodCopyText(product) {
  if (!product) return ''
  const parts = [product.name, product.ifoodDescription, product.ifoodPrice]
    .map((s) => String(s || '').trim())
    .filter(Boolean)
  return parts.join('\n\n')
}
