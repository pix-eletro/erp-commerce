package store

import "testing"

func TestMonthlyRevenue_GroupsOrdersAndExcludesCancelled(t *testing.T) {
	st := newTestStore(t)
	_, itemIDs := seedRevenueLot(t, st, 4)

	createPendingSale(t, st, CreateSaleInput{
		ItemID: itemIDs[0], SoldAt: "2026-07-05T10:00:00Z", Channel: "direct",
		GrossCents: 5000, FeeCents: 500, ShippingCents: 100, PaymentStatus: "pending", DueOn: "2026-08-01",
	})
	createPendingSale(t, st, CreateSaleInput{
		ItemID: itemIDs[1], SoldAt: "2026-07-20T10:00:00Z", Channel: "mercadolivre",
		GrossCents: 3000, FeeCents: 0, PaymentStatus: "pending", DueOn: "2026-08-01",
	})
	createPendingSale(t, st, CreateSaleInput{
		ItemID: itemIDs[2], SoldAt: "2026-08-10T10:00:00Z", Channel: "mercadolivre",
		GrossCents: 4000, FeeCents: 400, PaymentStatus: "pending", DueOn: "2026-09-01",
	})
	cancelledID := createPendingSale(t, st, CreateSaleInput{
		ItemID: itemIDs[3], SoldAt: "2026-08-15T10:00:00Z", Channel: "direct",
		GrossCents: 9000, FeeCents: 0, PaymentStatus: "pending", DueOn: "2026-09-01",
	})
	if err := st.CancelPendingSale(cancelledID); err != nil {
		t.Fatal(err)
	}

	months, err := st.MonthlyRevenue()
	if err != nil {
		t.Fatal(err)
	}
	if len(months) != 2 {
		t.Fatalf("months=%d want 2: %+v", len(months), months)
	}
	if months[0].Month != "2026-08" || months[1].Month != "2026-07" {
		t.Fatalf("order = %s, %s; want 2026-08, 2026-07", months[0].Month, months[1].Month)
	}
	aug, jul := months[0], months[1]
	if aug.Sales != 1 || aug.GrossCents != 4000 || aug.NetCents != 3600 {
		t.Fatalf("aug = %+v", aug)
	}
	if jul.Sales != 2 || jul.GrossCents != 8000 || jul.FeeCents != 500 ||
		jul.ShippingCents != 100 || jul.NetCents != 7400 {
		t.Fatalf("jul = %+v", jul)
	}
	if jul.CostCents != 2000 || jul.ProfitCents != 5400 {
		t.Fatalf("jul cost/profit = %+v", jul)
	}
}

func seedRevenueLot(t *testing.T, st *SQLiteStore, qty int) (accountID int64, itemIDs []int64) {
	t.Helper()
	accountID, err := st.InsertCashAccount("PIX principal", "pix", 0)
	if err != nil {
		t.Fatal(err)
	}
	lotID, err := st.CreateLotPurchase(CreateLotInput{
		Name:        "Lote faturamento",
		PurchasedAt: "2026-07-01",
		ItemTitle:   "Cabo",
		ItemQty:     qty,
		Costs: []CostInput{
			{Label: "Arremate", AmountCents: int64(qty) * 1000, AlreadyPaid: true},
		},
		CashAccountID: accountID,
		PaidAt:        "2026-07-01T12:00:00Z",
	})
	if err != nil {
		t.Fatal(err)
	}
	items, err := st.ListItemsByLot(lotID)
	if err != nil {
		t.Fatal(err)
	}
	itemIDs = make([]int64, len(items))
	for i, it := range items {
		itemIDs[i] = it.ID
	}
	return accountID, itemIDs
}

func createPendingSale(t *testing.T, st *SQLiteStore, in CreateSaleInput) int64 {
	t.Helper()
	saleID, err := st.CreateSale(in)
	if err != nil {
		t.Fatal(err)
	}
	return saleID
}
