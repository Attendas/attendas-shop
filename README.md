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

## Run locally

```bash
cd attendas
python -m http.server 8080
```

Open `http://127.0.0.1:8080`.

## Stack

Plain HTML, CSS and JavaScript. No dependencies. Cart state is stored in `localStorage` under `attendas_cart_v1`.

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
- Cart and newsletter state stay in the browser; no backend is included.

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
├── css/styles.css
├── js/products.js
├── js/app.js
└── assets/
    ├── favicon.svg
    └── img/*.svg
```