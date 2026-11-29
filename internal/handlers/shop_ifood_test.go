package handlers

import (
	"testing"

	"github.com/puppe1990/leilao-erp/internal/models"
)

func TestShopIFoodListing_cadernoPrices(t *testing.T) {
	t.Parallel()
	cases := []struct {
		name      string
		pixCents  int64
		wantCents int64
		wantTitle string
	}{
		{"C-43 Carregador Wallo USB-A e Tipo C", 3150, 4590, "Carregador Wallo USB-A e Tipo C"},
		{"CA31-2 Carregador 30W com cabo iPhone", 3150, 4590, "Carregador 30W com cabo Lightning (iPhone)"},
		{"CB-23 Carregador 30W H'Maston com cabo Tipo C", 3150, 4590, "Carregador 30W USB-C com cabo Tipo C"},
		{"CB-16 Fonte 30W H'Maston Tipo C", 2520, 3690, "Fonte rápida 30W USB-C"},
		{"CA-25 Fonte rápida 2x USB-A", 2250, 3290, "Fonte rápida dupla USB-A"},
		{"CB-17 Cabo turbo Tipo C para iPhone 66W", 1620, 2390, "Cabo 66W USB-C para Lightning (iPhone)"},
		{"CB-17 Cabo turbo USB para Tipo C 66W", 1620, 2390, "Cabo 66W USB-A para USB-C"},
		{"CB-18 Cabo turbo Tipo C para Tipo C 66W", 1350, 1990, "Cabo 66W USB-C para USB-C"},
		{"KD-27 Cabo Kaidi Tipo C para Tipo C", 1350, 1990, "Cabo Kaidi USB-C para USB-C"},
		{"CB-17 Cabo turbo USB para iPhone 66W", 1080, 1590, "Cabo 66W USB-A para Lightning (iPhone)"},
		{"CB-17 Cabo turbo USB para Micro USB 66W", 900, 1290, "Cabo 66W USB-A para Micro USB"},
	}
	for _, tc := range cases {
		title, desc, cents, ok := shopIFoodListing(tc.name, tc.pixCents)
		if !ok {
			t.Errorf("shopIFoodListing(%q) não elegível", tc.name)
			continue
		}
		if cents != tc.wantCents {
			t.Errorf("shopIFoodListing(%q) cents=%d want %d", tc.name, cents, tc.wantCents)
		}
		if title != tc.wantTitle {
			t.Errorf("shopIFoodListing(%q) title=%q want %q", tc.name, title, tc.wantTitle)
		}
		if desc == "" {
			t.Errorf("shopIFoodListing(%q) descrição vazia", tc.name)
		}
	}
}

func TestShopIFoodListing_phoneNotEligible(t *testing.T) {
	t.Parallel()
	if _, _, _, ok := shopIFoodListing("Samsung Galaxy S9+ preto", 31410); ok {
		t.Error("celular não deveria entrar na aba iFood")
	}
	if _, _, _, ok := shopIFoodListing("Monitor Dell P2016t 19,5\"", 27900); ok {
		t.Error("monitor não deveria entrar na aba iFood")
	}
}

func TestShopIFoodListing_noPriceNotEligible(t *testing.T) {
	t.Parallel()
	if _, _, _, ok := shopIFoodListing("CB-16 Fonte 30W H'Maston Tipo C", 0); ok {
		t.Error("sem preço não deveria entrar na aba iFood")
	}
}

func TestShopIFoodListing_unmappedAccessoryUsesFormula(t *testing.T) {
	t.Parallel()
	// 900*145/100 = 1305 → arredonda pra cima terminando em ,90 → 1390
	_, desc, cents, ok := shopIFoodListing("Carregador veicular USB-C", 900)
	if !ok {
		t.Fatal("acessório sem regra deveria ser elegível com preço de fallback")
	}
	if cents != 1390 {
		t.Errorf("fallback cents=%d want 1390", cents)
	}
	if desc == "" {
		t.Error("fallback deveria ter descrição")
	}
}

func TestShopIFoodListing_requiresStock(t *testing.T) {
	t.Parallel()
	hint := int64(2800)
	p := models.Product{Name: "CB-16 Fonte 30W H'Maston Tipo C", SalePriceHintCents: &hint, QtyInStock: 0}
	if shopIFoodEligible(p) {
		t.Error("estoque zero não deveria entrar na aba iFood")
	}
	p.QtyInStock = 3
	if !shopIFoodEligible(p) {
		t.Error("com estoque e preço deveria ser elegível")
	}
	p.SalePriceHintCents = nil
	if shopIFoodEligible(p) {
		t.Error("sem preço não deveria ser elegível")
	}
}
