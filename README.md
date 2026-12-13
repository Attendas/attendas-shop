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

## Accounts

Auth runs on **Supabase Auth**. The browser only holds the public publishable key in `js/auth-config.js`; the database password and service-role key are never in the site.

- Email confirmation is enabled.
- Signed-in checkouts are saved to the account’s local order history.
- Auth pages use the same design tokens and responsive layout as the store.

## Deploy

The repo is connected to Vercel. Pushing to `main` deploys to **https://www.attendas.org/**. GitHub Pages remains available as a mirror.

## Stack

Plain HTML, CSS and JavaScript with no build step. Supabase JS is vendored in `js/vendor/supabase.js`. Cart state is stored in `localStorage` under `attendas_cart_v1`.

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

- Checkout is a front-end demo. It validates and shows an order confirmation, but takes no payment. Connect a gateway such as Safepay or Stripe before selling.
- Products, prices, reviews and the `hello@attendas.com` address are placeholders.
- Order history is stored in this browser, keyed by Supabase user id. A live store would persist orders server-side.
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
├── css/styles.css
├── js/products.js
├── js/app.js
├── js/auth-config.js
├── js/auth.js
├── js/vendor/supabase.js
└── assets/
    ├── favicon.svg
    └── img/*.svg
```