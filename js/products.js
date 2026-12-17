/**
 * ============================================================================
 * MOUNTAIN THRIFTS — CENTRALIZED PRODUCT CATALOG
 * ============================================================================
 *
 * HOW TO MANAGE YOUR INVENTORY (BEGINNER GUIDE):
 *
 * 1. ADD A NEW PRODUCT:
 *    Copy one of the objects inside `window.PRODUCTS = [ ... ]`, paste it at
 *    the top or bottom of the array, give it a unique `id` (like "shirt-005"),
 *    and update its details.
 *
 * 2. CHANGE PRODUCT PRICE:
 *    Edit `price: 350` (use a plain number without the ₱ sign or commas).
 *
 * 3. REPLACE PHOTOGRAPHS:
 *    Put your real product images inside:
 *      - assets/images/products/shirts/
 *      - assets/images/products/hoodies/
 *      - assets/images/products/earrings/
 *    Then update the `images: [ ... ]` array with the exact file path(s).
 *    You can list multiple images (e.g. front view first, back view second).
 *
 * 4. CHANGE SIZES OR DESCRIPTIONS:
 *    Update `size: "Large"` and `description: "..."`.
 *
 * 5. UPDATE STOCK OR MARK A PRODUCT AS SOLD:
 *    - To make an item purchasable: set `status: "available"` and `stock: 1` (or higher).
 *    - To mark an item as sold out: set `status: "sold"` and `stock: 0`.
 *    Customers cannot add items to the cart if `status !== "available"` or `stock <= 0`.
 *
 * 6. REMOVE A PRODUCT:
 *    Delete its `{ ... },` block from the array below.
 *
 * IMPORTANT NOTE ON SAMPLES:
 * The entries below are clearly marked with `isSample: true` and use
 * placeholder images so you can test the storefront immediately. Replace them
 * with your real verified stock, brands, prices, and photos before launch.
 */

