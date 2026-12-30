/**
 * ============================================================================
 * TALAHEAVEN-FITS 2.1 — SUPABASE PRODUCTS, SETTINGS & REALTIME SERVICE
 * ============================================================================
 */

window.SupabaseProducts = (function () {
  let realtimeChannel = null;

  function getClientOrThrow() {
    const client = window.SupabaseClient?.getClient();
    if (!client) {
      throw new Error(
        window.SupabaseClient?.getConfigStatus().reason ||
          "Supabase is not configured."
      );
    }
    return client;
  }

  function dbRowToProduct(row) {
    if (!row || !row.id) return null;
    const sizes = Array.isArray(row.available_sizes)
      ? row.available_sizes.map((s) => String(s || "").trim()).filter(Boolean)
      : [];
    const images = Array.isArray(row.images)
      ? row.images.map((u) => String(u || "").trim()).filter(Boolean)
      : [];
    const imageAlts = Array.isArray(row.image_alts)
      ? row.image_alts.map((a) => String(a || "").trim())
      : [];

    const price =
      row.price === null || row.price === undefined || row.price === ""
        ? null
        : Number(row.price);
    const stockQuantity =
      row.stock_quantity === null ||
      row.stock_quantity === undefined ||
      row.stock_quantity === ""
        ? null
        : Math.max(0, Math.floor(Number(row.stock_quantity)));

    return {
      id: String(row.id).trim(),
      name: String(row.name || "").trim(),
      category: String(row.category || "shirts").trim(),
      brand: String(row.brand || "").trim(),
      price: Number.isFinite(price) ? price : null,
      description: String(row.description || "").trim(),
      availableSizes: sizes,
      size: sizes.join(", "),
      condition: String(row.condition || "").trim(),
      images,
      imageAlts: images.map((_, i) => imageAlts[i] || `${row.name || row.id} view ${i + 1}`),
      availability: String(row.availability || "soon_to_stock").trim(),
      status: String(row.availability || "soon_to_stock").trim(),
      stockQuantity: Number.isFinite(stockQuantity) ? stockQuantity : null,
      stock: Number.isFinite(stockQuantity) ? stockQuantity : null,
      slotNumber: row.slot_number ? Math.floor(Number(row.slot_number)) : null,
      featured: Boolean(row.featured),
      newArrival: Boolean(row.new_arrival),
      isPublished: row.is_published !== false,
      createdAt: row.created_at || null,
      updatedAt: row.updated_at || null
    };
  }

  function productToDbRow(product) {
    const sizes = Array.isArray(product.availableSizes)
      ? product.availableSizes.map((s) => String(s || "").trim()).filter(Boolean)
      : typeof product.size === "string" && product.size.trim()
      ? product.size.split(",").map((s) => s.trim()).filter(Boolean)
      : [];

    const images = Array.isArray(product.images)
      ? product.images.map((u) => String(u || "").trim()).filter(Boolean)
      : [];

    const imageAlts = Array.isArray(product.imageAlts)
      ? images.map((_, i) => String(product.imageAlts[i] || `${product.name || product.id} view ${i + 1}`).trim())
      : images.map((_, i) => `${product.name || product.id} view ${i + 1}`);

    const rawPrice = product.price;
    const price =
      rawPrice === null || rawPrice === undefined || rawPrice === ""
        ? null
        : Number.isFinite(Number(rawPrice)) && Number(rawPrice) >= 0
        ? Number(rawPrice)
        : null;

    const rawStock =
      product.stockQuantity !== undefined ? product.stockQuantity : product.stock;
    const stockQuantity =
      rawStock === null || rawStock === undefined || rawStock === ""
        ? null
        : Number.isFinite(Number(rawStock)) && Number(rawStock) >= 0
        ? Math.floor(Number(rawStock))
        : null;

    let availability = String(product.availability || product.status || "soon_to_stock").trim();
    if (!["available", "sold", "soon_to_stock"].includes(availability)) {
      availability = "soon_to_stock";
    }
    if (availability === "available" && stockQuantity === 0) {
      availability = "sold";
    }

    const slotNumber =
      product.slotNumber === null || product.slotNumber === undefined || product.slotNumber === ""
        ? null
        : Math.max(1, Math.floor(Number(product.slotNumber)));

    return {
      id: String(product.id || "").trim(),
      name: String(product.name || "").trim(),
      category: String(product.category || "shirts").trim(),
      brand: String(product.brand || "").trim(),
      price,
      description: String(product.description || "").trim(),
      available_sizes: sizes,
      condition: String(product.condition || "").trim(),
      images,
      image_alts: imageAlts,
      availability,
      stock_quantity: stockQuantity,
      slot_number: slotNumber,
      featured: Boolean(product.featured),
      new_arrival: Boolean(product.newArrival),
      is_published: product.isPublished !== false
    };
  }

  async function fetchPublishedProducts() {
    const client = getClientOrThrow();
    const { data, error } = await client
      .from("products")
      .select("*")
      .eq("is_published", true)
      .order("category", { ascending: true })
      .order("slot_number", { ascending: true, nullsFirst: false })
      .order("id", { ascending: true });

    if (error) throw new Error(error.message || "Failed to load products.");
    return (data || []).map(dbRowToProduct).filter(Boolean);
  }

  async function fetchAllProductsAdmin() {
    const client = getClientOrThrow();
    const { data, error } = await client
      .from("products")
      .select("*")
      .order("category", { ascending: true })
      .order("slot_number", { ascending: true, nullsFirst: false })
      .order("id", { ascending: true });

    if (error) throw new Error(error.message || "Failed to load admin inventory.");
    return (data || []).map(dbRowToProduct).filter(Boolean);
  }

  async function upsertProduct(product) {
    const client = getClientOrThrow();
    const row = productToDbRow(product);
    const { data, error } = await client
      .from("products")
      .upsert(row, { onConflict: "id" })
      .select()
      .single();

    if (error) throw new Error(error.message || "Failed to save product.");
    return dbRowToProduct(data);
  }

  async function upsertProductsBatch(products, options = {}) {
    const client = getClientOrThrow();
    const rows = (products || []).map(productToDbRow).filter((r) => r.id && r.name);
    if (rows.length === 0) return [];
    const { data, error } = await client
      .from("products")
      .upsert(rows, {
        onConflict: "id",
        ignoreDuplicates: Boolean(options.ignoreDuplicates)
      })
      .select();

    if (error) throw new Error(error.message || "Failed to import products.");
    return (data || []).map(dbRowToProduct).filter(Boolean);
  }

  async function deleteProduct(productId) {
    const client = getClientOrThrow();
    const { error } = await client.from("products").delete().eq("id", productId);
    if (error) throw new Error(error.message || "Failed to delete product.");
    return true;
  }

  async function fetchStoreSettings() {
    const client = getClientOrThrow();
    const { data, error } = await client
      .from("store_settings")
      .select("*")
      .eq("id", "default")
      .maybeSingle();

    if (error) throw new Error(error.message || "Failed to load store settings.");
    return data || null;
  }

  function applyStoreSettingsToConfig(row) {
    if (!row || !window.STORE_CONFIG) return window.STORE_CONFIG;
    const cfg = window.STORE_CONFIG;

    const normalizeBrand = (val) =>
      String(val || "")
        .replace(/MOUNTAIN THRIFTS/g, "TALAHEAVEN-FITS")
        .replace(/Mountain Thrifts/gi, "Talaheaven-Fits");

    if (row.business_name) cfg.businessName = normalizeBrand(row.business_name);
    if (row.slogan) cfg.slogan = row.slogan;
    if (row.owner_reseller) cfg.ownerReseller = row.owner_reseller;
    if (row.operating_base) cfg.operatingBase = row.operating_base;
    if (typeof row.messenger_url === "string") cfg.messengerUrl = row.messenger_url;
    if (typeof row.instagram_url === "string") cfg.instagramUrl = row.instagram_url;
    if (typeof row.contact_email === "string") cfg.contactEmail = row.contact_email;
    if (typeof row.contact_phone === "string") cfg.contactPhone = row.contact_phone;
    if (row.about_summary) cfg.aboutSummary = normalizeBrand(row.about_summary);
    if (typeof row.about_note === "string") cfg.aboutNote = normalizeBrand(row.about_note);

    cfg.gcash = {
      ...cfg.gcash,
      enabled: Boolean(row.gcash_enabled),
      accountName: row.gcash_account_name || "",
      accountNumber: row.gcash_account_number || "",
      qrImage: row.gcash_qr_image || cfg.gcash?.qrImage || "",
      instructions: row.gcash_instructions || cfg.gcash?.instructions || ""
    };

    if (row.meetup_config && typeof row.meetup_config === "object" && Object.keys(row.meetup_config).length > 0) {
      const mc = JSON.parse(normalizeBrand(JSON.stringify(row.meetup_config)));
      cfg.fulfillment.meetup = { ...cfg.fulfillment.meetup, ...mc };
    }
    if (row.delivery_config && typeof row.delivery_config === "object" && Object.keys(row.delivery_config).length > 0) {
      const dc = JSON.parse(normalizeBrand(JSON.stringify(row.delivery_config)));
      cfg.fulfillment.delivery = { ...cfg.fulfillment.delivery, ...dc };
    }
    if (row.catalog_config && typeof row.catalog_config === "object" && Object.keys(row.catalog_config).length > 0) {
      const mergedSlots = Number(row.catalog_config.slotsPerCategory);
      cfg.catalog = { ...cfg.catalog, ...row.catalog_config };
      if (Number.isFinite(mergedSlots) && mergedSlots > 0 && Array.isArray(cfg.catalog.categories)) {
        cfg.catalog.categories = cfg.catalog.categories.map((c) => ({
          ...c,
          slots: Math.floor(mergedSlots)
        }));
      }
    }

    return cfg;
  }

  async function saveStoreSettings(payload) {
    const client = getClientOrThrow();
    const row = {
      id: "default",
      business_name: payload.business_name ?? window.STORE_CONFIG.businessName,
      slogan: payload.slogan ?? window.STORE_CONFIG.slogan,
      owner_reseller: payload.owner_reseller ?? window.STORE_CONFIG.ownerReseller,
      operating_base: payload.operating_base ?? window.STORE_CONFIG.operatingBase,
      messenger_url: String(payload.messenger_url ?? "").trim(),
      instagram_url: String(payload.instagram_url ?? "").trim(),
      contact_email: String(payload.contact_email ?? "").trim(),
      contact_phone: String(payload.contact_phone ?? "").trim(),
      about_summary: String(payload.about_summary ?? "").trim(),
      about_note: String(payload.about_note ?? "").trim(),
      gcash_enabled: Boolean(payload.gcash_enabled),
      gcash_account_name: String(payload.gcash_account_name ?? "").trim(),
      gcash_account_number: String(payload.gcash_account_number ?? "").trim(),
      gcash_qr_image: String(payload.gcash_qr_image ?? "").trim(),
      gcash_instructions: String(payload.gcash_instructions ?? "").trim(),
      meetup_config: payload.meetup_config || window.STORE_CONFIG.fulfillment.meetup,
      delivery_config: payload.delivery_config || window.STORE_CONFIG.fulfillment.delivery,
      catalog_config: payload.catalog_config || window.STORE_CONFIG.catalog
    };

    const { data, error } = await client
      .from("store_settings")
      .upsert(row, { onConflict: "id" })
      .select()
      .single();

    if (error) throw new Error(error.message || "Failed to save store settings.");
    applyStoreSettingsToConfig(data);
    return data;
  }

  function subscribeToRealtime({ onProductsChange, onSettingsChange } = {}) {
    const client = window.SupabaseClient?.getClient();
    if (!client) return null;

    if (realtimeChannel) {
      client.removeChannel(realtimeChannel);
      realtimeChannel = null;
    }

    realtimeChannel = client
      .channel("mountain-thrifts-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        (payload) => {
          if (typeof onProductsChange === "function") onProductsChange(payload);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "store_settings" },
        (payload) => {
          if (typeof onSettingsChange === "function") onSettingsChange(payload);
        }
      )
      .subscribe();

    return realtimeChannel;
  }

  async function fetchAllOrdersAdmin() {
    const client = getClientOrThrow();
    const { data, error } = await client
      .from("orders")
      .select("*, order_items(*)")
      .order("created_at", { ascending: false });
    if (error) {
      throw new Error(error.message || "Failed to load orders from Supabase.");
    }
    return Array.isArray(data) ? data : [];
  }

  async function updateOrderAdmin(orderId, updates) {
    const client = getClientOrThrow();
    if (!orderId) throw new Error("Missing order ID.");
    const allowed = {};
    if (updates.order_status !== undefined) allowed.order_status = updates.order_status;
    if (updates.payment_status !== undefined) allowed.payment_status = updates.payment_status;
    if (updates.delivery_fee !== undefined) allowed.delivery_fee = updates.delivery_fee;
    if (updates.delivery_fee_pending !== undefined) {
      allowed.delivery_fee_pending = Boolean(updates.delivery_fee_pending);
    }
    if (updates.total !== undefined) allowed.total = Number(updates.total);

    const { data, error } = await client
      .from("orders")
      .update(allowed)
      .eq("id", orderId)
      .select("*, order_items(*)")
      .single();
    if (error) {
      throw new Error(error.message || "Failed to update order.");
    }
    return data;
  }

  function unsubscribeRealtime() {
    const client = window.SupabaseClient?.getClient();
    if (client && realtimeChannel) {
      client.removeChannel(realtimeChannel);
      realtimeChannel = null;
    }
  }

  return {
    dbRowToProduct,
    productToDbRow,
    fetchPublishedProducts,
    fetchAllProductsAdmin,
    upsertProduct,
    upsertProductsBatch,
    deleteProduct,
    fetchStoreSettings,
    applyStoreSettingsToConfig,
    saveStoreSettings,
    fetchAllOrdersAdmin,
    updateOrderAdmin,
    subscribeToRealtime,
    unsubscribeRealtime
  };
})();
