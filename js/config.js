/**
 * ============================================================================
 * MOUNTAIN THRIFTS — CENTRALIZED STORE CONFIGURATION
 * ============================================================================
 * Edit this file to update your Messenger link, Instagram, GCash details,
 * Local Meet-up locations (Bay, Los Baños, Calauan, etc.), Delivery rules,
 * Pickup rules, and Cash payment availability.
 *
 * IMPORTANT:
 * - Replace placeholder values below with your real business details before
 *   promoting your live site.
 * - Never expose private home addresses or banking PINs/OTPs/passwords here.
 */

window.STORE_CONFIG = {
  businessName: "MOUNTAIN THRIFTS",
  slogan: "WEAR THE CULTURE.",
  ownerReseller: "KelOnSocials969",
  currencySymbol: "₱",
  operatingBase: "Bay, Laguna, Philippines",

  // --------------------------------------------------------------------------
  // 1. SOCIAL & CONTACT LINKS
  // --------------------------------------------------------------------------
  // Replace "YOUR_FACEBOOK_MESSENGER_LINK" with your real link, e.g.:
  // "https://m.me/yourpageusername"
  messengerUrl: "YOUR_FACEBOOK_MESSENGER_LINK",
  instagramUrl: "", // Example: "https://instagram.com/yourhandle"
  contactEmail: "", // Optional: "mountainthrifts@example.com"
  contactPhone: "", // Optional: "09XX XXX XXXX"

  // --------------------------------------------------------------------------
  // 1B. CATALOG & 20-SLOT DISPLAY CONFIGURATION
  // --------------------------------------------------------------------------
  catalog: {
    slotsPerCategory: 20, // Change this single value to resize all categories (e.g. 20 -> 30)
    defaultMaxOrderQty: 5, // Safe UI quantity cap when exact stockQuantity is null (seller-confirmed via Messenger)
    categories: [
      {
        id: "shirts",
        name: "T-Shirts",
        tagline: "Graphic & Streetwear Tees",
        description: "Curated streetwear and vintage graphic tees available for guest checkout.",
        image: "assets/images/categories/cat-shirts.svg",
        slots: 20
      },
      {
        id: "hoodies",
        name: "Hoodies",
        tagline: "Heavyweight & Pullover Drops",
        description: "Upcoming heavyweight pullover and zip-up hoodies. Restocking soon.",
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
        description: "Upcoming silver-tone and alternative gothic accessories. Restocking soon.",
        image: "assets/images/categories/cat-earrings.svg",
        slots: 20
      }
    ]
  },

  // --------------------------------------------------------------------------
  // 2. STOREFRONT COPY (EDITABLE)
  // --------------------------------------------------------------------------
  aboutSummary:
    "Mountain Thrifts is an independent online streetwear, vintage thrift, and fashion accessory storefront operating around Bay, Laguna. Every piece is curated for Filipino streetwear enthusiasts, thrift shoppers, and accessory collectors.",
  // Optional owner announcement shown on the About page when non-empty.
  aboutNote: "",

  // --------------------------------------------------------------------------
  // 3. PAYMENT CONFIGURATION
  // --------------------------------------------------------------------------
  gcash: {
    enabled: false,
    // Leave blank until you enter your official GCash recipient name & number.
    accountName: "",
    accountNumber: "",
    // Upload your real GCash QR image to assets/images/payment/ and update the path below:
    qrImage: "assets/images/payment/gcash-qr-placeholder.svg",
    instructions:
      "GCash payments are arranged directly through Mountain Thrifts on Facebook Messenger after submitting your order."
  },

  // --------------------------------------------------------------------------
  // 4. FULFILLMENT & LAGUNA MEET-UP SYSTEM
  // --------------------------------------------------------------------------
  fulfillment: {
    // OPTION A: LOCAL MEET-UP
    meetup: {
      enabled: true,
      fee: 0,
      cashEnabled: true, // Allow "Cash upon Meet-up"
      scheduleNotice:
        "Your preferred meetup schedule will be confirmed by Mountain Thrifts through Messenger.",
      municipalities: [
        {
          id: "bay-laguna",
          name: "Bay, Laguna",
          enabled: true,
          locations: [
            {
              id: "bay-point-1",
              name: "Bay, Laguna Public Meet-up Point",
              exactLocation:
                "Public, well-lit landmark in Bay, Laguna — exact spot confirmed via Messenger",
              availableDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
              timeSlots: [
                "10:00 AM - 12:00 PM",
                "2:00 PM - 4:00 PM",
                "4:00 PM - 6:00 PM"
              ],
              instructions:
                "Please wait for seller confirmation on Messenger before heading to the meet-up point.",
              available: true
            }
          ]
        }
      ]
    },

    // OPTION B: LOCAL DELIVERY (BAY, LAGUNA BARANGAYS ONLY)
    delivery: {
      enabled: true,
      // Set a number (e.g. 80) if you have a fixed delivery fee, or keep null
      // so customers see "To be confirmed by seller through Messenger".
      fee: null,
      cashOnDeliveryEnabled: true, // Cash on Delivery enabled for website checkout
      deliveryMunicipalities: [
        "Bitin, Bay, Laguna",
        "Calo, Bay, Laguna",
        "Dila, Bay, Laguna",
        "Maitim, Bay, Laguna",
        "Masaya, Bay, Laguna",
        "Paciano Rizal, Bay, Laguna",
        "Puypuy, Bay, Laguna",
        "San Agustin (Poblacion), Bay, Laguna",
        "San Antonio, Bay, Laguna",
        "San Isidro, Bay, Laguna",
        "San Nicolas (Poblacion), Bay, Laguna",
        "Santa Cruz, Bay, Laguna",
        "Santo Domingo, Bay, Laguna",
        "Tagumpay, Bay, Laguna",
        "Tranca, Bay, Laguna"
      ],
      instructions:
        "Local delivery serves Bay, Laguna barangays only. Delivery schedule and exact rider fee (if applicable) will be confirmed by Mountain Thrifts through Messenger before dispatch."
    },

    // OPTION C: SELLER-APPROVED PICKUP (DISABLED — MEET-UP & DELIVERY ONLY)
    pickup: {
      enabled: false,
      fee: 0,
      cashOnPickupEnabled: false,
      pickupPointNote: "",
      instructions: ""
    }
  },

  // --------------------------------------------------------------------------
  // 5. SUPABASE CONNECTION (PUBLIC BROWSER CONFIG ONLY)
  // --------------------------------------------------------------------------
  // Paste your Supabase Project URL and Publishable key (`sb_publishable_...`
  // or legacy `anon` public key) here. NEVER put a `service_role` or
  // `sb_secret_` key in this file.
  supabase: {
    url: "https://hatguthszwtyuckvvdcv.supabase.co",
    publishableKey: "sb_publishable_eWH2-BFI_5PD6qdCZ_LiyA_mgQQyVdb",
    storageBucket: "product-images"
  }
};

// Kept strictly as constants for the one-time localStorage → Supabase migration utility in admin.html
window.ADMIN_CONFIG_STORAGE_KEY = "mountain_thrifts_admin_config_v1";
window.DEFAULT_STORE_CONFIG = JSON.parse(JSON.stringify(window.STORE_CONFIG));

window.loadActiveStoreConfig = function () {
  window.STORE_CONFIG = JSON.parse(JSON.stringify(window.DEFAULT_STORE_CONFIG));
  return window.STORE_CONFIG;
};

window.loadActiveStoreConfig();