window.PRODUCTS = [
  // --------------------------------------------------------------------------
  // T-SHIRTS ("shirts")
  // --------------------------------------------------------------------------
  {
    id: "shirt-001",
    name: "Sample Graphic Streetwear Tee",
    category: "shirts",
    brand: "Unverified / Sample",
    price: 450,
    description:
      "Sample catalog entry showcasing front and back views. Replace with your verified vintage, graphic, or BAPE T-shirt inventory and real measurements.",
    size: "Large",
    condition: "Good (Thrifted)",
    images: [
      "assets/images/products/shirts/shirt-001-front.svg",
      "assets/images/products/shirts/shirt-001-back.svg"
    ],
    status: "available",
    stock: 1,
    featured: true,
    newArrival: true,
    isSample: true
  },
  {
    id: "shirt-002",
    name: "Sample Oversized Forest Tee",
    category: "shirts",
    brand: "",
    price: 380,
    description:
      "Sample heavyweight oversized tee listing. Edit description, garment condition, width/length measurements, and actual price in js/products.js.",
    size: "XL",
    condition: "Very Good",
    images: ["assets/images/products/shirts/shirt-002-front.svg"],
    status: "available",
    stock: 2,
    featured: true,
    newArrival: false,
    isSample: true
  },
  {
    id: "shirt-003",
    name: "Sample Plain Heavyweight White Tee",
    category: "shirts",
    brand: "",
    price: 290,
    description:
      "Sample everyday minimalist plain tee. Ideal for layering under hoodies or pairing with silver accessories.",
    size: "Medium",
    condition: "Like New",
    images: ["assets/images/products/shirts/shirt-003-front.svg"],
    status: "available",
    stock: 3,
    featured: false,
    newArrival: true,
    isSample: true
  },
  {
    id: "shirt-004",
    name: "Sample Vintage Wash Tee (Sold Demo)",
    category: "shirts",
    brand: "",
    price: 420,
    description:
      "Demonstration of a sold-out thrift item (`status: 'sold'`, `stock: 0`). Customers can inspect details but cannot add sold pieces to cart.",
    size: "Large",
    condition: "Vintage Fade",
    images: ["assets/images/products/shirts/shirt-004-front.svg"],
    status: "sold",
    stock: 0,
    featured: false,
    newArrival: false,
    isSample: true
  },

  // --------------------------------------------------------------------------
  // HOODIES ("hoodies")
  // --------------------------------------------------------------------------
  {
    id: "hoodie-001",
    name: "Sample Matte Black Streetwear Hoodie",
    category: "hoodies",
    brand: "",
    price: 850,
    description:
      "Sample heavyweight pullover hoodie with front and back photo slots. Replace with your actual hoodie photos, fabric weight, and pit-to-pit sizing.",
    size: "Large",
    condition: "Very Good",
    images: [
      "assets/images/products/hoodies/hoodie-001-front.svg",
      "assets/images/products/hoodies/hoodie-001-back.svg"
    ],
    status: "available",
    stock: 1,
    featured: true,
    newArrival: true,
    isSample: true
  },
  {
    id: "hoodie-002",
    name: "Sample Forest Zip-Up Hoodie",
    category: "hoodies",
    brand: "",
    price: 780,
    description:
      "Sample full-zip hoodie listing. Update with real zipper hardware notes, condition rating, and verified brand info if applicable.",
    size: "Medium",
    condition: "Good",
    images: ["assets/images/products/hoodies/hoodie-002-front.svg"],
    status: "available",
    stock: 1,
    featured: true,
    newArrival: false,
    isSample: true
  },
  {
    id: "hoodie-003",
    name: "Sample Vintage Sage Graphic Hoodie",
    category: "hoodies",
    brand: "",
    price: 720,
    description:
      "Sample washed vintage hoodie entry. Adjust price, size, and photos directly inside js/products.js.",
    size: "XL",
    condition: "Good (Vintage)",
    images: ["assets/images/products/hoodies/hoodie-003-front.svg"],
    status: "available",
    stock: 1,
    featured: false,
    newArrival: true,
    isSample: true
  },

  // --------------------------------------------------------------------------
  // EARRINGS ("earrings")
  // Note: Never represent Chrome Hearts-inspired pieces as authentic branded items.
  // --------------------------------------------------------------------------
  {
    id: "earring-001",
    name: "Sample Gothic Cross Drop Earrings (Inspired Style)",
    category: "earrings",
    brand: "Unbranded (Chrome Hearts-Inspired Aesthetic)",
    price: 260,
    description:
      "Sample silver-tone cross-design drop earrings inspired by gothic streetwear aesthetics. Clearly listed as unbranded accessory — never represented as authentic luxury designer hardware.",
    size: "One Size",
    condition: "Brand New",
    images: ["assets/images/products/earrings/earring-001-front.svg"],
    status: "available",
    stock: 4,
    featured: true,
    newArrival: true,
    isSample: true
  },
  {
    id: "earring-002",
    name: "Sample Chunky Silver Hoop Earrings",
    category: "earrings",
    brand: "Unbranded",
    price: 220,
    description:
      "Sample silver-finish hoop earrings for daily streetwear styling. Replace with close-up well-lit jewelry photos and clasp details.",
    size: "18mm Diameter",
    condition: "Brand New",
    images: ["assets/images/products/earrings/earring-002-front.svg"],
    status: "available",
    stock: 5,
    featured: false,
    newArrival: true,
    isSample: true
  },
  {
    id: "earring-003",
    name: "Sample Black & Silver Dagger Studs (Inspired Style)",
    category: "earrings",
    brand: "Unbranded (Alternative Gothic Style)",
    price: 280,
    description:
      "Sample black and silver alternative fashion earrings. Update material specs, finish details, and real stock count in js/products.js.",
    size: "One Size",
    condition: "Brand New",
    images: ["assets/images/products/earrings/earring-003-front.svg"],
    status: "available",
    stock: 3,
    featured: true,
    newArrival: false,
    isSample: true
  }
];

/**
 * Format numeric amount in Philippine Peso (₱)
 * @param {number} amount
 * @returns {string}
 */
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

/**
 * Determine whether a product can be purchased
 * @param {object} product
 * @returns {boolean}
 */
window.isProductPurchasable = function (product) {
  return Boolean(
    product &&
      product.status === "available" &&
      Number(product.stock) > 0
  );
};

/**
 * Find product by ID
 * @param {string} id
 * @returns {object|undefined}
 */
window.getProductById = function (id) {
  return (window.PRODUCTS || []).find((item) => item.id === id);
};

/**
 * Human-readable category label
 * @param {string} category
 * @returns {string}
 */
window.getCategoryLabel = function (category) {
  const map = {
    shirts: "T-Shirts",
    hoodies: "Hoodies",
    earrings: "Earrings"
  };
  return map[category] || category;
};
