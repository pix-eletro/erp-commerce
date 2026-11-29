# Product iFood section Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin product Show/Edit gains an iFood card (price + description) saved on `products`; public shop has no iFood tab or JSON.

**Architecture:** Same pattern as `listing_text` / sale hint. Migration `029` adds nullable `ifood_price_cents` and `ifood_description`. `UpdateProductIFood` writes both. `POST /products/{id}` with `save_ifood=1` parses BRL. Copy on Show joins name, description, and formatted price. Derived `/ifood` listing and AppShell tab are removed.

**Tech Stack:** Go + SQLite + Cais Inertia + Svelte. Tests: `go test ./... -count=1`, vitest source-string. No gofakeit.

**Spec:** `docs/superpowers/specs/2026-11-29-product-ifood-section-design.md`

---

## File map

| File                                                                            | Role                                                      |
| ------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `internal/store/migrations/029_product_ifood.sql`                               | columns                                                   |
| `internal/models/product.go`                                                    | `IFoodPriceCents *int64`, `IFoodDescription string`       |
| `internal/store/store.go`                                                       | `UpdateProductIFood`                                      |
| `internal/store/products_ifood.go`                                              | write helper (keep `products.go` from growing more)       |
| `internal/store/products.go`                                                    | `ListProducts` + `productDetailSQL` / `scanProductDetail` |
| `internal/store/products_ifood_test.go`                                         | store round-trip                                          |
| `internal/handlers/products.go`                                                 | props + POST                                              |
| `internal/handlers/products_ifood_test.go`                                      | handler save / invalid price                              |
| `web/src/lib/shopIFood.js`                                                      | `buildIFoodCopyText` only                                 |
| `web/src/pages/Products/Edit.svelte`                                            | card                                                      |
| `web/src/pages/Products/Show.svelte`                                            | card + Copiar                                             |
| `web/src/pages/Shop/Index.svelte`                                               | no public iFood tab (already in WIP)                      |
| `web/src/components/AppShell.svelte`                                            | no `/ifood` tab                                           |
| delete `web/src/pages/IFood/`, `IFoodHandler`, listing rules in `shop_ifood.go` |

`ListProductsWithPhotos` does not select iFood columns.

---

### Task 1: Store — UpdateProductIFood + scan

**Files:**

- Create: `internal/store/migrations/029_product_ifood.sql`
- Create: `internal/store/products_ifood.go`
- Create: `internal/store/products_ifood_test.go`
- Modify: `internal/models/product.go`, `internal/store/store.go`, `internal/store/products.go`

- [ ] **Step 1: Write the failing store test**

```go
package store_test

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
```

- [ ] **Step 2: Run to verify it fails**

Run: `go test ./internal/store -count=1 -run TestUpdateProductIFood_RoundTripAndClear`

Expected: FAIL compile `undefined: UpdateProductIFood` (or missing columns on scan).

- [ ] **Step 3: Minimal implementation**

Migration:

```sql
-- up
ALTER TABLE products ADD COLUMN ifood_price_cents INTEGER;
ALTER TABLE products ADD COLUMN ifood_description TEXT;
```

`UpdateProductIFood(id int64, price *int64, description string) error` — `UPDATE … SET ifood_price_cents = ?, ifood_description = ?` with `sql.NullInt64` when price is nil. Trim description. 0 rows → `ErrNotFound`.

Scan `ifood_price_cents` as `sql.NullInt64` and `COALESCE(ifood_description,'')` in `ListProducts` and `productDetailSQL` / `scanProductDetail`. Do not add to `ListProductsWithPhotos`.

- [ ] **Step 4: Run tests**

`go test ./internal/store -count=1 -run 'TestUpdateProductIFood|TestProductOLX'`

Expected: PASS.

- [ ] **Step 5: Commit** `feat: persiste preço e descrição iFood no produto`

---

### Task 2: Handler POST + props

**Files:**

- Create: `internal/handlers/products_ifood_test.go`
- Modify: `internal/handlers/products.go` (`productListRow`, `Update`)

- [ ] **Step 1: Failing tests**

