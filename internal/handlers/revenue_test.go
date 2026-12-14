package handlers

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/puppe1990/cais/pkg/cais"

	"github.com/puppe1990/leilao-erp/internal/store"
)

func newRevenueHandler(t *testing.T) (*RevenueHandler, *store.SQLiteStore) {
	t.Helper()
	s, err := store.NewSQLiteStore(":memory:", "test")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = s.Close() })
	h := NewRevenueHandler(setupTestRenderer(t), s, testSite(), cais.Config{}, setupTestInertia(t))
	return h, s
}

func TestRevenueHandler_IndexEmpty(t *testing.T) {
	h, _ := newRevenueHandler(t)

	req := inertiaRequest(http.MethodGet, "/faturamento", nil)
	rr := httptest.NewRecorder()
	h.Index(rr, req)

	if rr.Code != http.StatusOK {
		t.Fatalf("status = %d body=%s", rr.Code, rr.Body.String())
	}
	assertInertiaComponent(t, rr, "Revenue/Index")
	months := assertInertiaProp(t, rr, "months")
	if rows, ok := months.([]any); !ok || len(rows) != 0 {
		t.Fatalf("months = %v, want empty", months)
	}
	totals, ok := assertInertiaProp(t, rr, "totals").(map[string]any)
	if !ok {
		t.Fatal("totals not an object")
	}
	if totals["gross"] != "R$ 0,00" {
		t.Errorf("totals.gross = %v, want R$ 0,00", totals["gross"])
	}
}

func TestRevenueHandler_IndexMonthlyRowsAndTotals(t *testing.T) {
	h, s := newRevenueHandler(t)
	_, itemIDs := seedLotWithItems(t, s, 2)

	if _, err := s.CreateSale(store.CreateSaleInput{
		ItemID: itemIDs[0], SoldAt: "2026-07-05T10:00:00Z", Channel: "direct",
		GrossCents: 5000, FeeCents: 500, PaymentStatus: "pending", DueOn: "2026-08-01",
	}); err != nil {
		t.Fatal(err)
	}
	if _, err := s.CreateSale(store.CreateSaleInput{
		ItemID: itemIDs[1], SoldAt: "2026-08-10T10:00:00Z", Channel: "mercadolivre",
		GrossCents: 3490, FeeCents: 628, PaymentStatus: "pending", DueOn: "2026-09-01",
	}); err != nil {
		t.Fatal(err)
	}

	req := inertiaRequest(http.MethodGet, "/faturamento", nil)
	rr := httptest.NewRecorder()
	h.Index(rr, req)

	if rr.Code != http.StatusOK {
		t.Fatalf("status = %d body=%s", rr.Code, rr.Body.String())
	}
	months, ok := assertInertiaProp(t, rr, "months").([]any)
	if !ok || len(months) != 2 {
		t.Fatalf("months = %v, want 2 rows", months)
	}
	latest, ok := months[0].(map[string]any)
	if !ok {
		t.Fatal("month row not an object")
	}
	if latest["label"] != "ago/2026" || latest["gross"] != "R$ 34,90" {
		t.Errorf("latest row = %v", latest)
	}
	totals, ok := assertInertiaProp(t, rr, "totals").(map[string]any)
	if !ok {
		t.Fatal("totals not an object")
	}
	if totals["gross"] != "R$ 84,90" || totals["net"] != "R$ 73,62" {
		t.Errorf("totals = %v", totals)
	}
}
