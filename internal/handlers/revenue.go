package handlers

import (
	"fmt"
	"math"
	"net/http"
	"strconv"

	"github.com/puppe1990/cais/pkg/cais"
	"github.com/puppe1990/cais/pkg/cais/meta"
	inertia "github.com/romsar/gonertia/v3"

	"github.com/puppe1990/leilao-erp/internal/domain"
	"github.com/puppe1990/leilao-erp/internal/store"
)

var monthNamesPt = [...]string{"jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"}

// monthLabel formats a YYYY-MM key as "dez/2026"; unknown input falls back to the raw key.
func monthLabel(month string) string {
	if len(month) != 7 || month[4] != '-' {
		return month
	}
	n, err := strconv.Atoi(month[5:])
	if err != nil || n < 1 || n > 12 {
		return month
	}
	return fmt.Sprintf("%s/%s", monthNamesPt[n-1], month[:4])
}

type RevenueHandler struct {
	renderer *cais.Renderer
	store    store.Store
	site     meta.Site
	cfg      cais.Config
	inertia  *inertia.Inertia
}

func NewRevenueHandler(renderer *cais.Renderer, s store.Store, site meta.Site, cfg cais.Config, i *inertia.Inertia) *RevenueHandler {
	return &RevenueHandler{renderer: renderer, store: s, site: site, cfg: cfg, inertia: i}
}

func (h *RevenueHandler) Index(w http.ResponseWriter, r *http.Request) {
	months, err := h.store.MonthlyRevenue()
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	rows := make([]map[string]any, 0, len(months))
	var totals store.MonthRevenue
	for _, m := range months {
		rows = append(rows, revenueRow(m))
		totals = addMonthRevenue(totals, m)
	}

	_ = h.inertia.Render(w, r, "Revenue/Index", withCompany(h.store, inertia.Props{
		"site":   meta.ForRequest(h.site, r),
		"months": rows,
		"totals": revenueTotalsProps(totals),
	}))
}

func revenueRow(m store.MonthRevenue) map[string]any {
	return map[string]any{
		"month":       m.Month,
		"label":       monthLabel(m.Month),
		"sales":       m.Sales,
		"gross":       domain.FormatBRL(m.GrossCents),
		"fee":         domain.FormatBRL(m.FeeCents),
		"net":         domain.FormatBRL(m.NetCents),
		"cost":        domain.FormatBRL(m.CostCents),
		"profit":      domain.FormatBRL(m.ProfitCents),
		"grossCents":  m.GrossCents,
		"feeCents":    m.FeeCents,
		"netCents":    m.NetCents,
		"costCents":   m.CostCents,
		"profitCents": m.ProfitCents,
		"marginPct":   sharePct(m.ProfitCents, m.GrossCents),
	}
}

func addMonthRevenue(sum, m store.MonthRevenue) store.MonthRevenue {
	return store.MonthRevenue{
		Sales:         sum.Sales + m.Sales,
		GrossCents:    sum.GrossCents + m.GrossCents,
		FeeCents:      sum.FeeCents + m.FeeCents,
		ShippingCents: sum.ShippingCents + m.ShippingCents,
		NetCents:      sum.NetCents + m.NetCents,
		CostCents:     sum.CostCents + m.CostCents,
		ProfitCents:   sum.ProfitCents + m.ProfitCents,
	}
}

func revenueTotalsProps(totals store.MonthRevenue) map[string]any {
	return map[string]any{
		"sales":       totals.Sales,
		"gross":       domain.FormatBRL(totals.GrossCents),
		"fee":         domain.FormatBRL(totals.FeeCents),
		"net":         domain.FormatBRL(totals.NetCents),
		"cost":        domain.FormatBRL(totals.CostCents),
		"profit":      domain.FormatBRL(totals.ProfitCents),
		"grossCents":  totals.GrossCents,
		"feeCents":    totals.FeeCents,
		"netCents":    totals.NetCents,
		"costCents":   totals.CostCents,
		"profitCents": totals.ProfitCents,
		"ticket":      domain.FormatBRL(ticketCents(totals)),
		"ticketCents": ticketCents(totals),
		"feePct":      sharePct(totals.FeeCents, totals.GrossCents),
		"costPct":     sharePct(totals.CostCents, totals.GrossCents),
		"marginPct":   sharePct(totals.ProfitCents, totals.GrossCents),
	}
}

func ticketCents(totals store.MonthRevenue) int64 {
	if totals.Sales <= 0 {
		return 0
	}
	return totals.GrossCents / totals.Sales
}

// sharePct is part/total in percent, rounded to one decimal.
func sharePct(part, total int64) float64 {
	if total <= 0 {
		return 0
	}
	return math.Round(float64(part)*1000/float64(total)) / 10
}