`TestProducts_Update_SavesIFood` — POST form `save_ifood=1`, `ifood_price=36,90`, `ifood_description=Fonte USB-C 30W.`, `return_to=/products/{id}`. After redirect, `FindProduct` has 3690 and the description. Show inertia JSON has `ifoodPrice` `R$ 36,90`, `ifoodPriceRaw`, `ifoodDescription`.

`TestProducts_Update_InvalidIFoodPrice` — `ifood_price=abc` → 200, component `Products/Edit`, `errors.form` = `Preço iFood inválido`.

`TestShopProductRow_OmitsIFoodFields` stays (already in `shop_ifood_test.go` or move to `shop_test.go`).

- [ ] **Step 2: Run — FAIL missing save / keys**

- [ ] **Step 3: Implement**

`productListRow`: if `IFoodPriceCents != nil`, set `ifoodPrice` FormatBRL, `ifoodPriceRaw` formatCentsInput; else `""`. Always set `ifoodDescription`.

`Update` when `save_ifood=1`: empty `ifood_price` → nil; else ParseBRLToCents; err or cents < 0 → `Preço iFood inválido`; then `UpdateProductIFood`.

- [ ] **Step 4: PASS** `go test ./internal/handlers ./internal/store -count=1 -run 'IFood|OLX'`

- [ ] **Step 5: Commit** `feat: POST /products salva o setor iFood`

---

### Task 3: Edit + Show UI + copy helper

**Files:**

- Modify: `web/src/lib/shopIFood.js`, `web/src/lib/shopIFood.test.js`
- Modify: `web/src/pages/Products/Edit.svelte`
- Create: `web/src/pages/Products/Edit.test.js` (or extend if exists)
- Modify: `web/src/pages/Products/Show.svelte`, `Show.test.js`

- [ ] **Step 1: Failing tests**

`buildIFoodCopyText({ name, ifoodDescription, ifoodPrice })` joins non-empty parts with `\n\n`. Empty object → `""`.

Edit.svelte: `save_ifood: '1'`, `ifood_price`, `ifood_description`, heading `iFood`, `#ifood_price`, `#ifood_description`.

Show.svelte: heading `iFood`, `buildIFoodCopyText`, `Sem preço nem descrição iFood.`

- [ ] **Step 2: Run vitest — FAIL**

- [ ] **Step 3: UI**

Edit card after Cadastro (same grid): preço mono placeholder `0,00`, textarea descrição. Locals from `product.ifoodPriceRaw` / `product.ifoodDescription`.

Show card in the description grid. Copiar when price or description present.

- [ ] **Step 4: `npx vitest run web/src/lib/shopIFood.test.js web/src/pages/Products/Show.test.js web/src/pages/Products/Edit.test.js`**

- [ ] **Step 5: Commit** `feat: card iFood no editar e na ficha do produto`

---

### Task 4: Tirar aba /ifood e listagem derivada

**Files:**

- Modify: `internal/app/routes.go`, `routes_test.go` (delete `TestIFoodRouteRequiresLogin`)
- Modify: `web/src/components/AppShell.svelte` + test (`not.toMatch` `/ifood`)
- Modify: `web/src/pages/Shop/Index.svelte` + test (keep “não mostra a lista iFood”)
- Delete: `web/src/pages/IFood/`, `IFoodHandler` + listing helpers in `shop_ifood.go`
- Keep caderno `shopIFoodListing` **only if still referenced**; spec says remove invented listing — delete `shop_ifood.go` listing engine and tests that assert caderno prices. Keep `TestShopProductRow_OmitsIFoodFields` in `shop_test.go`.
- Cache-bust `app.html` `main.js`/`main.css` `?v=` +1 from current (64→65) and `sw.js` CACHE_VERSION +1.

- [ ] Tests: AppShell sem href `/ifood`; Shop Index sem aba; `go test ./internal/app ./internal/handlers -count=1`

- [ ] Commit `fix: iFood sai da loja e da aba admin; fica no produto`

---

### Task 5: Verify

- [ ] `gofmt -w` + prettier on touched FE
- [ ] `go test ./... -count=1`
- [ ] vitest of touched files
- [ ] Browser: `/` sem aba iFood; `/products/{id}/edit` card; salvar; ficha Copiar
- [ ] Do not commit `web/static/build` or `data/*.db`
