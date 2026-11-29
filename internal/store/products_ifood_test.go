package store_test

import (
	"testing"

	"github.com/puppe1990/leilao-erp/internal/store"
)

func TestUpdateProductIFood_RoundTripAndClear(t *testing.T) {
	st := testStore(t)
	id, err := st.EnsureProductByName("CB-16 Fonte 30W", "accessory", nil)
	if err != nil {
		t.Fatal(err)
	}
	cents := int64(3690)
	if err := st.UpdateProductIFood(id, &cents, "Fonte USB-C 30W."); err != nil {
		t.Fatal(err)
	}
	p, err := st.FindProduct(id)
	if err != nil {
		t.Fatal(err)
	}
	if p.IFoodPriceCents == nil || *p.IFoodPriceCents != 3690 {
		t.Fatalf("price=%v", p.IFoodPriceCents)
	}
	if p.IFoodDescription != "Fonte USB-C 30W." {
		t.Fatalf("desc=%q", p.IFoodDescription)
	}
	list, err := st.ListProducts()
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, row := range list {
		if row.ID == id {
			found = true
			if row.IFoodPriceCents == nil || *row.IFoodPriceCents != 3690 {
				t.Fatalf("list price=%v", row.IFoodPriceCents)
			}
			if row.IFoodDescription != "Fonte USB-C 30W." {
				t.Fatalf("list desc=%q", row.IFoodDescription)
			}
		}
	}
	if !found {
		t.Fatal("missing from list")
	}
	if err := st.UpdateProductIFood(id, nil, ""); err != nil {
		t.Fatal(err)
	}
	p, err = st.FindProduct(id)
	if err != nil {
		t.Fatal(err)
	}
	if p.IFoodPriceCents != nil {
		t.Fatalf("cleared price=%v", p.IFoodPriceCents)
	}
	if p.IFoodDescription != "" {
		t.Fatalf("cleared desc=%q", p.IFoodDescription)
	}
}

func TestUpdateProductIFood_UnknownProduct(t *testing.T) {
	st := testStore(t)
	cents := int64(100)
	if err := st.UpdateProductIFood(99999, &cents, "x"); err != store.ErrNotFound {
		t.Fatalf("err=%v want ErrNotFound", err)
	}
}
