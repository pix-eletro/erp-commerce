package handlers

import (
	"fmt"
	"strings"

	"github.com/puppe1990/leilao-erp/internal/models"
)

// Preços do iFood por padrão de nome (PIX + ~45%, tabela do caderno ifood-pix-eletro).
type shopIFoodRule struct {
	match []string // qualquer substring (minúsculas) casa
	title string
	desc  string
	cents int64
}

var shopIFoodRules = []shopIFoodRule{
	{
		match: []string{"carregador wallo"},
		title: "Carregador Wallo USB-A e Tipo C",
		desc:  "Carregador de parede com saída dupla (USB-A + USB-C) para carga rápida. Bivolt, plugue padrão brasileiro. Produto novo, na caixa.",
		cents: 4590,
	},
	{
		match: []string{"carregador 30w com cabo iphone"},
		title: "Carregador 30W com cabo Lightning (iPhone)",
		desc:  "Carregador rápido 30W com cabo Lightning integrado, feito para iPhone. Bivolt. Produto novo, na caixa.",
		cents: 4590,
	},
	{
		match: []string{"carregador 30w h'maston", "carregador 30w hmaston"},
		title: "Carregador 30W USB-C com cabo Tipo C",
		desc:  "Carregador rápido 30W USB-C Power Delivery com cabo Tipo C incluso. Serve em Android, tablets e acessórios com entrada USB-C. Bivolt. Produto novo, na caixa.",
		cents: 4590,
	},
	{
		match: []string{"fonte 30w"},
		title: "Fonte rápida 30W USB-C",
		desc:  "Fonte de carga rápida 30W com saída USB-C Power Delivery. Compatível com Android, iPhone (com cabo próprio) e outros aparelhos USB-C. Bivolt. Produto novo, na caixa.",
		cents: 3690,
	},
	{
		match: []string{"fonte rápida 2x usb-a", "fonte rapida 2x usb-a", "fonte rápida 2x usb"},
		title: "Fonte rápida dupla USB-A",
		desc:  "Fonte de parede com duas saídas USB-A para carga rápida — carrega dois aparelhos ao mesmo tempo. Bivolt. Produto novo, na caixa.",
		cents: 3290,
	},
	{
		match: []string{"cabo turbo tipo c para iphone"},
		title: "Cabo 66W USB-C para Lightning (iPhone)",
		desc:  "Cabo de carga rápida 66W, ponta USB-C para Lightning. Compatível com iPhone e iPad. Carga e transferência de dados. Produto novo, na embalagem.",
		cents: 2390,
	},
	{
		match: []string{"cabo turbo usb para tipo c"},
		title: "Cabo 66W USB-A para USB-C",
		desc:  "Cabo turbo de carga rápida 66W, ponta USB-A para USB-C. Serve na maioria dos Android, fones e power banks com entrada USB-C. Carga e dados. Produto novo, na embalagem.",
		cents: 2390,
	},
	{
		match: []string{"cabo turbo tipo c para tipo c"},
		title: "Cabo 66W USB-C para USB-C",
		desc:  "Cabo turbo 66W USB-C para USB-C, carga rápida em celulares, tablets e notebooks compatíveis. Carga e dados. Produto novo, na embalagem.",
		cents: 1990,
	},
	{
		match: []string{"cabo kaidi"},
		title: "Cabo Kaidi USB-C para USB-C",
		desc:  "Cabo Kaidi USB-C para USB-C com carga rápida. Compatível com Android e aparelhos com entrada USB-C. Produto novo, na embalagem.",
		cents: 1990,
	},
	{
		match: []string{"cabo turbo usb para iphone"},
		title: "Cabo 66W USB-A para Lightning (iPhone)",
		desc:  "Cabo turbo 66W, ponta USB-A para Lightning. Carga rápida e transferência de dados para iPhone e iPad. Produto novo, na embalagem.",
		cents: 1590,
	},
	{
		match: []string{"cabo turbo usb para micro usb"},
		title: "Cabo 66W USB-A para Micro USB",
		desc:  "Cabo turbo 66W, ponta USB-A para Micro USB. Serve em Android mais antigos, caixas de som e acessórios. Produto novo, na embalagem.",
		cents: 1290,
	},
}

// roundUpTo90 devolve o menor valor >= c terminando em ,90 (preço de vitrine).
func roundUpTo90(c int64) int64 {
	if c <= 0 {
		return 0
	}
	rem := c % 100
	switch {
	case rem == 90:
		return c
	case rem < 90:
		return c - rem + 90
	default:
		return c - rem + 190
	}
}

// shopIFoodListing traduz um produto para o anúncio do iFood: título, descrição
// e preço (PIX + ~45%). ok=false quando o item não entra na aba (celular,
// monitor, sem preço).
func shopIFoodListing(name string, pixCents int64) (title string, desc string, cents int64, ok bool) {
	if pixCents <= 0 || shopCategory(models.Product{Name: name}) != "acessorio" {
		return "", "", 0, false
	}
	n := strings.ToLower(name)
	for _, r := range shopIFoodRules {
		for _, m := range r.match {
			if strings.Contains(n, m) {
				return r.title, r.desc, r.cents, true
			}
		}
	}
	// Acessório sem regra: preço PIX + 45% arredondado pra cima em ,90.
	cents = roundUpTo90(pixCents * 145 / 100)
	return name, fmt.Sprintf("%s. Produto novo, pronto para entrega.", strings.TrimSpace(name)), cents, true
}

// shopIFoodEligible diz se o produto aparece na aba iFood (acessório com preço e estoque).
func shopIFoodEligible(p models.Product) bool {
	if p.QtyInStock < 1 {
		return false
	}
	pixCents := int64(0)
	if p.SalePriceHintCents != nil && *p.SalePriceHintCents > 0 {
		pixCents = *p.SalePriceHintCents * 90 / 100
	}
	_, _, _, ok := shopIFoodListing(p.Name, pixCents)
	return ok
}
