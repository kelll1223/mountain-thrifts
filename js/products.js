/**
 * ============================================================================
 * MOUNTAIN THRIFTS — CENTRALIZED PRODUCT CATALOG & 20-SLOT ENGINE
 * ============================================================================
 *
 * HOW TO MANAGE YOUR INVENTORY:
 *
 * 1. OWNER ADMIN DASHBOARD:
 *    Click "Owner Admin" in the footer (or visit /#admin) to edit prices,
 *    available sizes, stock quantities, and availability status directly in
 *    your browser, then export the updated `js/products.js` for deployment.
 *
 * 2. DIRECT FILE EDITING:
 *    - Put your real product photos inside:
 *        - assets/images/products/shirts/
 *        - assets/images/products/hoodies/
 *        - assets/images/products/shorts/
 *        - assets/images/products/earrings/
 *    - Edit `window.DEFAULT_PRODUCTS` below. Each item supports:
 *        id, name, category, brand, price, images, imageAlts,
 *        availability ("available" | "sold" | "soon_to_stock"),
 *        stockQuantity (number or null), slotNumber (1..20),
 *        availableSizes (array of strings), size (display summary),
 *        condition, description, featured, newArrival.
 */

window.ADMIN_PRODUCTS_STORAGE_KEY = "mountain_thrifts_admin_products_v2";

