package store

import (
	"database/sql"
	"fmt"
	"strings"
)

// UpdateProductIFood sets Portal-do-Parceiro price and description.
// priceCents nil clears ifood_price_cents (SQL NULL). Empty description clears the text.
func (s *SQLiteStore) UpdateProductIFood(productID int64, priceCents *int64, description string) error {
	var price sql.NullInt64
	if priceCents != nil {
		price = sql.NullInt64{Int64: *priceCents, Valid: true}
	}
	res, err := s.db.Exec(
		`UPDATE products SET ifood_price_cents = ?, ifood_description = ? WHERE id = ?`,
		price, strings.TrimSpace(description), productID,
	)
	if err != nil {
		return fmt.Errorf("update product ifood: %w", err)
	}
	n, _ := res.RowsAffected()
	if n == 0 {
		return ErrNotFound
	}
	return nil
}
