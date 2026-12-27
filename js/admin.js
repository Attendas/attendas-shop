(function () {
  "use strict";

  var auth = window.attendasAuth;
  if (!auth || !auth.client) return;
  var client = auth.client;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var STATUSES = ["new", "packed", "shipped", "delivered", "cancelled"];
  var STATUS_LABEL = { "new": "New", packed: "Packed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled" };

  var state = {
    products: [],
    orders: [],
    tab: "overview",
    orderFilter: "all",
    productSearch: "",
    orderSearch: "",
    editingId: null,
    imageFile: null,
    imageObjectUrl: null,
    slugTouched: false,
    loadedFor: null
  };

  var toastTimer;

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function money(n) {
    return "Rs. " + Number(n || 0).toLocaleString("en-US");
  }

  function shortMoney(n) {
    n = Number(n || 0);
    if (n >= 1000) {
      var k = n / 1000;
      return "Rs. " + (k >= 10 ? Math.round(k) : Math.round(k * 10) / 10) + "k";
    }
    return "Rs. " + n;
  }

  function formatDate(value) {
    if (!value) return "";
    try {
      return new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
    } catch (e) { return String(value).slice(0, 10); }
  }

  function formatDateTime(value) {
    if (!value) return "";
    try {
      return new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(value));
    } catch (e) { return String(value).slice(0, 16); }
  }

  function dateKey(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function toast(message, isError) {
    var el = $("#admin-toast");
    if (!el) return;
    el.textContent = message;
    el.classList.toggle("is-error", !!isError);
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("is-visible"); }, 2800);
  }

  function isAdmin(user) {
    return !!(user && user.app_metadata && user.app_metadata.role === "admin");
  }

  function setBusy(button, busy, label) {
    if (!button) return;
    if (busy) {
      if (!button.dataset.idle) button.dataset.idle = button.innerHTML;
      button.disabled = true;
      button.textContent = label;
    } else {
      button.disabled = false;
      if (button.dataset.idle) button.innerHTML = button.dataset.idle;
    }
  }

  function setMessage(el, text, kind) {
    if (!el) return;
    el.hidden = false;
    el.className = "auth-message" + (kind ? " is-" + kind : "");
    el.textContent = text;
    el.tabIndex = -1;
    if (kind === "error") {
      el.setAttribute("role", "alert");
      el.focus({ preventScroll: true });
    } else {
      el.setAttribute("role", "status");
    }
  }

  /* ------------------------------------------------------------ routing */

  function switchTab(tab, updateHash) {
    if (["overview", "products", "orders"].indexOf(tab) === -1) tab = "overview";
    state.tab = tab;
    $$("[data-admin-tab]").forEach(function (b) {
      b.classList.toggle("is-active", b.dataset.adminTab === tab);
    });
    $$("[data-admin-panel]").forEach(function (p) {
      p.hidden = p.dataset.adminPanel !== tab;
    });
    var titles = { overview: "Overview", products: "Products", orders: "Orders" };
    var title = $("#admin-title");
    if (title) title.textContent = titles[tab];
    if (updateHash !== false) {
      try { history.replaceState(null, "", "#" + tab); } catch (e) {}
    }
  }

  function route(user) {
    var shell = $("#admin-shell");
    var login = $("#admin-login");
    var denied = $("#admin-denied");
    var app = $("#admin-app");
    if (!shell) return;

    if (!user) {
      state.loadedFor = null;
      shell.classList.remove("is-authed");
      login.hidden = false;
      denied.hidden = true;
      app.hidden = true;
      document.title = "Admin sign in — Attendas";
      return;
    }

    if (!isAdmin(user)) {
      state.loadedFor = null;
      shell.classList.remove("is-authed");
      login.hidden = true;
      denied.hidden = false;
      app.hidden = true;
      $$("[data-denied-email]").forEach(function (el) { el.textContent = user.email || ""; });
      document.title = "Admin — Attendas";
      return;
    }

    shell.classList.add("is-authed");
    login.hidden = true;
    denied.hidden = true;
    app.hidden = false;
    $$("[data-admin-email]").forEach(function (el) { el.textContent = user.email || ""; });
    document.title = "Admin — Attendas";

    if (state.loadedFor === user.id) return;
    state.loadedFor = user.id;

    var hash = (location.hash || "").replace("#", "");
    if (["overview", "products", "orders"].indexOf(hash) !== -1) state.tab = hash;
    switchTab(state.tab, false);
    loadAll();
  }

  /* -------------------------------------------------------------- login */

  function bindLogin() {
    var form = $("#admin-login-form");
    if (!form) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var message = $("[data-admin-message]", form);
      var email = $("#admin-email");
      var password = $("#admin-password");
      var button = form.querySelector('button[type="submit"]');
      if (message) { message.hidden = true; message.textContent = ""; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
        setMessage(message, "Enter a valid email address.", "error");
        email.focus();
        return;
      }
      if (!password.value) {
        setMessage(message, "Enter your password.", "error");
        password.focus();
        return;
      }
      setBusy(button, true, "Signing in…");
      client.auth.signInWithPassword({ email: email.value.trim(), password: password.value })
        .then(function (res) {
          if (res.error) throw res.error;
          if (!isAdmin(res.data.user)) {
            return client.auth.signOut().then(function () {
              throw new Error("This account does not have admin access. Use the admin account.");
            });
          }
          setBusy(button, false);
          password.value = "";
          route(res.data.user);
        })
        .catch(function (err) {
          setBusy(button, false);
          var msg = String((err && err.message) || "");
          if (msg.toLowerCase().indexOf("invalid login") !== -1) msg = "Email or password is incorrect.";
          else if (msg.toLowerCase().indexOf("email not confirmed") !== -1) msg = "Confirm your email first.";
          else if (!msg) msg = "Could not sign in. Try again.";
          setMessage(message, msg, "error");
        });
    });

    document.addEventListener("click", function (event) {
      var toggle = event.target.closest("[data-admin-toggle]");
      if (!toggle) return;
      var input = document.getElementById(toggle.getAttribute("data-admin-toggle"));
      if (!input) return;
      var show = input.type === "password";
      input.type = show ? "text" : "password";
      toggle.textContent = show ? "Hide" : "Show";
      toggle.setAttribute("aria-pressed", String(show));
      toggle.setAttribute("aria-label", (show ? "Hide" : "Show") + " password");
    });

    $$("[data-admin-signout]").forEach(function (button) {
      button.addEventListener("click", function () {
        button.disabled = true;
        client.auth.signOut().finally(function () {
          button.disabled = false;
          route(null);
        });
      });
    });
  }

  /* ----------------------------------------------------------- data load */

  function loadAll() {
    var loading = $("#admin-loading");
    if (loading) {
      loading.hidden = false;
      loading.textContent = "Loading store data…";
    }
    Promise.all([
      client.from("products").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: true }),
      client.from("orders").select("*, order_items(*)").order("created_at", { ascending: false })
    ]).then(function (results) {
      if (results[0].error) throw results[0].error;
      if (results[1].error) throw results[1].error;
      state.products = results[0].data || [];
      state.orders = results[1].data || [];
      if (loading) loading.hidden = true;
      renderAll();
    }).catch(function (err) {
      if (loading) {
        loading.hidden = false;
        loading.textContent = "Could not load store data: " + ((err && err.message) || "unknown error");
      }
      toast("Could not load store data.", true);
    });
  }

  function renderAll() {
    $$("[data-product-count]").forEach(function (el) { el.textContent = state.products.length; });
    $$("[data-order-count]").forEach(function (el) { el.textContent = state.orders.length; });
    renderMetrics();
    renderChart();
    renderRecentOrders();
    renderLowStock();
    renderProducts();
    renderOrders();
  }

  /* -------------------------------------------------------------- overview */

  function renderMetrics() {
    var live = state.orders.filter(function (o) { return o.status !== "cancelled"; });
    var revenue = live.reduce(function (n, o) { return n + Number(o.total || 0); }, 0);
    var activeProducts = state.products.filter(function (p) { return p.active; });
    var low = activeProducts.filter(function (p) { return Number(p.stock) <= 5; });
    var newOrders = state.orders.filter(function (o) { return o.status === "new"; });
    var delivered = state.orders.filter(function (o) { return o.status === "delivered"; });

    var set = function (id, text) { var el = document.getElementById(id); if (el) el.textContent = text; };
    set("metric-revenue", money(revenue));
    set("metric-revenue-note", live.length + " live order" + (live.length === 1 ? "" : "s") + " · " + (state.orders.length - live.length) + " cancelled");
    set("metric-orders", String(state.orders.length));
    set("metric-orders-note", "New: " + newOrders.length + " · Delivered: " + delivered.length);
    set("metric-products", String(activeProducts.length));
    set("metric-products-note", state.products.length + " total · " + (state.products.length - activeProducts.length) + " hidden");
    set("metric-lowstock", String(low.length));
  }

  function renderChart() {
    var chart = $("#sales-chart");
    if (!chart) return;
    var days = [];
    var today = new Date();
    for (var i = 6; i >= 0; i--) {
      var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      days.push({
        key: dateKey(d),
        label: new Intl.DateTimeFormat("en-PK", { weekday: "short" }).format(d),
        full: new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short" }).format(d),
        total: 0
      });
    }
    state.orders.forEach(function (o) {
      if (o.status === "cancelled") return;
      var day = null;
      var key = dateKey(new Date(o.created_at));
      for (var j = 0; j < days.length; j++) if (days[j].key === key) day = days[j];
      if (day) day.total += Number(o.total || 0);
    });
    var max = 1;
    days.forEach(function (d) { if (d.total > max) max = d.total; });
    var todayKey = dateKey(today);

    chart.innerHTML = days.map(function (d) {
      var pct = d.total > 0 ? Math.max(8, Math.round((d.total / max) * 100)) : 0;
      return '<div class="sales-day' + (d.key === todayKey ? " is-today" : "") + '" aria-label="' + esc(d.full + ": " + money(d.total)) + '">' +
        '<span class="sales-value">' + (d.total ? esc(shortMoney(d.total)) : "—") + '</span>' +
        '<span class="sales-bar-track"><span class="sales-bar" style="height:' + pct + '%"></span></span>' +
        '<span class="sales-label">' + esc(d.label) + '</span>' +
      '</div>';
    }).join("");
    chart.setAttribute("aria-label", "Sales over the last seven days: " + days.map(function (d) { return d.label + " " + money(d.total); }).join(", "));
  }

  function renderRecentOrders() {
    var box = $("#recent-orders");
    if (!box) return;
    var recent = state.orders.slice(0, 5);
    if (!recent.length) {
      box.innerHTML = '<p class="admin-empty">No orders yet. They appear here as soon as someone checks out.</p>';
      return;
    }
    box.innerHTML = '<div class="admin-mini-list">' + recent.map(function (o) {
      var count = (o.order_items || []).reduce(function (n, i) { return n + Number(i.qty || 0); }, 0);
      return '<div class="admin-mini-row">' +
        '<span class="status-pill status-' + esc(o.status) + '">' + esc(STATUS_LABEL[o.status] || o.status) + '</span>' +
        '<div><strong>' + esc(o.order_no) + '</strong><small>' + esc(o.customer_name || o.email) + ' · ' + esc(formatDate(o.created_at)) + ' · ' + count + ' item' + (count === 1 ? "" : "s") + '</small></div>' +
        '<span class="admin-mini-stock">' + esc(money(o.total)) + '</span>' +
      '</div>';
    }).join("") + "</div>";
  }

  function renderLowStock() {
    var box = $("#low-stock");
    if (!box) return;
    var low = state.products
      .filter(function (p) { return p.active && Number(p.stock) <= 5; })
      .sort(function (a, b) { return Number(a.stock) - Number(b.stock); })
      .slice(0, 6);
    if (!low.length) {
      box.innerHTML = '<p class="admin-empty">Everything is stocked. Nothing at 5 or fewer.</p>';
      return;
    }
    box.innerHTML = '<div class="admin-mini-list">' + low.map(function (p) {
      return '<div class="admin-mini-row">' +
        '<span class="admin-mini-thumb" style="--tile:' + esc(p.tile || "#FFF0EB") + '"><img src="' + esc(p.image) + '" alt="" width="900" height="1100" loading="lazy"></span>' +
        '<div><strong>' + esc(p.name) + '</strong><small>' + esc(p.category) + '</small></div>' +
        '<span class="admin-mini-stock' + (Number(p.stock) <= 2 ? " is-low" : "") + '">' + (Number(p.stock) === 0 ? "Out" : Number(p.stock) + " left") + '</span>' +
      '</div>';
    }).join("") + "</div>";
  }

  /* -------------------------------------------------------------- products */

  function renderProducts() {
    var body = $("#admin-products-body");
    var empty = $("#admin-products-empty");
    if (!body) return;
    var q = state.productSearch.trim().toLowerCase();
    var list = state.products.filter(function (p) {
      if (!q) return true;
      return (p.name + " " + p.slug + " " + p.category + " " + (p.code || "")).toLowerCase().indexOf(q) !== -1;
    });
    body.innerHTML = list.map(function (p) {
      var stock = Number(p.stock || 0);
      return '<tr>' +
        '<td><div class="admin-prod"><span class="admin-thumb" style="--tile:' + esc(p.tile || "#FFF0EB") + '"><img src="' + esc(p.image) + '" alt="" width="900" height="1100" loading="lazy"></span><div><strong>' + esc(p.name) + '</strong><small>' + esc(p.slug) + (p.code ? " · " + esc(p.code) : "") + '</small></div></div></td>' +
        '<td>' + esc(p.category) + '</td>' +
        '<td>' + esc(money(p.price)) + (p.compare_at ? '<br><small style="color:var(--muted)">was ' + esc(money(p.compare_at)) + '</small>' : "") + '</td>' +
        '<td>' + (stock <= 5 ? '<span class="admin-stock-low">' + stock + '</span>' : stock) + '</td>' +
        '<td><span class="admin-status ' + (p.active ? "is-active" : "is-draft") + '">' + (p.active ? "Active" : "Hidden") + '</span></td>' +
        '<td><div class="admin-actions"><button class="admin-action" type="button" data-edit-product="' + esc(p.id) + '">Edit</button><button class="admin-action is-danger" type="button" data-delete-product="' + esc(p.id) + '">Delete</button></div></td>' +
      '</tr>';
    }).join("");
    if (empty) empty.hidden = list.length > 0;
  }

  function slugify(value) {
    return String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  function showImagePreview(src) {
    var img = $("#pf-image-preview-img");
    var empty = $("#pf-image-preview-empty");
    if (!img || !empty) return;
    if (src) {
      img.src = src;
      img.hidden = false;
      empty.hidden = true;
    } else {
      img.hidden = true;
      img.removeAttribute("src");
      empty.hidden = false;
    }
  }

  function openProductDialog(product) {
    var dialog = $("#product-dialog");
    if (!dialog) return;
    var form = $("#product-form");
    state.editingId = product ? product.id : null;
    state.imageFile = null;
    state.slugTouched = !!product;
    if (state.imageObjectUrl) { URL.revokeObjectURL(state.imageObjectUrl); state.imageObjectUrl = null; }
    form.reset();
    setBusy($("#product-save"), false);
    var message = $("#product-form-message");
    if (message) { message.hidden = true; message.textContent = ""; }
    $("#product-dialog-title").textContent = product ? "Edit product" : "Add product";

    var p = product || {};
    $("#pf-name").value = p.name || "";
    $("#pf-slug").value = p.slug || "";
    $("#pf-category").value = p.category || "Home";
    $("#pf-code").value = p.code || "";
    $("#pf-price").value = p.price != null ? p.price : "";
    $("#pf-compare").value = p.compare_at != null ? p.compare_at : "";
    $("#pf-stock").value = p.stock != null ? p.stock : 25;
    $("#pf-sort").value = p.sort_order != null ? p.sort_order : state.products.length + 1;
    $("#pf-tag").value = p.tag || "";
    $("#pf-tile").value = p.tile || "#58DCFF";
    $("#pf-image").value = p.image || "";
    $("#pf-blurb").value = p.blurb || "";
    $("#pf-description").value = p.description || "";
    $("#pf-details").value = Array.isArray(p.details) ? p.details.join("\n") : "";
    $("#pf-care").value = p.care || "";
    $("#pf-variant-label").value = p.variant_label || "Option";
    $("#pf-variant-options").value = Array.isArray(p.variant_options) ? p.variant_options.join(", ") : "Default";
    $("#pf-active").checked = p.active !== false;
    $("#pf-file").value = "";
    showImagePreview(p.image || "");
    dialog.showModal();
    setTimeout(function () { $("#pf-name").focus(); }, 50);
  }

  function closeProductDialog() {
    var dialog = $("#product-dialog");
    if (dialog && dialog.open) dialog.close();
    setBusy($("#product-save"), false);
    state.editingId = null;
    state.imageFile = null;
    if (state.imageObjectUrl) { URL.revokeObjectURL(state.imageObjectUrl); state.imageObjectUrl = null; }
  }

  async function saveProduct(event) {
    event.preventDefault();
    var form = $("#product-form");
    var message = $("#product-form-message");
    var saveBtn = $("#product-save");
    if (message) { message.hidden = true; message.textContent = ""; }

    var name = $("#pf-name").value.trim();
    var slug = slugify($("#pf-slug").value);
    var category = $("#pf-category").value;
    var code = $("#pf-code").value.trim();
    var price = parseInt($("#pf-price").value, 10);
    var compare = $("#pf-compare").value === "" ? null : parseInt($("#pf-compare").value, 10);
    var stock = parseInt($("#pf-stock").value, 10);
    var sort = $("#pf-sort").value === "" ? state.products.length + 1 : parseInt($("#pf-sort").value, 10);
    var tag = $("#pf-tag").value || null;
    var tile = $("#pf-tile").value || "#58DCFF";
    var image = $("#pf-image").value.trim();
    var blurb = $("#pf-blurb").value.trim();
    var description = $("#pf-description").value.trim();
    var details = $("#pf-details").value.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    var care = $("#pf-care").value.trim();
    var variantLabel = $("#pf-variant-label").value.trim() || "Option";
    var variantOptions = $("#pf-variant-options").value.split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    if (!variantOptions.length) variantOptions = ["Default"];
    var active = $("#pf-active").checked;

    var fail = function (msg, input) {
      setMessage(message, msg, "error");
      if (input) input.focus();
    };
    if (!name) return fail("Enter a product name.", $("#pf-name"));
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return fail("Slug must use lowercase letters, numbers and hyphens.", $("#pf-slug"));
    if (!Number.isInteger(price) || price < 0) return fail("Enter a valid price.", $("#pf-price"));
    if (compare !== null && (!Number.isInteger(compare) || compare < 0)) return fail("Compare-at price must be a number or empty.", $("#pf-compare"));
    if (!Number.isInteger(stock) || stock < 0) return fail("Stock must be zero or more.", $("#pf-stock"));
    if (!Number.isInteger(sort) || sort < 0) return fail("Sort order must be a number.", $("#pf-sort"));
    if (!state.imageFile && !image) return fail("Add an image URL or upload an image file.", $("#pf-image"));
    if (state.editingId && state.products.some(function (p) { return p.id !== state.editingId && p.slug === slug; })) return fail("Another product already uses that slug.", $("#pf-slug"));
    if (!state.editingId && state.products.some(function (p) { return p.slug === slug; })) return fail("A product already uses that slug.", $("#pf-slug"));

    setBusy(saveBtn, true, state.imageFile ? "Uploading…" : "Saving…");

    try {
      if (state.imageFile) {
        var file = state.imageFile;
        var ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
        var path = slug + "-" + Date.now() + "." + ext;
        var upload = await client.storage.from("product-images").upload(path, file, {
          contentType: file.type || "image/png",
          upsert: false
        });
        if (upload.error) throw upload.error;
        var pub = client.storage.from("product-images").getPublicUrl(path);
        image = pub.data.publicUrl;
        setBusy(saveBtn, true, "Saving…");
      }

      var row = {
        slug: slug,
        code: code || null,
        name: name,
        category: category,
        price: price,
        compare_at: compare,
        image: image,
        tile: tile,
        tag: tag,
        is_new: tag === "New",
        blurb: blurb,
        description: description,
        details: details,
        care: care,
        variant_label: variantLabel,
        variant_options: variantOptions,
        stock: stock,
        active: active,
        sort_order: sort
      };

      var res;
      if (state.editingId) {
        res = await client.from("products").update(row).eq("id", state.editingId).select();
      } else {
        res = await client.from("products").insert(row).select();
      }
      if (res.error) throw res.error;

      var wasEditing = !!state.editingId;
      closeProductDialog();
      toast(wasEditing ? "Product updated." : "Product added.");
      await loadAll();
    } catch (err) {
      setBusy(saveBtn, false);
      setMessage(message, "Could not save: " + ((err && err.message) || "unknown error"), "error");
    }
  }

  async function deleteProduct(id) {
    var p = state.products.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    if (!window.confirm('Delete "' + p.name + '"? This cannot be undone.')) return;
    var res = await client.from("products").delete().eq("id", id);
    if (res.error) {
      toast("Could not delete: " + res.error.message, true);
      return;
    }
    toast("Product deleted.");
    await loadAll();
  }

  /* ---------------------------------------------------------------- orders */

  function renderOrders() {
    var box = $("#admin-orders-list");
    var empty = $("#admin-orders-empty");
    if (!box) return;
    var q = state.orderSearch.trim().toLowerCase();
    var list = state.orders.filter(function (o) {
      if (state.orderFilter !== "all" && o.status !== state.orderFilter) return false;
      if (!q) return true;
      return (o.order_no + " " + (o.customer_name || "") + " " + o.email).toLowerCase().indexOf(q) !== -1;
    });
    box.innerHTML = list.map(function (o) {
      var count = (o.order_items || []).reduce(function (n, i) { return n + Number(i.qty || 0); }, 0);
      return '<div class="admin-order">' +
        '<div><p class="admin-order-no">' + esc(o.order_no) + '</p><p class="admin-order-meta">' + esc(formatDateTime(o.created_at)) + ' · ' + count + ' item' + (count === 1 ? "" : "s") + '</p></div>' +
        '<div><p class="admin-order-customer">' + esc(o.customer_name || "Guest") + '</p><p class="admin-order-meta">' + esc(o.email) + '</p></div>' +
        '<div class="admin-order-side"><p class="admin-order-total">' + esc(money(o.total)) + '</p>' +
          '<div class="admin-order-actions">' +
            '<label class="select-field admin-status-field"><span class="sr-only">Status for ' + esc(o.order_no) + '</span><select data-order-status="' + esc(o.id) + '">' +
              STATUSES.map(function (s) { return '<option value="' + s + '"' + (s === o.status ? " selected" : "") + '>' + STATUS_LABEL[s] + '</option>'; }).join("") +
            '</select></label>' +
            '<button class="btn btn-small btn-white" type="button" data-view-order="' + esc(o.id) + '">View</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join("");
    if (empty) empty.hidden = list.length > 0;
  }

  function orderStatusLabel(status) {
    return STATUS_LABEL[status] || status;
  }

  function openOrderDialog(order) {
    var dialog = $("#order-dialog");
    var body = $("#order-dialog-body");
    if (!dialog || !body) return;
    var items = order.order_items || [];
    var shippingLabel = order.shipping_method === "express" ? "Express (next working day)" : "Standard (2–4 working days)";
    var paymentLabel = order.payment_method === "card" ? "Card (demo)" : "Cash on delivery";
    var address = [order.address, order.city, order.postal].filter(Boolean).join(", ") || "—";
    $("#order-dialog-title").textContent = "Order " + order.order_no;
    body.innerHTML =
      '<div class="admin-order-detail-grid">' +
        '<div><h3>Customer</h3><p><strong>' + esc(order.customer_name || "Guest") + '</strong><br>' + esc(order.email) + '<br>' + esc(order.phone || "No phone") + '</p></div>' +
        '<div><h3>Status</h3><p><span class="status-pill status-' + esc(order.status) + '">' + esc(orderStatusLabel(order.status)) + '</span><br>' + esc(formatDateTime(order.created_at)) + '</p></div>' +
        '<div><h3>Delivery</h3><p>' + esc(address) + '<br>' + esc(shippingLabel) + '</p></div>' +
        '<div><h3>Payment</h3><p>' + esc(paymentLabel) + '</p></div>' +
      '</div>' +
      '<div class="admin-order-items">' + items.map(function (i) {
        return '<div class="admin-order-item"><div><strong>' + esc(i.name) + '</strong><small>' + esc(i.variant || "Standard") + ' · qty ' + Number(i.qty) + '</small></div><span>' + esc(money(Number(i.price) * Number(i.qty))) + '</span></div>';
      }).join("") + '</div>' +
      '<div class="admin-order-totals">' +
        '<div><span>Subtotal</span><span>' + esc(money(order.subtotal)) + '</span></div>' +
        '<div><span>Delivery</span><span>' + (Number(order.shipping) === 0 ? "Free" : esc(money(order.shipping))) + '</span></div>' +
        '<div><span>Total</span><span>' + esc(money(order.total)) + '</span></div>' +
      '</div>';
    dialog.showModal();
  }

  function bindEvents() {
    // tabs
    $$("[data-admin-tab]").forEach(function (button) {
      button.addEventListener("click", function () { switchTab(button.dataset.adminTab); });
    });
    $$("[data-admin-goto]").forEach(function (button) {
      button.addEventListener("click", function () { switchTab(button.dataset.adminGoto); });
    });

    // products toolbar
    var productSearch = $("#admin-product-search");
    if (productSearch) {
      productSearch.addEventListener("input", function () {
        state.productSearch = productSearch.value;
        renderProducts();
      });
    }
    var newBtn = $("[data-product-new]");
    if (newBtn) newBtn.addEventListener("click", function () { openProductDialog(null); });

    var productsBody = $("#admin-products-body");
    if (productsBody) {
      productsBody.addEventListener("click", function (event) {
        var edit = event.target.closest("[data-edit-product]");
        if (edit) {
          var p = state.products.filter(function (x) { return x.id === edit.dataset.editProduct; })[0];
          if (p) openProductDialog(p);
          return;
        }
        var del = event.target.closest("[data-delete-product]");
        if (del) deleteProduct(del.dataset.deleteProduct);
      });
    }

    // product form
    var form = $("#product-form");
    if (form) {
      form.addEventListener("submit", saveProduct);
      var nameInput = $("#pf-name");
      var slugInput = $("#pf-slug");
      if (nameInput) nameInput.addEventListener("input", function () {
        if (!state.editingId && !state.slugTouched) slugInput.value = slugify(nameInput.value);
      });
      if (slugInput) slugInput.addEventListener("input", function () { state.slugTouched = true; });
      var fileInput = $("#pf-file");
      if (fileInput) fileInput.addEventListener("change", function () {
        var file = fileInput.files && fileInput.files[0];
        state.imageFile = file || null;
        if (state.imageObjectUrl) { URL.revokeObjectURL(state.imageObjectUrl); state.imageObjectUrl = null; }
        if (file) {
          state.imageObjectUrl = URL.createObjectURL(file);
          showImagePreview(state.imageObjectUrl);
        } else {
          showImagePreview($("#pf-image").value.trim());
        }
      });
      var imageInput = $("#pf-image");
      if (imageInput) imageInput.addEventListener("input", function () {
        if (!state.imageFile) showImagePreview(imageInput.value.trim());
      });
    }

    // order filters/search
    var orderSearch = $("#admin-order-search");
    if (orderSearch) orderSearch.addEventListener("input", function () {
      state.orderSearch = orderSearch.value;
      renderOrders();
    });
    $$("[data-order-filter]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        state.orderFilter = chip.dataset.orderFilter;
        $$("[data-order-filter]").forEach(function (b) {
          b.setAttribute("aria-pressed", String(b.dataset.orderFilter === state.orderFilter));
        });
        renderOrders();
      });
    });

    var ordersList = $("#admin-orders-list");
    if (ordersList) {
      ordersList.addEventListener("change", async function (event) {
        var select = event.target.closest("[data-order-status]");
        if (!select) return;
        var id = select.dataset.orderStatus;
        var status = select.value;
        select.disabled = true;
        var res = await client.from("orders").update({ status: status }).eq("id", id).select("id,status");
        select.disabled = false;
        if (res.error) {
          toast("Could not update status: " + res.error.message, true);
          renderOrders();
          return;
        }
        var order = state.orders.filter(function (o) { return o.id === id; })[0];
        if (order) order.status = status;
        toast("Order marked " + orderStatusLabel(status).toLowerCase() + ".");
        renderMetrics();
        renderChart();
        renderRecentOrders();
        renderOrders();
      });
      ordersList.addEventListener("click", function (event) {
        var view = event.target.closest("[data-view-order]");
        if (!view) return;
        var order = state.orders.filter(function (o) { return o.id === view.dataset.viewOrder; })[0];
        if (order) openOrderDialog(order);
      });
    }

    // dialogs close
    document.addEventListener("click", function (event) {
      var closer = event.target.closest("[data-dialog-close]");
      if (closer) {
        var dlg = closer.closest("dialog");
        if (dlg) dlg.close();
      }
    });
    $$("dialog.admin-dialog").forEach(function (dlg) {
      dlg.addEventListener("click", function (event) {
        if (event.target === dlg) dlg.close();
      });
      dlg.addEventListener("close", function () {
        if (dlg.id === "product-dialog") {
          state.editingId = null;
          state.imageFile = null;
          if (state.imageObjectUrl) { URL.revokeObjectURL(state.imageObjectUrl); state.imageObjectUrl = null; }
        }
      });
    });
  }

  function init() {
    bindLogin();
    bindEvents();
    auth.ready.then(function () { route(auth.user); });
    client.auth.onAuthStateChange(function (event, session) {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") route(session ? session.user : null);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();