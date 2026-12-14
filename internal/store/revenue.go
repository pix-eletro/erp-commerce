package store

import "fmt"

// MonthRevenue is one calendar month (YYYY-MM) of non-cancelled sales.
type MonthRevenue struct {
	Month         string
	Sales         int64
	GrossCents    int64
	FeeCents      int64
	ShippingCents int64
	NetCents      int64
	CostCents     int64
	ProfitCents   int64 // net − unit cost at sale
}

// MonthlyRevenue aggregates non-cancelled sales by month (sold_at prefix), newest first.
func (s *SQLiteStore) MonthlyRevenue() ([]MonthRevenue, error) {
	rows, err := s.db.Query(
		`SELECT substr(sold_at, 1, 7) AS month,
		        COUNT(*),
		        COALESCE(SUM(gross_cents), 0),
		        COALESCE(SUM(fee_cents), 0),
		        COALESCE(SUM(shipping_cents), 0),
		        COALESCE(SUM(net_cents), 0),
		        COALESCE(SUM(unit_cost_cents_at_sale), 0),
		        COALESCE(SUM(net_cents - unit_cost_cents_at_sale), 0)
		   FROM sales
		  WHERE payment_status != 'cancelled'
		  GROUP BY month
		  ORDER BY month DESC`,
	)
	if err != nil {
		return nil, fmt.Errorf("monthly revenue: %w", err)
	}
	defer func() { _ = rows.Close() }()

	out := make([]MonthRevenue, 0)
	for rows.Next() {
		var m MonthRevenue
		if err := rows.Scan(&m.Month, &m.Sales, &m.GrossCents, &m.FeeCents,
			&m.ShippingCents, &m.NetCents, &m.CostCents, &m.ProfitCents); err != nil {
			return nil, fmt.Errorf("scan monthly revenue: %w", err)
		}
		out = append(out, m)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("monthly revenue rows: %w", err)
	}
	return out, nil
}
