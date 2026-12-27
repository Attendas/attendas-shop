(function () {
  "use strict";

  var PRODUCTS = window.PRODUCTS || [];
  var STORE = window.STORE || {};
  var CART_KEY = "attendas_cart_v1";
  var FREE_AT = STORE.freeShippingAt || 6000;

  var icon = {
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.2 4.2"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="8" r="3.4"/><path d="M5 19.5c1.2-3.4 3.8-5.1 7-5.1s5.8 1.7 7 5.1"/></svg>',
    bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 9V6.5a3 3 0 0 1 6 0V9"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 12.5l5 5L20 6.5"/></svg>',
    truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 6h11v11H3z"/><path d="M14 10h4l3 3v4h-7"/><circle cx="7" cy="18" r="1.8"/><circle cx="17.5" cy="18" r="1.8"/></svg>',
    return: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 9h11a5 5 0 0 1 0 10H8"/><path d="M8 5L4 9l4 4"/></svg>',
    leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 19C5 10 11 5 20 5c0 9-5 15-14 15z"/><path d="M5 19c3-5 7-8 11-10"/></svg>'
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function money(n) { return "Rs. " + Number(n).toLocaleString("en-US"); }
  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function productBySlug(slug) {
    for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].slug === slug) return PRODUCTS[i];
    return null;
  }
  function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v || ""); }

  /* ---------------------------------------------------------------- cart */

  function readCart() {
    try {
      var raw = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      return Array.isArray(raw) ? raw.filter(function (i) { return i && productBySlug(i.slug); }) : [];
    } catch (e) { return []; }
  }

  function writeCart(items) {
    try { localStorage.setItem(CART_KEY, JSON.stringify(items)); } catch (e) {}
    syncCart();
  }

  function cartCount(items) {
    return (items || readCart()).reduce(function (n, i) { return n + Number(i.qty || 0); }, 0);
  }

  function cartLines(items) {
    return (items || readCart()).map(function (i) {
      var p = productBySlug(i.slug);
      return { key: i.slug + "|" + i.variant, slug: i.slug, variant: i.variant, qty: i.qty, product: p };
    }).filter(function (l) { return l.product; });
  }

  function subtotalOf(lines) {
    return lines.reduce(function (n, l) { return n + l.product.price * l.qty; }, 0);
  }

  function addToCart(slug, variant, qty, openDrawer) {
    var p = productBySlug(slug);
    if (!p) return;
    qty = Math.max(1, Number(qty) || 1);
    variant = variant || p.variants.options[0];
    var items = readCart();
    var found = false;
    for (var i = 0; i < items.length; i++) {
      if (items[i].slug === slug && items[i].variant === variant) {
        items[i].qty = Math.min(99, items[i].qty + qty);
        found = true;
        break;
      }
    }
    if (!found) items.push({ slug: slug, variant: variant, qty: qty });
    writeCart(items);
    if (openDrawer === false) toast(p.name + " added to your bag");
    else openPanel($("#cart-drawer"));
  }

  function stepCart(key, delta) {
    var items = readCart();
    for (var i = 0; i < items.length; i++) {
      if (items[i].slug + "|" + items[i].variant === key) {
        items[i].qty = Math.min(99, items[i].qty + delta);
        if (items[i].qty <= 0) items.splice(i, 1);
        break;
      }
    }
    writeCart(items);
  }

  function removeCart(key) {
    var items = readCart().filter(function (i) { return i.slug + "|" + i.variant !== key; });
    writeCart(items);
  }

  function syncCart() {
    var items = readCart();
    var n = cartCount(items);
    $$("[data-cart-count]").forEach(function (el) { el.textContent = n; });
    $$("[data-cart-count-word]").forEach(function (el) { el.textContent = " " + (n === 1 ? "item" : "items"); });
    renderCartDrawer();
    document.dispatchEvent(new CustomEvent("cart:change"));
  }

  function cartItemMarkup(l) {
    return '<li class="cart-item">' +
      '<a class="cart-thumb" href="product.html?slug=' + l.slug + '" style="--tile:' + l.product.tile + '" aria-label="View ' + esc(l.product.name) + '">' +
        '<img src="' + l.product.image + '" alt="" width="900" height="1100" loading="lazy">' +
      '</a>' +
      '<div class="cart-item-main">' +
        '<div class="cart-item-top">' +
          '<a class="cart-item-name" href="product.html?slug=' + l.slug + '">' + esc(l.product.name) + '</a>' +
          '<span class="cart-item-price">' + money(l.product.price * l.qty) + '</span>' +
        '</div>' +
        '<p class="cart-item-variant">' + esc(l.variant) + '</p>' +
        '<div class="cart-item-actions">' +
          '<div class="qty qty-small">' +
            '<button type="button" data-cart-step="-1" data-key="' + l.key + '" aria-label="Decrease quantity of ' + esc(l.product.name) + '">' + icon.minus + '</button>' +
            '<span aria-live="polite">' + l.qty + '</span>' +
            '<button type="button" data-cart-step="1" data-key="' + l.key + '" aria-label="Increase quantity of ' + esc(l.product.name) + '">' + icon.plus + '</button>' +
          '</div>' +
          '<button type="button" class="link-btn" data-cart-remove="' + l.key + '">Remove</button>' +
        '</div>' +
      '</div>' +
    '</li>';
  }

  function renderCartDrawer() {
    var body = $("[data-drawer-body]");
    var foot = $("[data-drawer-foot]");
    if (!body || !foot) return;
    var lines = cartLines();
    var sub = subtotalOf(lines);

    if (!lines.length) {
      body.innerHTML =
        '<div class="cart-empty">' +
          '<div class="cart-empty-art"><img src="assets/img/tote.svg" alt="" width="900" height="1100"></div>' +
          '<h3>Your bag is empty.</h3>' +
          '<p>Start with something you will actually use.</p>' +
          '<a class="btn btn-block" href="shop.html">Shop the shelf ' + icon.arrow + '</a>' +
        '</div>';
      foot.innerHTML = "";
      return;
    }

    body.innerHTML = '<ul class="cart-items">' + lines.map(cartItemMarkup).join("") + "</ul>";
    var remaining = Math.max(0, FREE_AT - sub);
    var pct = Math.min(100, Math.round((sub / FREE_AT) * 100));
    foot.innerHTML =
      '<div class="ship-meter">' +
        '<div class="ship-meter-labels"><span>' + (remaining ? money(remaining) + " away from free delivery" : "Free delivery unlocked") + '</span><span>' + money(FREE_AT) + '</span></div>' +
        '<div class="meter" role="presentation"><i style="width:' + pct + '%"></i></div>' +
      '</div>' +
      '<div class="cart-total-row"><span>Subtotal</span><strong>' + money(sub) + '</strong></div>' +
      '<p class="cart-note">Delivery calculated at checkout.</p>' +
      '<a class="btn btn-block" href="checkout.html">Checkout ' + icon.arrow + '</a>' +
      '<a class="link-btn center" href="cart.html">View full bag</a>';
  }

  /* --------------------------------------------------------------- toast */

  var toastTimer;
  function toast(msg) {
    var el = $("#toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.innerHTML = '<span class="toast-icon">' + icon.check + '</span><span>' + esc(msg) + '</span>';
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("is-visible"); }, 2800);
  }

  /* --------------------------------------------------------- header/footer */

  function announcementMarkup() {
    return '<div class="announcement">' +
      '<div class="container announcement-inner">' +
        '<p>Free delivery over Rs. 6,000</p>' +
        '<p>Ships from Lahore in 2 working days</p>' +
        '<p>30-day returns</p>' +
      '</div>' +
    '</div>';
  }

  function headerMarkup() {
    return announcementMarkup() +
      '<header class="site-header">' +
        '<div class="container header-inner">' +
          '<a class="wordmark" href="index.html">Attendas<span>.</span></a>' +
          '<nav class="main-nav" aria-label="Primary">' +
            '<a href="shop.html" data-nav="shop">Shop</a>' +
            '<a href="shop.html?filter=new" data-nav="new">New arrivals</a>' +
            '<a href="about.html" data-nav="about">About</a>' +
            '<a href="contact.html" data-nav="contact">Contact</a>' +
          '</nav>' +
          '<div class="header-actions">' +
            '<button class="icon-btn" type="button" data-search-open aria-label="Search products">' + icon.search + '</button>' +
            '<a class="account-link" href="signin.html?next=account.html" data-account-link>' +
              '<span class="account-link-icon">' + icon.user + '</span>' +
              '<span class="account-link-label" data-account-label>Sign in</span>' +
            '</a>' +
            '<a class="bag-link" href="cart.html">' +
              '<span class="bag-link-label">' + icon.bag + '<span>Bag</span></span>' +
              '<span class="bag-count" data-cart-count aria-live="polite">0</span>' +
            '</a>' +
            '<button class="icon-btn menu-btn" type="button" data-nav-open aria-label="Open menu" aria-expanded="false" aria-controls="mobile-nav">' + icon.menu + '</button>' +
          '</div>' +
        '</div>' +
      '</header>';
  }

  function footerMarkup() {
    return '<footer class="site-footer">' +
      '<div class="container">' +
        '<div class="footer-top">' +
          '<div class="footer-brand">' +
            '<a class="footer-wordmark" href="index.html">Attendas<span>.</span></a>' +
            '<p class="footer-lede">Everyday objects, made in small batches in Lahore.</p>' +
            '<form class="newsletter" data-newsletter novalidate>' +
              '<label for="footer-email">One email a month. New things, no noise.</label>' +
              '<div class="newsletter-row">' +
                '<input id="footer-email" name="email" type="email" placeholder="Email address" autocomplete="email" spellcheck="false" required>' +
                '<button class="btn btn-small" type="submit">Join</button>' +
              '</div>' +
              '<p class="form-note" data-form-note aria-live="polite"></p>' +
            '</form>' +
          '</div>' +
          '<nav class="footer-cols" aria-label="Footer">' +
            '<div>' +
              '<h3>Shop</h3>' +
              '<a href="shop.html">All objects</a>' +
              '<a href="shop.html?filter=new">New arrivals</a>' +
              '<a href="shop.html?category=Carry">Carry</a>' +
              '<a href="shop.html?category=Drink">Drink</a>' +
              '<a href="shop.html?category=Desk">Desk</a>' +
              '<a href="shop.html?category=Home">Home</a>' +
            '</div>' +
            '<div>' +
              '<h3>Help</h3>' +
              '<a href="about.html#care">Shipping &amp; returns</a>' +
              '<a href="contact.html">Contact</a>' +
              '<a href="contact.html#faq">FAQ</a>' +
              '<a href="signin.html?next=account.html" data-account-link><span data-account-label>Sign in</span></a>' +
              '<a href="mailto:' + (STORE.email || "hello@attendas.com") + '">' + (STORE.email || "hello@attendas.com") + '</a>' +
            '</div>' +
            '<div>' +
              '<h3>Studio</h3>' +
              '<a href="about.html">Our story</a>' +
              '<a href="about.html#making">How we make</a>' +
              '<p class="footer-address">Gulberg, Lahore<br>Pakistan</p>' +
            '</div>' +
          '</nav>' +
        '</div>' +
        '<div class="footer-bottom">' +
          '<span>&copy; 2026 Attendas</span>' +
          '<span>Prices in PKR. Delivery calculated at checkout.</span>' +
        '</div>' +
      '</div>' +
    '</footer>';
  }

  function injectChrome() {
    var header = $("#site-header");
    var footer = $("#site-footer");
    if (header) header.innerHTML = headerMarkup();
    if (footer) footer.innerHTML = footerMarkup();

    var holder = document.createElement("div");
    holder.innerHTML =
      '<div class="scrim" id="scrim" hidden></div>' +
      '<aside class="panel cart-drawer" id="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-drawer-title" aria-hidden="true" inert>' +
        '<div class="panel-head">' +
          '<h2 class="panel-title" id="cart-drawer-title">Your bag <span class="bag-count" data-cart-count>0</span></h2>' +
          '<button class="icon-btn" type="button" data-panel-close aria-label="Close bag">' + icon.close + '</button>' +
        '</div>' +
        '<div class="drawer-body" data-drawer-body></div>' +
        '<div class="drawer-foot" data-drawer-foot></div>' +
      '</aside>' +
      '<aside class="panel mobile-nav" id="mobile-nav" role="dialog" aria-modal="true" aria-label="Menu" aria-hidden="true" inert>' +
        '<div class="panel-head">' +
          '<span class="wordmark small">Attendas<span>.</span></span>' +
          '<button class="icon-btn" type="button" data-panel-close aria-label="Close menu">' + icon.close + '</button>' +
        '</div>' +
        '<nav class="mobile-links" aria-label="Mobile">' +
          '<a href="shop.html">Shop <span>' + PRODUCTS.length + ' objects</span></a>' +
          '<a href="shop.html?filter=new">New arrivals</a>' +
          '<a href="about.html">About</a>' +
          '<a href="contact.html">Contact</a>' +
          '<a href="signin.html?next=account.html" data-account-link>' +
            '<span class="mobile-account-label">Account</span>' +
            '<span data-account-state>Sign in</span>' +
          '</a>' +
        '</nav>' +
        '<div class="mobile-nav-foot">' +
          '<a class="btn btn-block" href="cart.html">Open bag <span data-cart-count>0</span></a>' +
          '<a class="mobile-email" href="mailto:' + (STORE.email || "hello@attendas.com") + '">' + (STORE.email || "hello@attendas.com") + '</a>' +
          '<p>Ships from Lahore. Free delivery over Rs. 6,000.</p>' +
        '</div>' +
      '</aside>' +
      '<dialog class="search-dialog" id="search-dialog" aria-label="Search products">' +
        '<div class="search-inner">' +
          '<form class="search-form" role="search" novalidate>' +
            '<span class="search-form-icon">' + icon.search + '</span>' +
            '<input type="search" id="site-search" placeholder="Search the shelf" autocomplete="off" aria-label="Search the shelf">' +
            '<button class="icon-btn" type="button" data-search-close aria-label="Close search">' + icon.close + '</button>' +
          '</form>' +
          '<div class="search-results" data-search-results aria-live="polite"></div>' +
        '</div>' +
      '</dialog>';
    while (holder.firstChild) document.body.appendChild(holder.firstChild);

    setActiveNav();
    document.dispatchEvent(new CustomEvent("chrome:ready"));
  }

  function setActiveNav() {
    var page = document.body.dataset.page || "";
    var map = { shop: "shop", product: "shop", about: "about", contact: "contact" };
    var active = map[page];
    if (page === "shop" && new URLSearchParams(location.search).get("filter") === "new") active = "new";
    $$("[data-nav]").forEach(function (a) {
      if (a.dataset.nav === active) a.setAttribute("aria-current", "page");
    });
  }

  /* --------------------------------------------------------------- panels */

  var activePanel = null;
  var lastFocus = null;
  var scrimTimer;

  function openPanel(panel, trigger) {
    if (!panel) return;
    if (activePanel && activePanel !== panel) closePanel(true);
    lastFocus = trigger || document.activeElement;
    activePanel = panel;
    panel.removeAttribute("inert");
    clearTimeout(scrimTimer);
    var scrim = $("#scrim");
    if (scrim) { scrim.hidden = false; }
    requestAnimationFrame(function () { if (scrim) scrim.classList.add("is-visible"); });
    panel.classList.add("is-open");
    panel.setAttribute("aria-hidden", "false");
    var menuBtn = $("[data-nav-open]");
    if (menuBtn) menuBtn.setAttribute("aria-expanded", panel.id === "mobile-nav" ? "true" : "false");
    document.body.classList.add("no-scroll");
    var closer = panel.querySelector("[data-panel-close]");
    if (closer) setTimeout(function () { closer.focus({ preventScroll: true }); }, 60);
    if (panel.id === "cart-drawer") renderCartDrawer();
  }

  function closePanel(instant) {
    if (!activePanel) return;
    var panel = activePanel;
    activePanel = null;
    panel.classList.remove("is-open");
    panel.setAttribute("aria-hidden", "true");
    panel.setAttribute("inert", "");
    var menuBtn = $("[data-nav-open]");
    if (menuBtn) menuBtn.setAttribute("aria-expanded", "false");
    var scrim = $("#scrim");
    if (scrim) {
      scrim.classList.remove("is-visible");
      if (instant) scrim.hidden = true;
      else scrimTimer = setTimeout(function () { if (!activePanel) scrim.hidden = true; }, 280);
    }
    document.body.classList.remove("no-scroll");
    var target = lastFocus;
    if (!target || target === document.body || (panel.contains(target))) {
      target = panel.id === "cart-drawer" ? $(".bag-link") : $("[data-nav-open]");
    }
    if (target && document.contains(target)) target.focus({ preventScroll: true });
  }

  function initPanels() {
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-panel-close]") || e.target.id === "scrim") closePanel();
      if (e.target.closest("[data-search-open]")) openSearch();
      var navTrigger = e.target.closest("[data-nav-open]");
      if (navTrigger) openPanel($("#mobile-nav"), navTrigger);
      if (e.target.closest("[data-search-close]")) closeSearch();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && activePanel) { closePanel(); return; }
      if (e.key !== "Tab" || !activePanel) return;
      var focusables = $$('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])', activePanel).filter(function (el) {
        return el.offsetParent !== null;
      });
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  /* --------------------------------------------------------------- search */

  function openSearch() {
    var dlg = $("#search-dialog");
    if (!dlg) return;
    if (!dlg.open) dlg.showModal();
    document.body.classList.add("no-scroll");
    var input = $("#site-search");
    if (input) { input.value = ""; setTimeout(function () { input.focus(); }, 40); }
    renderSearchResults("");
  }

  function closeSearch() {
    var dlg = $("#search-dialog");
    if (dlg && dlg.open) dlg.close();
  }

  function renderSearchResults(q) {
    var box = $("[data-search-results]");
    if (!box) return;
    q = (q || "").trim().toLowerCase();
    var list = PRODUCTS.filter(function (p) {
      if (!q) return true;
      return (p.name + " " + p.category + " " + p.blurb + " " + p.description).toLowerCase().indexOf(q) !== -1;
    });
    if (!q) list = list.slice(0, 4);
    var heading = q ? (list.length + (list.length === 1 ? " result for" : " results for") + ' &ldquo;' + esc(q) + '&rdquo;') : "Popular right now";
    if (!list.length) {
      box.innerHTML = '<div class="search-empty"><p>Nothing matches &ldquo;' + esc(q) + '&rdquo;.</p><a class="link-btn" href="shop.html">Browse everything ' + icon.arrow + '</a></div>';
      return;
    }
    box.innerHTML = '<p class="search-heading">' + heading + '</p><ul class="search-list">' + list.map(function (p) {
      return '<li><a class="search-result" href="product.html?slug=' + p.slug + '">' +
        '<span class="search-thumb" style="--tile:' + p.tile + '"><img src="' + p.image + '" alt="" width="900" height="1100"></span>' +
        '<span class="search-result-main"><span class="search-result-name">' + esc(p.name) + '</span><span class="search-result-cat">' + esc(p.category) + '</span></span>' +
        '<span class="search-result-price">' + money(p.price) + '</span>' +
      '</a></li>';
    }).join("") + '</ul>' +
    '<a class="search-all link-btn" href="shop.html' + (q ? "?q=" + encodeURIComponent(q) : "") + '">' + (q ? "See all results" : "Shop all objects") + " " + icon.arrow + '</a>';
  }

  function initSearch() {
    var dlg = $("#search-dialog");
    var input = $("#site-search");
    if (!dlg || !input) return;
    input.addEventListener("input", function () { renderSearchResults(input.value); });
    $(".search-form", dlg).addEventListener("submit", function (e) {
      e.preventDefault();
      var q = input.value.trim();
      if (q) location.href = "shop.html?q=" + encodeURIComponent(q);
      else closeSearch();
    });
    dlg.addEventListener("close", function () { document.body.classList.remove("no-scroll"); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    $$(".search-result", dlg).forEach(function (a) { a.addEventListener("click", function () { dlg.close(); }); });
  }

  /* ---------------------------------------------------------- product card */

  function productCard(p, opts) {
    opts = opts || {};
    var extra = opts.extra || "";
    var lazy = opts.lazy ? ' loading="lazy"' : ' loading="eager"';
    var price = '<span>' + money(p.price) + '</span>' + (p.compareAt ? '<s>' + money(p.compareAt) + '</s>' : "");
    var tag = p.tag ? '<span class="card-tag' + (p.tag === "New" ? " is-new" : "") + '">' + esc(p.tag) + '</span>' : "";
    return '<article class="product-card ' + extra + '">' +
      '<div class="card-media" style="--tile:' + p.tile + '">' +
        '<a class="card-media-link" href="product.html?slug=' + p.slug + '">' +
          '<img src="' + p.image + '" alt="' + esc(p.name) + '" width="900" height="1100"' + lazy + ' decoding="async">' +
        '</a>' +
        tag +
        '<button class="quick-add" type="button" data-add-quick="' + p.slug + '" aria-label="Add ' + esc(p.name) + ' to bag">' + icon.plus + '</button>' +
      '</div>' +
      '<div class="card-info">' +
        '<a class="card-title" href="product.html?slug=' + p.slug + '"><h3>' + esc(p.name) + '</h3><p>' + esc(p.category) + '</p></a>' +
        '<div class="card-price">' + price + '</div>' +
      '</div>' +
    '</article>';
  }

  /* ---------------------------------------------------------------- pages */

  function initHome() {
    var grid = $("#shelf-grid");
    if (!grid) return;
    grid.innerHTML = PRODUCTS.slice(0, 6).map(function (p, i) {
      var extra = i === 0 ? "is-featured" : i === 5 ? "is-wide" : "";
      return productCard(p, { extra: extra, lazy: i > 1 });
    }).join("");

    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
      var cards = $$(".product-card", grid);
      cards.forEach(function (c) { c.classList.add("will-reveal"); });
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
        });
      }, { threshold: 0.1, rootMargin: "0px 0px -40px 0px" });
      cards.forEach(function (c, i) { c.style.transitionDelay = (i * 60) + "ms"; io.observe(c); });
    }
  }

  var shopState = { cat: "All", q: "", sort: "featured" };

  function initShop() {
    var grid = $("#shop-grid");
    if (!grid) return;
    var params = new URLSearchParams(location.search);
    if (params.get("filter") === "new") shopState.cat = "New";
    else if (params.get("category")) shopState.cat = params.get("category");
    if (params.get("q")) shopState.q = params.get("q");
    var sortParam = params.get("sort");
    if (["price-asc", "price-desc", "name"].indexOf(sortParam) !== -1) shopState.sort = sortParam;

    var search = $("#shop-search");
    var sort = $("#shop-sort");
    if (search) search.value = shopState.q;
    if (sort) sort.value = shopState.sort;

    function readControls() {
      if (search) shopState.q = search.value;
      if (sort) shopState.sort = sort.value;
    }

    function render() {
      readControls();
      var list = PRODUCTS.slice();
      if (shopState.cat === "New") list = list.filter(function (p) { return p.isNew; });
      else if (shopState.cat !== "All") list = list.filter(function (p) { return p.category === shopState.cat; });
      var q = shopState.q.trim().toLowerCase();
      if (q) {
        list = list.filter(function (p) {
          return (p.name + " " + p.category + " " + p.blurb + " " + p.description).toLowerCase().indexOf(q) !== -1;
        });
      }
      if (shopState.sort === "price-asc") list.sort(function (a, b) { return a.price - b.price; });
      else if (shopState.sort === "price-desc") list.sort(function (a, b) { return b.price - a.price; });
      else if (shopState.sort === "name") list.sort(function (a, b) { return a.name.localeCompare(b.name); });

      grid.innerHTML = list.map(function (p) { return productCard(p, { lazy: true }); }).join("");
      grid.hidden = !list.length;
      var empty = $("#shop-empty");
      if (empty) empty.hidden = !!list.length;

      var count = $("#shop-count");
      if (count) {
        var base;
        if (shopState.cat === "New") {
          base = list.length + (list.length === 1 ? " new object" : " new objects");
        } else {
          base = list.length + " " + (list.length === 1 ? "object" : "objects") + (shopState.cat === "All" ? "" : " in " + shopState.cat);
        }
        count.textContent = base + (q ? " for \u201c" + shopState.q.trim() + "\u201d" : "");
      }

      $$(".filter-chip").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.dataset.filter === shopState.cat));
      });

      var next = new URLSearchParams();
      if (shopState.cat === "New") next.set("filter", "new");
      else if (shopState.cat !== "All") next.set("category", shopState.cat);
      if (q) next.set("q", shopState.q.trim());
      if (shopState.sort !== "featured") next.set("sort", shopState.sort);
      var qs = next.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
    }

    $$(".filter-chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        shopState.cat = chip.dataset.filter;
        shopState.q = "";
        if (search) search.value = "";
        render();
      });
    });
    if (search) search.addEventListener("input", render);
    if (sort) sort.addEventListener("change", render);
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-clear-filters]")) {
        shopState = { cat: "All", q: "", sort: "featured" };
        if (search) search.value = "";
        if (sort) sort.value = "featured";
        render();
      }
    });
    render();
  }

  function initProduct() {
    var root = $("#product-root");
    if (!root) return;
    var slug = new URLSearchParams(location.search).get("slug");
    var p = productBySlug(slug);
    if (!p) {
      document.title = "Product not found — Attendas";
      $("#product-crumb-name").textContent = "Not found";
      root.querySelector(".product-layout").hidden = true;
      $("#product-missing").hidden = false;
      $("#related-grid").innerHTML = PRODUCTS.slice(0, 3).map(function (x) { return productCard(x, { lazy: true }); }).join("");
      return;
    }

    document.title = p.name + " — Attendas";
    var meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", p.description.slice(0, 158));

    $("#product-crumb-cat").textContent = p.category;
    $("#product-crumb-cat").href = "shop.html?category=" + encodeURIComponent(p.category);
    $("#product-crumb-name").textContent = p.name;
    $("#product-title").textContent = p.name;
    $("#product-blurb").textContent = p.description;
    $("#product-code").textContent = p.code + " / " + p.category;
    $("#product-price").innerHTML = money(p.price);
    var compare = $("#product-compare");
    if (p.compareAt) {
      compare.innerHTML = "<s>" + money(p.compareAt) + "</s><span>Save " + money(p.compareAt - p.price) + "</span>";
    } else {
      compare.hidden = true;
    }

    var media = $("#product-media");
    var img = $("#product-image");
    img.src = p.image;
    img.alt = p.name;
    media.style.setProperty("--tile", p.tile);

    var views = [
      { tile: p.tile, scale: 1, pos: "center" },
      { tile: "#FFF0EB", scale: 1.65, pos: "50% 55%" },
      { tile: "#FDE7EC", scale: 1.3, pos: "38% 62%" }
    ];
    var thumbs = $("#gallery-thumbs");
    thumbs.innerHTML = views.map(function (v, i) {
      return '<button class="gallery-thumb' + (i === 0 ? " is-active" : "") + '" type="button" data-view="' + i + '" style="--tile:' + v.tile + '" aria-label="View ' + (i + 1) + '" aria-pressed="' + (i === 0) + '">' +
        '<img src="' + p.image + '" alt="" width="900" height="1100">' +
      '</button>';
    }).join("");

    function setView(i) {
      var v = views[i];
      media.style.setProperty("--tile", v.tile);
      img.style.transform = "scale(" + v.scale + ")";
      img.style.objectPosition = v.pos;
      $$(".gallery-thumb", thumbs).forEach(function (b, n) {
        b.classList.toggle("is-active", n === i);
        b.setAttribute("aria-pressed", String(n === i));
      });
    }
    thumbs.addEventListener("click", function (e) {
      var b = e.target.closest("[data-view]");
      if (b) setView(Number(b.dataset.view));
    });

    var selected = p.variants.options[0];
    var optLabel = $("#product-option-label");
    var opts = $("#product-options");
    function renderOptions() {
      optLabel.textContent = p.variants.label;
      opts.innerHTML = p.variants.options.map(function (o) {
        return '<button class="option" type="button" data-option="' + esc(o) + '" aria-pressed="' + (o === selected) + '">' + esc(o) + '</button>';
      }).join("");
    }
    renderOptions();
    $("#product-variant-note").textContent = p.variants.label + ": " + selected;
    opts.addEventListener("click", function (e) {
      var b = e.target.closest("[data-option]");
      if (!b) return;
      selected = b.dataset.option;
      $$(".option", opts).forEach(function (o) { o.setAttribute("aria-pressed", String(o.dataset.option === selected)); });
      $("#product-variant-note").textContent = p.variants.label + ": " + selected;
    });

    $("#product-details").innerHTML = p.details.map(function (d) { return "<li>" + esc(d) + "</li>"; }).join("");
    $("#product-care").textContent = p.care;

    var qtyEl = $("#qty-value");
    $$("[data-qty]").forEach(function (b) {
      b.addEventListener("click", function () {
        var n = Math.max(1, Math.min(99, Number(qtyEl.textContent) + Number(b.dataset.qty)));
        qtyEl.textContent = n;
      });
    });

    var add = $("#add-to-cart");
    add.addEventListener("click", function () {
      addToCart(p.slug, selected, Number(qtyEl.textContent));
      var old = add.innerHTML;
      add.innerHTML = icon.check + "<span>Added to bag</span>";
      add.disabled = true;
      setTimeout(function () { add.innerHTML = old; add.disabled = false; }, 1400);
    });

    var related = PRODUCTS.filter(function (x) { return x.category === p.category && x.slug !== p.slug; });
    PRODUCTS.forEach(function (x) { if (related.length < 3 && x.slug !== p.slug && related.indexOf(x) === -1) related.push(x); });
    $("#related-grid").innerHTML = related.slice(0, 3).map(function (x) { return productCard(x, { lazy: true }); }).join("");
  }

  function initCartPage() {
    var root = $("#cart-page");
    if (!root) return;
    var render = function () {
      var lines = cartLines();
      var sub = subtotalOf(lines);
      if (!lines.length) {
        root.innerHTML = '<div class="empty-state">' +
          '<div class="empty-art"><img src="assets/img/tote.svg" alt="" width="900" height="1100"></div>' +
          '<p class="empty-kicker">Nothing in here yet</p>' +
          '<h2>Your bag is empty.</h2>' +
          '<p>Start with a tote, a mug, or the candle everyone re-orders.</p>' +
          '<a class="btn" href="shop.html">Shop the shelf ' + icon.arrow + '</a>' +
        '</div>';
        return;
      }
      var ship = sub >= FREE_AT ? 0 : STORE.standardShipping;
      var remaining = Math.max(0, FREE_AT - sub);
      var pct = Math.min(100, Math.round((sub / FREE_AT) * 100));
      root.innerHTML = '<div class="cart-layout">' +
        '<div class="cart-list">' +
          '<div class="cart-list-head"><p>' + cartCount() + '<span data-cart-count-word> items</span></p><button class="link-btn" type="button" data-clear-cart>Empty bag</button></div>' +
          '<ul class="cart-items cart-items-page">' + lines.map(cartItemMarkup).join("") + '</ul>' +
          '<a class="link-btn continue-link" href="shop.html">' + icon.arrow.replace('M5 12h13M13 6l6 6-6 6', 'M19 12H6M11 18l-6-6 6-6') + ' Keep shopping</a>' +
        '</div>' +
        '<aside class="summary" aria-label="Order summary">' +
          '<h2>Summary</h2>' +
          '<div class="ship-meter">' +
            '<div class="ship-meter-labels"><span>' + (remaining ? money(remaining) + " away from free delivery" : "Free delivery unlocked") + '</span><span>' + money(FREE_AT) + '</span></div>' +
            '<div class="meter" role="presentation"><i style="width:' + pct + '%"></i></div>' +
          '</div>' +
          '<dl class="summary-lines">' +
            '<div><dt>Subtotal</dt><dd>' + money(sub) + '</dd></div>' +
            '<div><dt>Delivery</dt><dd>' + (ship ? money(ship) : "Free") + '</dd></div>' +
            '<div class="summary-total"><dt>Total</dt><dd>' + money(sub + ship) + '</dd></div>' +
          '</dl>' +
          '<a class="btn btn-block" href="checkout.html">Checkout ' + icon.arrow + '</a>' +
          '<p class="summary-note">Taxes included. Delivery is calculated again at checkout if you choose express.</p>' +
        '</aside>' +
      '</div>';
    };
    render();
    document.addEventListener("cart:change", render);
  }

  function validPhone(v) { return (String(v).replace(/\D/g, "").length >= 7); }

  function validExpiry(v) {
    v = String(v).trim();
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(v)) return false;
    var parts = v.split("/");
    var expiry = new Date(2000 + Number(parts[1]), Number(parts[0]), 1);
    return expiry > new Date();
  }

  function fieldError(input, msg) {
    var field = input.closest(".field");
    if (!field) return;
    var err = field.querySelector(".field-error");
    if (!err) {
      err = document.createElement("p");
      err.className = "field-error";
      field.appendChild(err);
    }
    err.textContent = msg;
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", (input.id || "field") + "-error");
    err.id = (input.id || "field") + "-error";
  }

  function clearError(input) {
    var field = input.closest(".field");
    if (!field) return;
    var err = field.querySelector(".field-error");
    if (err) err.textContent = "";
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
  }

  function initCheckout() {
    var root = $("#checkout-root");
    if (!root) return;
    var lines = cartLines();
    if (!lines.length) {
      root.innerHTML = '<div class="empty-state"><p class="empty-kicker">Nothing to check out</p><h2>Your bag is empty.</h2><p>Add something first, then come back.</p><a class="btn" href="shop.html">Shop the shelf ' + icon.arrow + '</a></div>';
      return;
    }

    var sub = subtotalOf(lines);
    var shipping = "standard";
    var payment = "cod";
    var placed = false;
    var submitting = false;

    function shipCost() {
      if (shipping === "express") return STORE.expressShipping;
      return sub >= FREE_AT ? 0 : STORE.standardShipping;
    }
    function total() { return sub + shipCost(); }

    root.innerHTML = '<div class="checkout-layout">' +
      '<form class="checkout-form" id="checkout-form" novalidate>' +
        '<section class="form-section">' +
          '<div class="form-section-head"><h2>Contact</h2><a class="link-btn" href="cart.html">Edit bag</a></div>' +
          '<div class="field"><label for="co-email">Email</label><input id="co-email" name="email" type="email" autocomplete="email" spellcheck="false" placeholder="you@example.com" required></div>' +
          '<p class="form-hint">Order updates go here. No marketing unless you ask.</p>' +
        '</section>' +
        '<section class="form-section">' +
          '<h2>Delivery address</h2>' +
          '<div class="field-row">' +
            '<div class="field"><label for="co-first">First name</label><input id="co-first" name="firstName" type="text" autocomplete="given-name" required></div>' +
            '<div class="field"><label for="co-last">Last name</label><input id="co-last" name="lastName" type="text" autocomplete="family-name" required></div>' +
          '</div>' +
          '<div class="field"><label for="co-address">Address</label><input id="co-address" name="address" type="text" autocomplete="street-address" placeholder="Street and house number" required></div>' +
          '<div class="field"><label for="co-apartment">Apartment, floor <span class="optional">(optional)</span></label><input id="co-apartment" name="apartment" type="text" autocomplete="address-line2"></div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="co-city">City</label><input id="co-city" name="city" type="text" autocomplete="address-level2" required></div>' +
            '<div class="field"><label for="co-postal">Postal code</label><input id="co-postal" name="postal" type="text" inputmode="numeric" autocomplete="postal-code" required></div>' +
          '</div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="co-phone">Phone</label><input id="co-phone" name="phone" type="tel" autocomplete="tel" placeholder="03xx xxxxxxx" required></div>' +
            '<div class="field"><label for="co-country">Country</label><input id="co-country" type="text" value="Pakistan" readonly></div>' +
          '</div>' +
        '</section>' +
        '<section class="form-section">' +
          '<h2>Delivery</h2>' +
          '<div class="choice-stack">' +
            '<label class="choice"><input type="radio" name="shipping" value="standard" checked><span class="choice-body"><span><strong>Standard</strong><small>2–4 working days</small></span><span class="choice-price">' + (sub >= FREE_AT ? "Free" : money(STORE.standardShipping)) + '</span></span></label>' +
            '<label class="choice"><input type="radio" name="shipping" value="express"><span class="choice-body"><span><strong>Express</strong><small>Next working day in Lahore</small></span><span class="choice-price">' + money(STORE.expressShipping) + '</span></span></label>' +
          '</div>' +
        '</section>' +
        '<section class="form-section">' +
          '<h2>Payment</h2>' +
          '<div class="choice-stack">' +
            '<label class="choice"><input type="radio" name="payment" value="cod" checked><span class="choice-body"><span><strong>Cash on delivery</strong><small>Pay the courier when it arrives</small></span></span></label>' +
            '<label class="choice"><input type="radio" name="payment" value="card"><span class="choice-body"><span><strong>Card</strong><small>Demo only — no payment is taken</small></span></span></label>' +
          '</div>' +
          '<div class="card-fields" id="card-fields" hidden>' +
            '<div class="field"><label for="co-card-name">Name on card</label><input id="co-card-name" type="text" autocomplete="cc-name"></div>' +
            '<div class="field"><label for="co-card-number">Card number</label><input id="co-card-number" type="text" inputmode="numeric" autocomplete="cc-number" placeholder="4242 4242 4242 4242"></div>' +
            '<div class="field-row">' +
              '<div class="field"><label for="co-card-exp">Expiry</label><input id="co-card-exp" type="text" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/YY"></div>' +
              '<div class="field"><label for="co-card-cvc">CVC</label><input id="co-card-cvc" type="text" inputmode="numeric" autocomplete="cc-csc" placeholder="123"></div>' +
            '</div>' +
          '</div>' +
          '<p class="demo-note">This is a demo checkout. No payment is taken and no order is sent.</p>' +
        '</section>' +
        '<p class="checkout-error" id="checkout-error" role="alert" hidden></p>' +
        '<button class="btn btn-block btn-pay" type="submit" id="place-order">Place order — ' + money(total()) + '</button>' +
      '</form>' +
      '<aside class="summary checkout-summary" aria-label="Order summary">' +
        '<h2>Your order</h2>' +
        '<ul class="summary-items">' + lines.map(function (l) {
          return '<li><span class="summary-thumb" style="--tile:' + l.product.tile + '"><img src="' + l.product.image + '" alt="" width="900" height="1100"><i>' + l.qty + '</i></span><span class="summary-item-name">' + esc(l.product.name) + '<small>' + esc(l.variant) + '</small></span><span>' + money(l.product.price * l.qty) + '</span></li>';
        }).join("") + '</ul>' +
        '<dl class="summary-lines">' +
          '<div><dt>Subtotal</dt><dd>' + money(sub) + '</dd></div>' +
          '<div><dt>Delivery</dt><dd id="sum-delivery">' + (shipCost() ? money(shipCost()) : "Free") + '</dd></div>' +
          '<div class="summary-total"><dt>Total</dt><dd id="sum-total">' + money(total()) + '</dd></div>' +
        '</dl>' +
        '<p class="summary-note">Prices in PKR. You can review everything before paying.</p>' +
      '</aside>' +
    '</div>';

    var form = $("#checkout-form");

    function updateTotals() {
      $("#sum-delivery").textContent = shipCost() ? money(shipCost()) : "Free";
      $("#sum-total").textContent = money(total());
      $("#place-order").textContent = "Place order — " + money(total());
    }

    form.addEventListener("change", function (e) {
      if (e.target.name === "shipping") { shipping = e.target.value; updateTotals(); }
      if (e.target.name === "payment") {
        payment = e.target.value;
        $("#card-fields").hidden = payment !== "card";
        if (payment === "card") $("#co-card-name").focus();
      }
    });

    form.addEventListener("input", function (e) {
      if (e.target.matches("input")) clearError(e.target);
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = null;
      var check = function (input, message, test) {
        if (!input) return;
        clearError(input);
        if (!test(input.value)) {
          fieldError(input, message);
          if (!bad) bad = input;
        }
      };
      check($("#co-email"), "Enter a valid email address.", validEmail);
      check($("#co-first"), "Enter your first name.", function (v) { return v.trim().length > 0; });
      check($("#co-last"), "Enter your last name.", function (v) { return v.trim().length > 0; });
      check($("#co-address"), "Enter your street address.", function (v) { return v.trim().length > 3; });
      check($("#co-city"), "Enter your city.", function (v) { return v.trim().length > 0; });
      check($("#co-postal"), "Enter your postal code.", function (v) { return v.trim().length > 2; });
      check($("#co-phone"), "Enter a phone number the courier can reach.", validPhone);

      if (payment === "card") {
        check($("#co-card-name"), "Enter the name on the card.", function (v) { return v.trim().length > 1; });
        check($("#co-card-number"), "Enter a valid card number.", function (v) { return v.replace(/\s/g, "").length >= 13; });
        check($("#co-card-exp"), "Use a future MM/YY date.", validExpiry);
        check($("#co-card-cvc"), "Enter a 3 or 4 digit CVC.", function (v) { return /^\d{3,4}$/.test(v.trim()); });
      }

      if (bad) { bad.focus(); return; }
      if (submitting || placed) return;

      var email = $("#co-email").value.trim();
      var errorEl = $("#checkout-error");
      var payBtn = $("#place-order");
      var idleLabel = payBtn.textContent;
      var client = window.attendasAuth && window.attendasAuth.client;
      if (errorEl) { errorEl.hidden = true; errorEl.textContent = ""; }
      if (!client) {
        if (errorEl) { errorEl.textContent = "Checkout is unavailable right now. Refresh the page and try again."; errorEl.hidden = false; errorEl.focus(); }
        return;
      }

      var itemsPayload = lines.map(function (l) {
        return { slug: l.slug, variant: l.variant, qty: l.qty };
      });
      var apartment = $("#co-apartment") ? $("#co-apartment").value.trim() : "";
      var customerName = ($("#co-first").value.trim() + " " + $("#co-last").value.trim()).trim();
      var address = $("#co-address").value.trim() + (apartment ? ", " + apartment : "");

      submitting = true;
      payBtn.disabled = true;
      payBtn.textContent = "Placing order…";

      client.rpc("place_order", {
        p_email: email,
        p_customer_name: customerName,
        p_phone: $("#co-phone").value.trim(),
        p_address: address,
        p_city: $("#co-city").value.trim(),
        p_postal: $("#co-postal").value.trim(),
        p_shipping_method: shipping,
        p_payment_method: payment,
        p_items: itemsPayload
      }).then(function (res) {
        if (res.error) throw res.error;
        var data = res.data || {};
        var orderNo = data.order_no || ("AT-" + String(Date.now()).slice(-8));
        var orderTotal = typeof data.total === "number" ? data.total : total();
        var orderLines = lines.map(function (l) {
          return { name: l.product.name, variant: l.variant, qty: l.qty, price: l.product.price, total: l.product.price * l.qty };
        });
        var savedOrder = false;
        if (window.attendasAuth && window.attendasAuth.user) {
          savedOrder = window.attendasAuth.saveOrder({
            id: orderNo,
            date: new Date().toISOString(),
            total: orderTotal,
            totalLabel: money(orderTotal),
            items: orderLines,
            shipping: shipping,
            payment: payment,
            serverId: data.order_id || null
          });
        }
        placed = true;
        submitting = false;
        writeCart([]);
        var head = $("#checkout-page-head");
        if (head) head.hidden = true;
        root.innerHTML = '<div class="order-success">' +
          '<div class="success-icon">' + icon.check + '</div>' +
          '<p class="empty-kicker">Order ' + esc(orderNo) + '</p>' +
          '<h1 tabindex="-1">That is us done.</h1>' +
          '<p class="success-lede">' + (savedOrder ? "Saved to your account. " : "") + 'Order confirmed for <strong>' + esc(email) + '</strong>. This demo did not charge anything.</p>' +
          '<dl class="success-lines">' +
            '<div><dt>Total</dt><dd>' + money(orderTotal) + '</dd></div>' +
            '<div><dt>Delivery</dt><dd>' + (shipping === "express" ? "Express, next working day" : "Standard, 2–4 working days") + '</dd></div>' +
            '<div><dt>Payment</dt><dd>' + (payment === "card" ? "Card (demo)" : "Cash on delivery") + '</dd></div>' +
          '</dl>' +
          '<div class="success-actions"><a class="btn" href="shop.html">Back to the shelf ' + icon.arrow + '</a><a class="link-btn" href="index.html">Home</a></div>' +
        '</div>';
        var successHeading = root.querySelector('.order-success h1');
        if (successHeading) successHeading.focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: "smooth" });
      }).catch(function (err) {
        submitting = false;
        payBtn.disabled = false;
        payBtn.textContent = idleLabel;
        if (errorEl) {
          errorEl.textContent = (err && err.message) ? err.message : "We couldn't place the order. Try again.";
          errorEl.hidden = false;
          errorEl.focus();
        }
      });
    });

    document.addEventListener("cart:change", function () { if (!placed) { /* summary is static during checkout */ } });
  }

  function initContact() {
    var form = $("#contact-form");
    if (!form) return;
    form.addEventListener("input", function (e) { if (e.target.matches("input,textarea")) clearError(e.target); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = null;
      var checks = [
        [$("#contact-name"), "Enter your name.", function (v) { return v.trim().length > 0; }],
        [$("#contact-email"), "Enter a valid email address.", validEmail],
        [$("#contact-message"), "Tell us a little more.", function (v) { return v.trim().length > 4; }]
      ];
      checks.forEach(function (c) {
        var input = c[0];
        if (!input) return;
        clearError(input);
        if (!c[2](input.value)) { fieldError(input, c[1]); if (!bad) bad = input; }
      });
      if (bad) { bad.focus(); return; }
      var fields = form.querySelector(".contact-fields");
      var success = $("#contact-success");
      if (fields) fields.hidden = true;
      if (success) {
        success.hidden = false;
        success.setAttribute("tabindex", "-1");
        success.focus({ preventScroll: true });
      }
      form.reset();
    });
  }

  function initNewsletter() {
    $$("form[data-newsletter]").forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var input = form.querySelector('input[type="email"]');
        var note = form.querySelector("[data-form-note]");
        if (!input || !note) return;
        if (!validEmail(input.value)) {
          note.textContent = "Enter a valid email address.";
          note.dataset.state = "error";
          input.focus();
          return;
        }
        note.textContent = "You are on the list. One email a month, no noise.";
        note.dataset.state = "success";
        form.reset();
      });
    });
  }

  function initCartEvents() {
    document.addEventListener("click", function (e) {
      var step = e.target.closest("[data-cart-step]");
      if (step) {
        var stepKey = step.dataset.key;
        var stepDir = step.dataset.cartStep;
        stepCart(stepKey, Number(stepDir));
        requestAnimationFrame(function () {
          var drawerOpen = $("#cart-drawer") && $("#cart-drawer").classList.contains("is-open");
          var scope = drawerOpen ? $("#cart-drawer") : ($("#cart-page") || document);
          var again = $$('[data-cart-step="' + stepDir + '"]', scope).filter(function (b) {
            return b.dataset.key === stepKey && b.offsetParent !== null;
          })[0];
          if (again) again.focus({ preventScroll: true });
        });
        return;
      }
      var rem = e.target.closest("[data-cart-remove]");
      if (rem) { removeCart(rem.dataset.cartRemove); return; }
      var clear = e.target.closest("[data-clear-cart]");
      if (clear) {
        if (window.confirm("Remove everything from your bag?")) writeCart([]);
        return;
      }
      var quick = e.target.closest("[data-add-quick]");
      if (quick) {
        e.preventDefault();
        var p = productBySlug(quick.dataset.addQuick);
        if (p) addToCart(p.slug, p.variants.options[0], 1);
      }
    });
  }

  function init() {
    injectChrome();
    initPanels();
    initSearch();
    initCartEvents();
    initNewsletter();

    var page = document.body.dataset.page;
    if (page === "home") initHome();
    if (page === "shop") initShop();
    if (page === "product") initProduct();
    if (page === "cart") initCartPage();
    if (page === "checkout") initCheckout();
    if (page === "contact") initContact();

    syncCart();
    document.dispatchEvent(new CustomEvent("page:ready"));
  }

  function start() {
    var ready = window.catalogReady;
    function go() {
      PRODUCTS = window.PRODUCTS || PRODUCTS;
      init();
    }
    if (ready && typeof ready.then === "function") {
      ready.then(go, go);
    } else {
      go();
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();