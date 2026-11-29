package handlers

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
)

func TestProducts_Update_SavesIFood(t *testing.T) {
	h, st, _ := setupProductsHandler(t)
	id := seedProductID(t, st)

	form := url.Values{}
	form.Set("save_ifood", "1")
	form.Set("ifood_price", "36,90")
	form.Set("ifood_description", "Fonte USB-C 30W.")
	form.Set("return_to", fmt.Sprintf("/products/%d", id))
	req := inertiaRequest(http.MethodPost, fmt.Sprintf("/products/%d", id), strings.NewReader(form.Encode()))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	rr := httptest.NewRecorder()
	h.Update(rr, req, id)
	if rr.Code != http.StatusSeeOther {
		t.Fatalf("status=%d body=%s", rr.Code, rr.Body.String())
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

	showReq := inertiaRequest(http.MethodGet, fmt.Sprintf("/products/%d", id), nil)
	showRR := httptest.NewRecorder()
	h.Show(showRR, showReq, id)
	if showRR.Code != http.StatusOK {
		t.Fatalf("show status=%d body=%s", showRR.Code, showRR.Body.String())
	}
	assertInertiaComponent(t, showRR, "Products/Show")
	payload := parseInertiaJSON(t, showRR)
	props, _ := payload["props"].(map[string]any)
	product, _ := props["product"].(map[string]any)
	if product["ifoodPrice"] != "R$ 36,90" {
		t.Fatalf("ifoodPrice=%v", product["ifoodPrice"])
	}
	if product["ifoodPriceRaw"] != "36,90" {
		t.Fatalf("ifoodPriceRaw=%v", product["ifoodPriceRaw"])
	}
	if product["ifoodDescription"] != "Fonte USB-C 30W." {
		t.Fatalf("ifoodDescription=%v", product["ifoodDescription"])
	}
}

func TestProducts_Update_InvalidIFoodPrice(t *testing.T) {
	h, st, _ := setupProductsHandler(t)
	id := seedProductID(t, st)

	form := url.Values{}
	form.Set("save_ifood", "1")
	form.Set("ifood_price", "abc")
	form.Set("ifood_description", "x")
	req := inertiaRequest(http.MethodPost, fmt.Sprintf("/products/%d", id), strings.NewReader(form.Encode()))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	rr := httptest.NewRecorder()
	h.Update(rr, req, id)
	if rr.Code != http.StatusOK {
		t.Fatalf("status=%d want 200 Edit body=%s", rr.Code, rr.Body.String())
	}
	assertInertiaComponent(t, rr, "Products/Edit")
	assertInertiaErrors(t, rr, "form")
	payload := parseInertiaJSON(t, rr)
	props, _ := payload["props"].(map[string]any)
	errors, _ := props["errors"].(map[string]any)
	if errors["form"] != "Preço iFood inválido" {
		t.Fatalf("form error=%v", errors["form"])
	}
}

func TestProducts_Update_EmptyIFoodPriceClears(t *testing.T) {
	h, st, _ := setupProductsHandler(t)
	id := seedProductID(t, st)
	cents := int64(3690)
	if err := st.UpdateProductIFood(id, &cents, "keep then clear"); err != nil {
		t.Fatal(err)
	}

	form := url.Values{}
	form.Set("save_ifood", "1")
	form.Set("ifood_price", "")
	form.Set("ifood_description", "")
	req := inertiaRequest(http.MethodPost, fmt.Sprintf("/products/%d", id), strings.NewReader(form.Encode()))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	rr := httptest.NewRecorder()
	h.Update(rr, req, id)
	if rr.Code != http.StatusSeeOther {
		t.Fatalf("status=%d body=%s", rr.Code, rr.Body.String())
	}
	p, err := st.FindProduct(id)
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
