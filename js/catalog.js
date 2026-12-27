(function () {
  "use strict";

  var fallback = (window.PRODUCTS_FALLBACK || window.PRODUCTS || []).slice();
  var cfg = window.ATTENDAS_AUTH_CONFIG || {};

  if (!cfg.url || !cfg.key || !window.supabase) {
    window.PRODUCTS = fallback;
    window.catalogReady = Promise.resolve(fallback);
    return;
  }

  var client = window.supabase.createClient(cfg.url, cfg.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });

  window.catalogReady = client
    .from("products")
    .select("*")
    .eq("active", true)
    .order("sort_order", { ascending: true })
    .then(function (res) {
      if (res.error || !res.data || !res.data.length) {
        window.PRODUCTS = fallback;
        return fallback;
      }
      var mapped = res.data.map(function (row) {
        return {
          slug: row.slug,
          code: row.code || "",
          name: row.name,
          category: row.category,
          price: row.price,
          compareAt: row.compare_at,
          image: row.image,
          tile: row.tile || "#58DCFF",
          tag: row.tag || null,
          isNew: !!row.is_new,
          blurb: row.blurb || "",
          description: row.description || "",
          details: Array.isArray(row.details) ? row.details : [],
          care: row.care || "",
          stock: typeof row.stock === "number" ? row.stock : 0,
          variants: {
            label: row.variant_label || "Option",
            options: Array.isArray(row.variant_options) && row.variant_options.length ? row.variant_options : ["Default"]
          }
        };
      });
      window.PRODUCTS = mapped;
      return mapped;
    })
    .catch(function () {
      window.PRODUCTS = fallback;
      return fallback;
    });
})();