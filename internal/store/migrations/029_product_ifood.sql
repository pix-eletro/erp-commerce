-- up
ALTER TABLE products ADD COLUMN ifood_price_cents INTEGER;
ALTER TABLE products ADD COLUMN ifood_description TEXT;

-- down
-- SQLite: columns left in place on rollback of app logic