window.DEFAULT_PRODUCTS = [
  // --------------------------------------------------------------------------
  // T-SHIRTS ("shirts") — Slots 1 to 6 Active; Slots 7 to 20 Soon to Stock
  // --------------------------------------------------------------------------
  {
    id: "shirt-001",
    name: "Black Graphic Tee — AAPE Blue Crossbones Print",
    category: "shirts",
    brand: "Print Shown — Confirm via Messenger",
    price: null, // Set numeric peso price, e.g. 450
    description:
      "Black short-sleeve crewneck graphic T-shirt featuring white AAPE BY *A BATHING APE lettering and blue crossbones ape emblem on the front. Available in Small, Medium, and Large.",
    availableSizes: ["Small", "Medium", "Large"],
    size: "Small, Medium, Large",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shirts/aape-blue-crossbones-black-tee-front.jpg"],
    imageAlts: [
      "Black AAPE by A Bathing Ape graphic T-shirt with white lettering and blue crossbones ape logo, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 1,
    featured: true,
    newArrival: true
  },
  {
    id: "shirt-002",
    name: "Black Graphic Tee — Blue Character Print",
    category: "shirts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Black short-sleeve crewneck graphic T-shirt with arched blue A BATHING APE lettering and cartoon mouse character illustration on the chest. Available in Small, Medium, and Large.",
    availableSizes: ["Small", "Medium", "Large"],
    size: "Small, Medium, Large",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shirts/bape-blue-character-black-tee-front.jpg"],
    imageAlts: [
      "Black A Bathing Ape graphic T-shirt with arched blue lettering and cartoon mouse character print, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 2,
    featured: true,
    newArrival: true
  },
  {
    id: "shirt-003",
    name: "Black Graphic Tee — Red & Blue Star Ape Print",
    category: "shirts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Black short-sleeve crewneck graphic T-shirt with arched white A BATHING APE lettering and red-and-blue star collage ape head print. Available in Small, Medium, and Large.",
    availableSizes: ["Small", "Medium", "Large"],
    size: "Small, Medium, Large",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shirts/bape-red-blue-stars-black-tee-front.jpg"],
    imageAlts: [
      "Black A Bathing Ape graphic T-shirt with arched white lettering and red and blue star-pattern ape head print, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 3,
    featured: true,
    newArrival: true
  },
  {
    id: "shirt-004",
    name: "Black Graphic Tee — Multicolor Graffiti Print",
    category: "shirts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Black short-sleeve crewneck graphic T-shirt featuring multicolor blue-to-yellow graffiti style A Bathing Ape lettering across the chest. Available in Small, Medium, and Large.",
    availableSizes: ["Small", "Medium", "Large"],
    size: "Small, Medium, Large",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shirts/bape-graffiti-gradient-black-tee-front.jpg"],
    imageAlts: [
      "Black A Bathing Ape graphic T-shirt with multicolor blue-to-yellow graffiti lettering across the chest, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 4,
    featured: true,
    newArrival: true
  },
  {
    id: "shirt-005",
    name: "Black Graphic Tee — White Ape & Red Ribbon Print",
    category: "shirts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Black short-sleeve crewneck graphic T-shirt with arched white A BATHING APE lettering, white ape head motif, and red swirl ribbon graphic. Available in Small, Medium, and Large.",
    availableSizes: ["Small", "Medium", "Large"],
    size: "Small, Medium, Large",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shirts/bape-red-ribbon-white-ape-black-tee-front.jpg"],
    imageAlts: [
      "Black A Bathing Ape graphic T-shirt with white ape head and red swirl ribbon graphic, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 5,
    featured: false,
    newArrival: true
  },
  {
    id: "shirt-006",
    name: "White All-Over Print Tee — Multicolor Collage",
    category: "shirts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "White short-sleeve crewneck T-shirt featuring an all-over multicolor BAPE typography and graphic collage print. Available in Small, Medium, and Large.",
    availableSizes: ["Small", "Medium", "Large"],
    size: "Small, Medium, Large",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shirts/bape-allover-collage-white-tee-front.jpg"],
    imageAlts: [
      "White A Bathing Ape all-over multicolor logo and typography collage print T-shirt, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 6,
    featured: false,
    newArrival: true
  },

  // --------------------------------------------------------------------------
  // SHORTS ("shorts") — Slots 1 to 10 Active (24-36 Waistline Freesize); Slots 11 to 20 Soon to Stock
  // --------------------------------------------------------------------------
  {
    id: "shorts-001",
    name: "Black Graphic Mesh Shorts — Script & Flaming 8-Ball Print",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Black athletic mesh drawstring shorts with all-over white streetwear script pattern and flaming 8-ball graphic. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/stussy-flaming-8ball-black-shorts-front.jpg"],
    imageAlts: [
      "Black drawstring mesh shorts with white streetwear script pattern and flaming 8-ball graphic, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 1,
    featured: true,
    newArrival: true
  },
  {
    id: "shorts-002",
    name: "White Graphic Mesh Shorts — Skull, Sneaker & 8-Ball Print",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "White drawstring mesh shorts featuring multicolor skull, high-top sneaker, pink flame, and 8-ball graphics. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/skull-sneaker-8ball-white-shorts-front.jpg"],
    imageAlts: [
      "White drawstring mesh shorts with skull, red sneaker, pink flame, and 8-ball print, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 2,
    featured: true,
    newArrival: true
  },
  {
    id: "shorts-003",
    name: "Black Basketball Mesh Shorts — BAPE Ape Head & Red Trim",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Black basketball-style drawstring mesh shorts with all-over white BAPE typography, ape head silhouette, and red camo hem trim. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/bape-ape-head-red-trim-black-shorts-front.jpg"],
    imageAlts: [
      "Black basketball mesh shorts with white BAPE print, ape head silhouette, and red camo hem trim, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 3,
    featured: true,
    newArrival: true
  },
  {
    id: "shorts-004",
    name: "Purple & Gold Basketball Shorts — Los Angeles Lakers Print",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Purple drawstring basketball mesh shorts with oversized Los Angeles Lakers emblem and black side trim. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/lakers-purple-gold-mesh-shorts-front.jpg"],
    imageAlts: [
      "Purple and gold Los Angeles Lakers basketball mesh drawstring shorts, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 4,
    featured: true,
    newArrival: true
  },
  {
    id: "shorts-005",
    name: "Blue Pinstripe Basketball Shorts — Orlando Magic Pink Trim",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Blue and white pinstripe basketball mesh shorts featuring Orlando Magic retro crest and bright pink side panels. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/magic-blue-pink-pinstripe-shorts-front.jpg"],
    imageAlts: [
      "Blue pinstripe Orlando Magic basketball shorts with pink side panels, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 5,
    featured: false,
    newArrival: true
  },
  {
    id: "shorts-006",
    name: "Green Basketball Mesh Shorts — Boston Celtics Print",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Forest green drawstring basketball mesh shorts featuring Boston lettering, Celtics crest, and swoosh graphic. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/celtics-green-mesh-shorts-front.jpg"],
    imageAlts: [
      "Green Boston Celtics basketball mesh drawstring shorts, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 6,
    featured: false,
    newArrival: true
  },
  {
    id: "shorts-007",
    name: "Black & White Paisley Mesh Shorts — Bandana Print",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Black athletic mesh drawstring shorts with crisp white bandana paisley pattern and white side piping. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/black-white-paisley-bandana-shorts-front.jpg"],
    imageAlts: [
      "Black and white bandana paisley print mesh drawstring shorts, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 7,
    featured: false,
    newArrival: true
  },
  {
    id: "shorts-008",
    name: "Black & Gold Basketball Shorts — Kobe Bryant Mamba Print",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Black, gold, and pink-trimmed drawstring basketball mesh shorts featuring Kobe Bryant tribute collage graphics. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/kobe-bryant-black-gold-pink-shorts-front.jpg"],
    imageAlts: [
      "Black, gold, and pink Kobe Bryant graphic basketball mesh shorts, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 8,
    featured: false,
    newArrival: true
  },
  {
    id: "shorts-009",
    name: "Black Mesh Athletic Shorts — Las Vegas Raiders #83 Waller",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Black and silver-trimmed athletic mesh drawstring shorts featuring Las Vegas Raiders #83 Waller graphics. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/raiders-83-waller-black-shorts-front.jpg"],
    imageAlts: [
      "Black Las Vegas Raiders #83 Waller athletic mesh drawstring shorts, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 9,
    featured: false,
    newArrival: true
  },
  {
    id: "shorts-010",
    name: "Maroon Mesh Athletic Shorts — DAVRAA Davao Eagles Print",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Maroon drawstring athletic mesh shorts featuring DAVRAA Davao Eagles graphic and eagle artwork. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/davraa-davao-eagles-maroon-shorts-front.jpg"],
    imageAlts: [
      "Maroon DAVRAA Davao Eagles athletic mesh drawstring shorts, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 10,
    featured: false,
    newArrival: true
  },
  {
    id: "shorts-011",
    name: "Black & Red Camo Mesh Shorts — A Bathing Ape x Undefeated",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Black athletic mesh drawstring shorts with red camo side/hem trim, flaming ape graphic, and A Bathing Ape Undefeated print. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/bape-undefeated-red-camo-black-shorts-front.jpg"],
    imageAlts: [
      "Black and red camo mesh drawstring shorts with flaming ape and Undefeated print, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 11,
    featured: false,
    newArrival: true
  },
  {
    id: "shorts-012",
    name: "Black & White Mesh Shorts — Las Vegas Raiders #83 Waller (Edition 2)",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Black drawstring athletic mesh shorts with crisp white side piping and Las Vegas Raiders #83 Waller print. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/raiders-83-waller-v2-black-shorts-front.jpg"],
    imageAlts: [
      "Black and white Las Vegas Raiders #83 Waller athletic mesh drawstring shorts, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 12,
    featured: false,
    newArrival: true
  },
  {
    id: "shorts-013",
    name: "Blue & Yellow Basketball Shorts — Pilipinas #33 Print",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Royal blue and yellow-trimmed basketball mesh drawstring shorts featuring Pilipinas #33 and Philippine flag motif. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/pilipinas-33-blue-yellow-shorts-front.jpg"],
    imageAlts: [
      "Blue and yellow Pilipinas #33 basketball mesh drawstring shorts, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 13,
    featured: false,
    newArrival: true
  },
  {
    id: "shorts-014",
    name: "Green & Yellow Mesh Shorts — La Salle Graphic Print",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Forest green and yellow-trimmed basketball mesh drawstring shorts with bold gothic La Salle lettering and crest emblem. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/lasalle-green-yellow-mesh-shorts-front.jpg"],
    imageAlts: [
      "Forest green and yellow La Salle basketball mesh drawstring shorts, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 14,
    featured: false,
    newArrival: true
  },
  {
    id: "shorts-015",
    name: "Split-Tone Monogram Mesh Shorts — Streetwear Character Print",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Two-tone charcoal and taupe monogram pattern mesh drawstring shorts with dual streetwear character graphics. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/monogram-split-characters-shorts-front.jpg"],
    imageAlts: [
      "Two-tone charcoal and taupe monogram mesh shorts with dual streetwear character graphics, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 15,
    featured: false,
    newArrival: true
  },
  {
    id: "shorts-016",
    name: "Black & Red Graphic Mesh Shorts — DBTK Fries Print",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Black, red, and cream wave graphic drawstring mesh shorts featuring DBTK and fries mascot artwork. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/dbtk-fries-black-red-shorts-front.jpg"],
    imageAlts: [
      "Black and red DBTK fries graphic drawstring mesh shorts, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 16,
    featured: false,
    newArrival: true
  },
  {
    id: "shorts-017",
    name: "Black, Red & Pink Trim Mesh Shorts — Chicago Bulls #23",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Black and red basketball mesh drawstring shorts with pink side panels and Chicago Bulls #23 championship collage graphic. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/bulls-23-chicago-pink-trim-shorts-front.jpg"],
    imageAlts: [
      "Black, red, and pink Chicago Bulls #23 graphic basketball mesh shorts, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 17,
    featured: false,
    newArrival: true
  },
  {
    id: "shorts-018",
    name: "Orange & Yellow Basketball Shorts — OKC Shai #2 Print",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Vibrant orange and yellow-trimmed basketball mesh drawstring shorts featuring OKC crest and Shai #2 Hardwood Classics print. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/okc-shai-2-orange-yellow-shorts-front.jpg"],
    imageAlts: [
      "Orange and yellow OKC Shai #2 basketball mesh drawstring shorts, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 18,
    featured: false,
    newArrival: true
  },
  {
    id: "shorts-019",
    name: "Blue & White Racing Mesh Shorts — Oreo Hoonigan Print",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Blue and white motorsport-inspired drawstring mesh shorts featuring Oreo, Hoonigan, Pennzoil, Ford, and Monster Energy graphics. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/oreo-hoonigan-blue-white-shorts-front.jpg"],
    imageAlts: [
      "Blue and white Oreo Hoonigan motorsport graphic mesh drawstring shorts, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 19,
    featured: false,
    newArrival: true
  },
  {
    id: "shorts-020",
    name: "Blue & White Paisley Mesh Shorts — Bandana Print",
    category: "shorts",
    brand: "Print Shown — Confirm via Messenger",
    price: null,
    description:
      "Royal blue and white bandana paisley pattern drawstring mesh shorts with crisp geometric side trim. Freesize fits 24-36 waistline.",
    availableSizes: ["Freesize (24-36 Waistline)"],
    size: "Freesize (24-36 Waistline)",
    condition: "Confirm via Messenger",
    images: ["assets/images/products/shorts/blue-white-paisley-bandana-shorts-front.jpg"],
    imageAlts: [
      "Blue and white bandana paisley print mesh drawstring shorts, front view"
    ],
    availability: "available",
    status: "available",
    stockQuantity: null,
    slotNumber: 20,
    featured: false,
    newArrival: true
  }

  // --------------------------------------------------------------------------
  // HOODIES ("hoodies") & EARRINGS ("earrings") — 20 "SOON TO STOCK" slots each.
  // --------------------------------------------------------------------------
];

window.CATALOG_STATE = {
  source: "default", // "default" | "supabase"
  loading: false,
  error: null,
  lastSyncedAt: null
};

/**
 * Assign the active catalog products array in memory.
 */
window.setCatalogProducts = function (list, source = "supabase") {
  window.PRODUCTS = Array.isArray(list) ? list : [];
  window.CATALOG_STATE.source = source;
  window.CATALOG_STATE.error = null;
  window.CATALOG_STATE.lastSyncedAt = new Date().toISOString();
  return window.PRODUCTS;
};

/**
 * Load initial products from DEFAULT_PRODUCTS.
 * Production storefronts overwrite this authoritatively from Supabase via syncCatalogFromSupabase().
 * localStorage overrides are NOT auto-loaded as live inventory; migrate them in /admin.html.
 */
window.loadActiveProducts = function () {
  window.PRODUCTS = JSON.parse(JSON.stringify(window.DEFAULT_PRODUCTS || []));
  window.CATALOG_STATE.source = "default";
  return window.PRODUCTS;
};

/**
 * Fetch published products and public store_settings from Supabase when configured.
 */
window.syncCatalogFromSupabase = async function () {
  if (!window.SupabaseClient?.isConfigured() || !window.SupabaseProducts) {
    window.CATALOG_STATE.source = "default";
    window.CATALOG_STATE.loading = false;
    window.CATALOG_STATE.error = null;
    return { ok: true, source: "default" };
  }

  window.CATALOG_STATE.loading = true;
  window.CATALOG_STATE.error = null;

  try {
    const [products, settings] = await Promise.all([
      window.SupabaseProducts.fetchPublishedProducts(),
      window.SupabaseProducts.fetchStoreSettings().catch(() => null)
    ]);

    if (settings) {
      window.SupabaseProducts.applyStoreSettingsToConfig(settings);
    }
    window.setCatalogProducts(products, "supabase");
    window.CATALOG_STATE.loading = false;
    return { ok: true, source: "supabase", count: products.length };
  } catch (err) {
    const message = err?.message || "Unable to connect to catalog database.";
    window.CATALOG_STATE.loading = false;
    window.CATALOG_STATE.error = message;
    return { ok: false, source: window.CATALOG_STATE.source, error: message };
  }
};

window.loadActiveProducts();

const DEFAULT_CATEGORIES = [
  {
    id: "shirts",
    name: "T-Shirts",
    tagline: "Graphic & Streetwear Tees",
    description: "Curated streetwear and vintage graphic tees.",
    image: "assets/images/categories/cat-shirts.svg",
    slots: 20
  },
  {
    id: "hoodies",
    name: "Hoodies",
    tagline: "Heavyweight & Pullover Drops",
    description: "Upcoming heavyweight pullover and zip-up hoodies.",
    image: "assets/images/categories/cat-hoodies.svg",
    slots: 20
  },
  {
    id: "shorts",
    name: "Shorts",
    tagline: "Streetwear & Mesh Shorts",
    description: "Curated streetwear and basketball mesh shorts in 24-36 waistline freesize.",
    image: "assets/images/categories/cat-shorts.svg",
    slots: 20
  },
  {
    id: "earrings",
    name: "Earrings",
    tagline: "Silver & Alternative Accents",
    description: "Upcoming silver-tone and alternative gothic accessories.",
    image: "assets/images/categories/cat-earrings.svg",
    slots: 20
  }
];

function padSlot(num) {
  return String(num).padStart(2, "0");
}

window.getCatalogCategories = function () {
  const configured = window.STORE_CONFIG?.catalog?.categories;
  if (Array.isArray(configured) && configured.length > 0) {
    return configured.map((c) => ({
      id: String(c.id || "").trim(),
      name: String(c.name || c.id || "Category"),
      tagline: String(c.tagline || ""),
      description: String(c.description || ""),
      image: String(c.image || ""),
      slots:
        Number.isFinite(Number(c.slots)) && Number(c.slots) > 0
          ? Math.floor(Number(c.slots))
          : window.getSlotsPerCategory()
    }));
  }
  return DEFAULT_CATEGORIES;
};

window.getSlotsPerCategory = function (categoryId) {
  const globalLimit = Number(window.STORE_CONFIG?.catalog?.slotsPerCategory);
  const fallback = Number.isFinite(globalLimit) && globalLimit > 0 ? Math.floor(globalLimit) : 20;

  if (categoryId) {
    const categories = window.STORE_CONFIG?.catalog?.categories;
    if (Array.isArray(categories)) {
      const found = categories.find((c) => c && c.id === categoryId);
      const catSlots = Number(found?.slots);
      if (Number.isFinite(catSlots) && catSlots > 0) {
        return Math.floor(catSlots);
      }
    }
  }
  return fallback;
};

window.getCategoryLabel = function (category) {
  const found = window.getCatalogCategories().find((c) => c.id === category);
  if (found) return found.name;
  const map = {
    shirts: "T-Shirts",
    hoodies: "Hoodies",
    shorts: "Shorts",
    earrings: "Earrings"
  };
  return map[category] || String(category || "Item");
};

window.getProductPrice = function (product) {
  if (!product || product.price === null || product.price === undefined || product.price === "") {
    return null;
  }
  const num = Number(product.price);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
};

window.formatPHP = function (amount) {
  const num = Number(amount) || 0;
  return (
    (window.STORE_CONFIG?.currencySymbol || "₱") +
    num.toLocaleString("en-PH", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    })
  );
};

window.formatProductPrice = function (price) {
  if (price === null || price === undefined || price === "") {
    return "Price TBD";
  }
  const num = Number(price);
  if (!Number.isFinite(num) || num < 0) return "Price TBD";
  return window.formatPHP(num);
};

window.normalizeProduct = function (raw) {
  if (!raw || typeof raw !== "object" || !raw.id || !raw.category) return null;

  const images = Array.isArray(raw.images)
    ? raw.images.filter((src) => typeof src === "string" && src.trim().length > 0)
    : [];

  const rawAvailability = String(raw.availability || raw.status || "").trim().toLowerCase();
  let availability = "soon_to_stock";
  if (rawAvailability === "available") {
    availability = "available";
  } else if (rawAvailability === "sold" || rawAvailability === "sold_out") {
    availability = "sold";
  }

  const rawStock = raw.stockQuantity !== undefined ? raw.stockQuantity : raw.stock;
  let stockQuantity = null;
  if (rawStock !== null && rawStock !== undefined && rawStock !== "") {
    const parsedStock = Number(rawStock);
    stockQuantity = Number.isFinite(parsedStock) ? Math.max(0, Math.floor(parsedStock)) : 0;
  }

  if (availability === "available" && stockQuantity === 0) {
    availability = "sold";
  }
  if (availability === "available" && images.length === 0) {
    availability = "soon_to_stock";
  }

  const rawSlot = Number(raw.slotNumber);
  const slotNumber = Number.isFinite(rawSlot) && rawSlot >= 1 ? Math.floor(rawSlot) : null;

  let availableSizes = [];
  if (Array.isArray(raw.availableSizes)) {
    availableSizes = raw.availableSizes
      .map((s) => String(s || "").trim())
      .filter(Boolean);
  } else if (typeof raw.size === "string" && raw.size.trim()) {
    availableSizes = raw.size
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const sizeDisplay =
    availableSizes.length > 0 ? availableSizes.join(", ") : String(raw.size || "").trim();

  const imageAlts = Array.isArray(raw.imageAlts) ? raw.imageAlts : [];
  const name = String(raw.name || `Mountain Thrifts ${window.getCategoryLabel(raw.category)}`).trim();

  return {
    id: String(raw.id).trim(),
    name,
    category: String(raw.category).trim(),
    brand: String(raw.brand || "").trim(),
    price: window.getProductPrice(raw),
    images,
    imageAlts: images.map((_, idx) =>
      String(imageAlts[idx] || `${name}${images.length > 1 ? ` — view ${idx + 1}` : ""}`)
    ),
    availability,
    status: availability,
    stockQuantity,
    stock: stockQuantity,
    slotNumber,
    availableSizes,
    size: sizeDisplay,
    condition: String(raw.condition || "").trim(),
    description: String(raw.description || "").trim(),
    featured: Boolean(raw.featured),
    newArrival: Boolean(raw.newArrival),
    isPublished: raw.isPublished !== undefined ? Boolean(raw.isPublished) : raw.is_published !== false,
    updatedAt: raw.updatedAt || raw.updated_at || null,
    isSlotPlaceholder: Boolean(raw.isSlotPlaceholder)
  };
};

window.getMaxOrderQuantity = function (product) {
  if (!product || product.isSlotPlaceholder || product.availability !== "available") {
    return 0;
  }
  if (typeof product.stockQuantity === "number") {
    return Math.max(0, Math.floor(product.stockQuantity));
  }
  const fallbackCap = Number(window.STORE_CONFIG?.catalog?.defaultMaxOrderQty);
  return Number.isFinite(fallbackCap) && fallbackCap > 0 ? Math.floor(fallbackCap) : 5;
};

window.isProductPurchasable = function (product) {
  if (!product || product.isSlotPlaceholder) return false;
  const normalized = window.normalizeProduct(product);
  if (!normalized) return false;
  return (
    normalized.availability === "available" &&
    normalized.images.length > 0 &&
    window.getMaxOrderQuantity(normalized) > 0
  );
};

function createSoonToStockSlot(categoryId, slotNumber) {
  const catLabel = window.getCategoryLabel(categoryId);
  const slotPadded = padSlot(slotNumber);
  return {
    id: `${categoryId}-slot-${slotPadded}`,
    name: `Upcoming ${catLabel} — Slot ${slotPadded}`,
    category: categoryId,
    brand: "",
    price: null,
    images: [],
    imageAlts: [],
    availability: "soon_to_stock",
    status: "soon_to_stock",
    stockQuantity: 0,
    stock: 0,
    slotNumber,
    availableSizes: [],
    size: "",
    condition: "",
    description:
      "Soon to stock. New verified piece will be added to this catalog slot soon.",
    featured: false,
    newArrival: false,
    isSlotPlaceholder: true
  };
}

window.getCategorySlots = function (categoryId) {
  const totalSlots = window.getSlotsPerCategory(categoryId);
  const slots = new Array(totalSlots).fill(null);

  const realItems = (window.PRODUCTS || [])
    .map(window.normalizeProduct)
    .filter((p) => p && p.category === categoryId && p.isPublished !== false);

  const unplaced = [];
  realItems.forEach((item) => {
    if (
      item.slotNumber &&
      item.slotNumber >= 1 &&
      item.slotNumber <= totalSlots &&
      !slots[item.slotNumber - 1]
    ) {
      slots[item.slotNumber - 1] = item;
    } else {
      unplaced.push(item);
    }
  });

  unplaced.forEach((item) => {
    const emptyIdx = slots.findIndex((s) => s === null);
    if (emptyIdx !== -1) {
      slots[emptyIdx] = { ...item, slotNumber: emptyIdx + 1 };
    }
  });

  return slots.map((entry, idx) => entry || createSoonToStockSlot(categoryId, idx + 1));
};

window.getAllCatalogSlots = function () {
  return window.getCatalogCategories().flatMap((cat) => window.getCategorySlots(cat.id));
};

window.getAvailableProducts = function (categoryId) {
  const list = categoryId ? window.getCategorySlots(categoryId) : window.getAllCatalogSlots();
  return list.filter((item) => window.isProductPurchasable(item));
};

window.getCategoryStats = function (categoryId) {
  const slots = window.getCategorySlots(categoryId);
  let availableCount = 0;
  let soonToStockCount = 0;
  let soldCount = 0;

  slots.forEach((item) => {
    if (window.isProductPurchasable(item)) {
      availableCount += 1;
    } else if (item.availability === "sold") {
      soldCount += 1;
    } else {
      soonToStockCount += 1;
    }
  });

  return {
    totalSlots: slots.length,
    availableCount,
    soonToStockCount,
    soldCount
  };
};

window.getProductById = function (id) {
  if (!id) return undefined;
  const raw = (window.PRODUCTS || []).find((item) => item && item.id === id);
  return raw ? window.normalizeProduct(raw) || undefined : undefined;
};
