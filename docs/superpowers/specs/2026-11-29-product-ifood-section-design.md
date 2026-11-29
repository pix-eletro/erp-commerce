# Design: setor iFood no produto

**Data:** 2026-11-29  
**App:** Pix Eletro (`leilao-erp`, host `eletronicos.gestaobem.com`)  
**Status:** aprovado em brainstorming (abordagem A)

O operador grava **preço e descrição do iFood no próprio produto**, no admin, iguais ao bloco de anúncio ML/OLX. A loja pública não mostra iFood.

---

## 1. Objetivo

Na ficha e na edição do produto, um card **iFood** com:

- preço (R$, inteiro em centavos no SQLite)
- descrição (texto livre)

Título do anúncio = `products.name`. Não há campo de título extra.

Copiar na ficha monta um bloco para colar no Portal do Parceiro:

```
{nome}

{descrição}

{preço formatado}
```

Linhas vazias no meio somem (descrição em branco não deixa um buraco extra). Preço ausente omite a última linha.

---

## 2. Fora de escopo

- Aba iFood no `AppShell` e rota `GET /ifood`
- Listagem derivada do catálogo (regras PIX+~45% por nome)
- Flag “já publicado no Portal”
- Coluna iFood na tabela `/products`
- Título iFood separado do nome
- JSON iFood na loja pública (`shopProductRow`)
- Publicar no iFood pela API (só texto para colar)

O WIP de aba `/ifood` + `IFoodHandler` + `shopIFood.js` + regras em `shop_ifood.go` **sai**. O catálogo público continua sem aba iFood (já removida na loja).

---

## 3. Dados

Migração `029_product_ifood.sql`:

```sql
ALTER TABLE products ADD COLUMN ifood_price_cents INTEGER;
ALTER TABLE products ADD COLUMN ifood_description TEXT;
```

`ifood_price_cents` NULL = sem preço iFood. Zero é preço R$ 0,00 (válido). Negativo é erro.

Modelo `models.Product`:

- `IFoodPriceCents *int64`
- `IFoodDescription string`

`UpdateProductIFood(id, price *int64, description string)` grava os dois. `price == nil` zera o preço (NULL). Descrição sempre sobrescreve (string vazia limpa).

Leituras que já trazem `description` / `listing_text` (`ListProducts`, `FindProduct`, e o scan de show/edit) passam a trazer as duas colunas. `ListProductsWithPhotos` (loja) **não** precisa delas: a loja não emite iFood.

---

## 4. HTTP e props

`POST /products/{id}` (auth) com `save_ifood=1`:

| campo               | regra                                                                 |
| ------------------- | --------------------------------------------------------------------- |
| `ifood_price`       | vazio → NULL; senão `ParseBRLToCents`; `< 0` → “Preço iFood inválido” |
| `ifood_description` | texto como veio                                                       |

O form de Editar sempre manda `save_ifood=1` no mesmo Salvar do cadastro/OLX.

Props no Show e no Edit (não na listagem):

- `ifoodPrice` — `FormatBRL` ou `""`
- `ifoodPriceRaw` — input `formatCentsInput` ou `""`
- `ifoodDescription` — string

`shopProductRow` **não** inclui chave `ifood*`.

`GET /ifood` e `GET /ifood/` respondem 404 (o catch-all `GET /` senão serviria o catálogo).

---

## 5. UI

**Editar** (`Products/Edit.svelte`): card “iFood” depois do cadastro / ao lado do OLX, no mesmo `POST`. Campos:

- Preço iFood (R$), `ahq-input font-mono`, placeholder `0,00`
- Descrição iFood, textarea

**Ficha** (`Products/Show.svelte`): card “iFood” no grid das descrições (técnica / ML-OLX). Preço em mono. Botão Copiar quando houver preço ou descrição. Vazio: “Sem preço nem descrição iFood.”

Sem item de menu novo. Cache-bust `app.html ?v=` e `sw.js CACHE_VERSION` depois do Svelte.

---

## 6. Erros

- Preço iFood que não parseia ou é negativo: volta ao Edit com `errors.form` = `Preço iFood inválido` (mesmo padrão do preço de venda).
- Falha de store: mensagem da store no `errors.form`.

---

## 7. Testes

Um comando: `go test ./... -count=1` e vitest dos arquivos tocados.

| teste                                | prova                                                |
| ------------------------------------ | ---------------------------------------------------- |
| store `UpdateProductIFood`           | round-trip preço + descrição; NULL limpa o preço     |
| store `FindProduct` / `ListProducts` | colunas novas no scan                                |
| handler POST `save_ifood=1`          | persiste; preço inválido 200 Edit com erro           |
| `shopProductRow`                     | nenhuma chave `ifood*`                               |
| Shop Index                           | continua sem `id: 'ifood'`                           |
| Products Edit                        | card iFood, `save_ifood`, binds de preço e descrição |
| Products Show                        | card iFood e Copiar                                  |
| AppShell                             | sem `href: '/ifood'`                                 |

Sem `gofakeit` neste repo (padrão atual: fixtures nomeadas).

---

## 8. Arquivos

- `internal/store/migrations/029_product_ifood.sql`
- `internal/models/product.go`
- `internal/store/products.go` (+ teste)
- `internal/handlers/products.go` (+ teste)
- `web/src/pages/Products/Edit.svelte`
- `web/src/pages/Products/Show.svelte` (+ testes source)
- `web/templates/app.html`, `web/static/js/sw.js`

Remover: `IFoodHandler`, `GET /ifood`, `web/src/pages/IFood/`, tab no `AppShell`, `web/src/lib/shopIFood.js`, regras de listagem em `shop_ifood.go` que inventam título/preço pelo nome.
