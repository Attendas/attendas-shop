(function () {
  "use strict";

  var cfg = window.ATTENDAS_AUTH_CONFIG || {};
  if (!cfg.url || !cfg.key || !window.supabase) return;

  var client = window.supabase.createClient(cfg.url, cfg.key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "implicit"
    }
  });

  var ORDERS_PREFIX = "attendas_orders_v1_";
  var user = null;
  var readyResolved = false;
  var resolveReady;
  var ready = new Promise(function (resolve) { resolveReady = resolve; });
  var page = (document.body && document.body.dataset.page) || "";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function validEmail(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim()); }
  function displayName(u) {
    if (!u) return "";
    var meta = u.user_metadata || {};
    return String(meta.full_name || meta.name || "").trim();
  }
  function firstName(u) {
    var name = displayName(u);
    if (name) return name.split(/\s+/)[0];
    if (u && u.email) return u.email.split("@")[0];
    return "there";
  }
  function memberSince(u) {
    if (!u || !u.created_at) return "";
    try {
      return new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short", year: "numeric" }).format(new Date(u.created_at));
    } catch (e) { return String(u.created_at).slice(0, 10); }
  }
  function orderDate(value) {
    try {
      return new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
    } catch (e) { return ""; }
  }
  function safeNext(fallback) {
    var raw = new URLSearchParams(location.search).get("next");
    if (!raw) return fallback;
    try {
      var target = new URL(raw, location.origin + "/");
      if (target.origin !== location.origin) return fallback;
      var path = target.pathname.replace(/^\//, "");
      if (!/^[a-z0-9._-]+\.html$/i.test(path) && path !== "") return fallback;
      if (/^(signin|signup|forgot-password|reset-password)\.html$/i.test(path)) return fallback;
      return path ? path + target.search + target.hash : fallback;
    } catch (e) { return fallback; }
  }
  function errorMessage(error) {
    var msg = String((error && error.message) || "").toLowerCase();
    if (msg.indexOf("invalid login") !== -1) {
      return 'Email or password is incorrect. <a href="forgot-password.html">Reset your password</a> if you have forgotten it.';
    }
    if (msg.indexOf("email not confirmed") !== -1) {
      return "Confirm your email first. Check your inbox for the link.";
    }
    if (msg.indexOf("already registered") !== -1 || msg.indexOf("already exists") !== -1) {
      return 'That email already has an account. <a href="signin.html">Sign in</a> instead.';
    }
    if (msg.indexOf("password should be at least") !== -1) {
      return "Use at least 8 characters for your password.";
    }
    if (msg.indexOf("rate limit") !== -1 || msg.indexOf("too many") !== -1) {
      return "Too many attempts. Wait a minute and try again.";
    }
    if (msg.indexOf("signups not allowed") !== -1 || msg.indexOf("signup is disabled") !== -1) {
      return "New accounts are paused right now. Try again later.";
    }
    if (msg.indexOf("fetch") !== -1 || msg.indexOf("network") !== -1) {
      return "Could not reach the server. Check your connection and try again.";
    }
    return "Something went wrong. Try again in a moment.";
  }
  function setMessage(form, html, kind) {
    var el = form ? form.querySelector("[data-auth-message]") : null;
    if (!el) return;
    el.hidden = false;
    el.className = "auth-message" + (kind ? " is-" + kind : "");
    el.innerHTML = html;
    el.tabIndex = -1;
    if (kind === "error") {
      el.setAttribute("role", "alert");
      el.focus({ preventScroll: true });
    } else {
      el.setAttribute("role", "status");
    }
  }
  function clearMessage(form) {
    var el = form ? form.querySelector("[data-auth-message]") : null;
    if (!el) return;
    el.hidden = true;
    el.innerHTML = "";
    el.removeAttribute("role");
  }
  function setBusy(button, busy, label) {
    if (!button) return;
    if (busy) {
      if (!button.dataset.idle) button.dataset.idle = button.innerHTML;
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
      button.textContent = label;
    } else {
      button.disabled = false;
      button.removeAttribute("aria-busy");
      if (button.dataset.idle) button.innerHTML = button.dataset.idle;
    }
  }
  function markInvalid(input, invalid) {
    if (!input) return;
    if (invalid) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }
  function requireValue(input, condition, form, message) {
    var ok = condition(input ? input.value : "");
    markInvalid(input, !ok);
    if (!ok && input) {
      setMessage(form, message, "error");
      input.focus();
    }
    return ok;
  }

  function updateAccountUI() {
    var signedIn = !!user;
    var href = signedIn ? "account.html" : "signin.html?next=account.html";
    $$("[data-account-link]").forEach(function (a) { a.href = href; });
    $$("[data-account-label]").forEach(function (el) { el.textContent = signedIn ? "Account" : "Sign in"; });
    $$("[data-account-state]").forEach(function (el) { el.textContent = signedIn ? "View account" : "Sign in"; });
    $$("[data-account-email]").forEach(function (el) { el.textContent = signedIn ? user.email : ""; });
  }

  function setUser(nextUser) {
    user = nextUser || null;
    updateAccountUI();
  }

  function ordersKey() { return user ? ORDERS_PREFIX + user.id : ""; }
  function readOrders() {
    if (!user) return [];
    try {
      var raw = JSON.parse(localStorage.getItem(ordersKey()) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }
  function saveOrder(order) {
    if (!user) return false;
    try {
      var items = readOrders();
      items.unshift(order);
      localStorage.setItem(ordersKey(), JSON.stringify(items.slice(0, 25)));
      return true;
    } catch (e) { return false; }
  }

  function renderOrders() {
    var box = $("#account-orders");
    if (!box) return;
    var orders = readOrders();
    if (!orders.length) {
      box.innerHTML = '<div class="account-empty"><p>No orders yet.</p><a class="btn" href="shop.html">Shop the shelf</a></div>';
      return;
    }
    box.innerHTML = '<ul class="order-list">' + orders.map(function (o) {
      var count = (o.items || []).reduce(function (n, item) { return n + Number(item.qty || 0); }, 0);
      var itemNames = (o.items || []).map(function (item) {
        return esc(item.name) + (item.variant ? " · " + esc(item.variant) : "") + " × " + String(item.qty || 1);
      }).join("<br>");
      return '<li class="order-row">' +
        '<div><p class="order-id">' + esc(o.id || "Order") + '<span class="order-badge">Demo</span></p><p class="order-meta">' + orderDate(o.date) + " · " + (count || 1) + " item" + (count === 1 ? "" : "s") + '</p></div>' +
        '<p class="order-total">' + esc(o.totalLabel || "") + '</p>' +
        '<div class="order-items">' + (itemNames || "Order details unavailable") + '</div>' +
      '</li>';
    }).join("") + "</ul>";
  }

  function prefillCheckout() {
    if (page !== "checkout" || !user) return;
    var email = $("#co-email");
    var first = $("#co-first");
    var last = $("#co-last");
    if (email && !email.value) email.value = user.email || "";
    var name = displayName(user).split(/\s+/).filter(Boolean);
    if (first && !first.value) first.value = name[0] || "";
    if (last && !last.value) last.value = name.slice(1).join(" ") || "";
  }

  function initAccountPage() {
    if (page !== "account") return;
    ready.then(function () {
      var loading = $("#account-loading");
      if (!user) {
        location.replace("signin.html?next=account.html");
        return;
      }
      if (loading) loading.hidden = true;
      var content = $("#account-content");
      if (content) content.hidden = false;
      $$("[data-account-first]").forEach(function (el) { el.textContent = firstName(user); });
      $$("[data-account-name]").forEach(function (el) { el.textContent = displayName(user) || firstName(user); });
      $$("[data-account-email]").forEach(function (el) { el.textContent = user.email || ""; });
      $$("[data-account-since]").forEach(function (el) { el.textContent = memberSince(user); });
      renderOrders();
    });
  }

  function bindSignIn() {
    var form = $("#signin-form");
    if (!form) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      clearMessage(form);
      var email = $("#signin-email");
      var password = $("#signin-password");
      if (!requireValue(email, validEmail, form, "Enter a valid email address.")) return;
      if (!requireValue(password, function (v) { return v.length > 0; }, form, "Enter your password.")) return;
      var button = form.querySelector('button[type="submit"]');
      setBusy(button, true, "Signing in…");
      client.auth.signInWithPassword({ email: email.value.trim(), password: password.value })
        .then(function (res) {
          if (res.error) throw res.error;
          location.href = safeNext("account.html");
        })
        .catch(function (err) {
          setMessage(form, errorMessage(err), "error");
          setBusy(button, false);
        });
    });
  }

  function bindSignUp() {
    var form = $("#signup-form");
    if (!form) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      clearMessage(form);
      var name = $("#signup-name");
      var email = $("#signup-email");
      var password = $("#signup-password");
      var confirm = $("#signup-confirm");
      if (!requireValue(name, function (v) { return v.trim().length > 1; }, form, "Enter your name.")) return;
      if (!requireValue(email, validEmail, form, "Enter a valid email address.")) return;
      if (!requireValue(password, function (v) { return v.length >= 8; }, form, "Use at least 8 characters for your password.")) return;
      if (!requireValue(confirm, function (v) { return v === password.value; }, form, "The two passwords do not match.")) return;
      var button = form.querySelector('button[type="submit"]');
      setBusy(button, true, "Creating account…");
      client.auth.signUp({
        email: email.value.trim(),
        password: password.value,
        options: {
          data: { full_name: name.value.trim() },
          emailRedirectTo: location.origin + "/account.html"
        }
      }).then(function (res) {
        if (res.error) throw res.error;
        if (res.data && res.data.session) {
          location.href = "account.html";
          return;
        }
        setMessage(
          form,
          'Account created. Check <strong>' + esc(email.value.trim()) + '</strong> for the confirmation link. It will open your account.',
          "success"
        );
        form.reset();
        setBusy(button, false);
      }).catch(function (err) {
        setMessage(form, errorMessage(err), "error");
        setBusy(button, false);
      });
    });
  }

  function bindForgot() {
    var form = $("#forgot-form");
    if (!form) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      clearMessage(form);
      var email = $("#forgot-email");
      if (!requireValue(email, validEmail, form, "Enter a valid email address.")) return;
      var button = form.querySelector('button[type="submit"]');
      setBusy(button, true, "Sending…");
      client.auth.resetPasswordForEmail(email.value.trim(), {
        redirectTo: location.origin + "/reset-password.html"
      }).then(function (res) {
        if (res.error) throw res.error;
        setMessage(
          form,
          'If an account exists for <strong>' + esc(email.value.trim()) + "</strong>, a reset link is on its way. Check your inbox and spam folder.",
          "success"
        );
        form.reset();
        setBusy(button, false);
      }).catch(function (err) {
        setMessage(form, errorMessage(err), "error");
        setBusy(button, false);
      });
    });
  }

  function bindReset() {
    var form = $("#reset-form");
    if (!form) return;
    var invalid = $("#reset-invalid");
    var canReset = false;
    function showForm(show) {
      form.hidden = !show;
      if (invalid) invalid.hidden = show;
    }
    showForm(false);
    client.auth.getSession().then(function (res) {
      canReset = !!(res.data && res.data.session);
      showForm(canReset);
    }).catch(function () { showForm(false); });
    client.auth.onAuthStateChange(function (event) {
      if (event === "PASSWORD_RECOVERY") {
        canReset = true;
        showForm(true);
      }
    });
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      clearMessage(form);
      var password = $("#reset-password");
      var confirm = $("#reset-confirm");
      if (!canReset) {
        setMessage(form, "This reset link is invalid or has expired. Request a new one.", "error");
        return;
      }
      if (!requireValue(password, function (v) { return v.length >= 8; }, form, "Use at least 8 characters for your password.")) return;
      if (!requireValue(confirm, function (v) { return v === password.value; }, form, "The two passwords do not match.")) return;
      var button = form.querySelector('button[type="submit"]');
      setBusy(button, true, "Updating…");
      client.auth.updateUser({ password: password.value })
        .then(function (res) {
          if (res.error) throw res.error;
          return client.auth.signOut();
        })
        .then(function () {
          form.reset();
          form.hidden = true;
          if (invalid) invalid.hidden = true;
          var success = $("#reset-success");
          if (success) {
            success.hidden = false;
            success.focus({ preventScroll: true });
          }
        })
        .catch(function (err) {
          setMessage(form, errorMessage(err), "error");
          setBusy(button, false);
        });
    });
  }

  function bindToggles() {
    document.addEventListener("click", function (event) {
      var button = event.target.closest("[data-toggle-password]");
      if (!button) return;
      var input = document.getElementById(button.getAttribute("data-toggle-password"));
      if (!input) return;
      var show = input.type === "password";
      input.type = show ? "text" : "password";
      button.textContent = show ? "Hide" : "Show";
      button.setAttribute("aria-pressed", String(show));
      button.setAttribute("aria-label", (show ? "Hide" : "Show") + " password");
    });
    document.addEventListener("click", function (event) {
      var signout = event.target.closest("[data-signout]");
      if (!signout) return;
      event.preventDefault();
      signout.disabled = true;
      client.auth.signOut().then(function () {
        location.href = "index.html";
      }).catch(function () {
        location.href = "index.html";
      });
    });
  }

  function init() {
    bindToggles();
    bindSignIn();
    bindSignUp();
    bindForgot();
    bindReset();

    document.addEventListener("chrome:ready", function () {
      updateAccountUI();
      prefillCheckout();
    });

    document.addEventListener("page:ready", function () {
      updateAccountUI();
      prefillCheckout();
    });

    document.addEventListener("input", function (event) {
      var input = event.target;
      if (!input.matches("input")) return;
      input.removeAttribute("aria-invalid");
      var form = input.closest("form");
      if (!form) return;
      var message = form.querySelector("[data-auth-message]");
      if (message && message.classList.contains("is-error")) {
        message.hidden = true;
        message.innerHTML = "";
        message.removeAttribute("role");
      }
    });

    client.auth.onAuthStateChange(function (event, session) {
      setUser(session ? session.user : null);
      if (event === "SIGNED_OUT" && page === "account") {
        location.replace("signin.html?next=account.html");
      }
      if (event === "PASSWORD_RECOVERY") {
        var form = $("#reset-form");
        var invalid = $("#reset-invalid");
        if (form) form.hidden = false;
        if (invalid) invalid.hidden = true;
      }
    });

    client.auth.getSession().then(function (res) {
      setUser(res.data && res.data.session ? res.data.session.user : null);
      prefillCheckout();
      if (!readyResolved) { readyResolved = true; resolveReady(user); }
    }).catch(function () {
      setUser(null);
      if (!readyResolved) { readyResolved = true; resolveReady(null); }
    }).finally(function () {
      initAccountPage();
    });

    updateAccountUI();
  }

  window.attendasAuth = {
    client: client,
    get user() { return user; },
    ready: ready,
    saveOrder: saveOrder
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();