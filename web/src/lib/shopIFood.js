/**
 * Anúncio pronto para colar no Portal do Parceiro do iFood.
 * Campos vêm do backend (shop_ifood.go): título, descrição e preço por item.
 */
export function buildIFoodListingText(product) {
  if (!product?.ifoodEligible) return ''
  const title = product.ifoodTitle || product.name || ''
  const desc = product.ifoodDescription || ''
  const price = product.ifoodPrice || ''
  const qty = product.qtyInStock || 0
  return [
    `Título: ${title}`,
    `Descrição: ${desc}`,
    `Preço: ${price}`,
    `Estoque: ${qty} un.`,
  ].join('\n')
}
