# Attendas

**Live:** https://www.attendas.org/  
**Mirror:** https://attendas.github.io/attendas-shop/

A small-batch everyday goods storefront: totes, mugs, candles, notebooks, caps, bottles and desk things. Built as a fast, static storefront with no framework and no build step.

## Pages

- `index.html` — home, shelf, story, reviews
- `shop.html` — all products, filters, live search, sorting
- `product.html` — product detail, gallery views, options, quantity, add to bag
- `cart.html` — full bag, quantity controls, free-delivery meter
- `checkout.html` — address, delivery, payment (demo), validation, order success
- `about.html` — story, values, shipping and returns
- `contact.html` — form and FAQ
- `signin.html` / `signup.html` — Supabase email/password auth
- `forgot-password.html` / `reset-password.html` — reset flow
- `account.html` — profile, order history, sign out
- `admin.html` — admin dashboard: sales overview, products, orders

## Accounts

Auth runs on **Supabase Auth**. The browser only holds the public publishable key in `js/auth-config.js`; the database password and service-role key are never in the site.

- Email confirmation is enabled; auth emails are sent from `welcome@attendas.org` via Zoho SMTP.
- Signed-in checkouts are saved to the account’s local order history.
- Auth pages use the same design tokens and responsive layout as the store.

## Admin

Open **https://www.attendas.org/admin.html** and sign in with the admin account (`attendas@attendas.org`).

- **Overview** — revenue, order count, active products, low stock, 7-day sales chart, recent orders
- **Products** — add, edit, hide, delete, price, restock; upload images to Supabase Storage
- **Orders** — every store checkout, customer details, line items, status updates (new → packed → shipped → delivered / cancelled)
- Admin access is enforced by RLS through `app_metadata.role = 'admin'`; the admin page only renders for admin accounts.

### Backend

- `products` — storefront catalogue (public read of active rows; admin-only writes)
- `orders` / `order_items` — persisted checkouts; totals and stock are calculated inside the `place_order` RPC
- Storage bucket `product-images` — public read, admin-only uploads
- Schema and seed live in `supabase/schema.sql` and `supabase/seed_products.sql`

## Deploy

The repo is connected to Vercel. Pushing to `main` deploys to **https://www.attendas.org/**. GitHub Pages remains available as a mirror.

## Stack

Plain HTML, CSS and JavaScript with no build step. Supabase JS is vendored in `js/vendor/supabase.js`. Storefront products are loaded from Supabase by `js/catalog.js` with `js/products.js` as an offline fallback. Cart state is stored in `localStorage` under `attendas_cart_v1`.

## Design system

| Token | Value |
|---|---|
| Paper | `#FFFFFF` |
| Ink | `#492425` |
| Primary / actions | `#00A3E0` |
| Pink accent | `#F64974` |
| Sky highlight | `#58DCFF` |
| Orange accent | `#FF7B42` |

Display type: **Bricolage Grotesque**. Body type: **Schibsted Grotesk**. Product artwork is a set of custom SVG illustrations in `assets/img/`.

## Demo notes

- Checkout validates, persists the order in Supabase, decrements stock and shows a confirmation — but takes no payment. Connect a gateway such as Safepay or Stripe before selling.
- Products, prices, reviews and the `hello@attendas.com` address are placeholders.
- Customer-facing order history on `account.html` is stored in this browser; the admin dashboard reads all orders from Supabase.
- Cart and newsletter state stay in the browser.

## Structure

```
attendas/
├── index.html
├── shop.html
├── product.html
├── cart.html
├── checkout.html
├── about.html
├── contact.html
├── signin.html
├── signup.html
├── account.html
├── forgot-password.html
├── reset-password.html
├── admin.html
├── css/
│   ├── styles.css
│   └── admin.css
├── js/
│   ├── products.js
│   ├── catalog.js
│   ├── app.js
│   ├── auth-config.js
│   ├── auth.js
│   ├── admin.js
│   └── vendor/supabase.js
├── supabase/
│   ├── schema.sql
│   └── seed_products.sql
└── assets/
    ├── favicon.svg
    └── img/*.svg
```