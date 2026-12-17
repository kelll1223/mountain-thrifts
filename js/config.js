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
  // 2. STOREFRONT COPY (EDITABLE)
  // --------------------------------------------------------------------------
  aboutSummary:
    "Mountain Thrifts is an independent online streetwear, vintage thrift, and fashion accessory storefront operating around Bay, Laguna. Every piece is curated for Filipino streetwear enthusiasts, thrift shoppers, and accessory collectors.",
  aboutNote:
    "[Owner Note: You can customize this introduction anytime in js/config.js without touching the HTML layout.]",

  // --------------------------------------------------------------------------
  // 3. PAYMENT CONFIGURATION
  // --------------------------------------------------------------------------
  gcash: {
    enabled: true,
    // Leave blank until you enter your official GCash recipient name & number.
    accountName: "",
    accountNumber: "",
    // Upload your real GCash QR image to assets/images/payment/ and update the path below:
    qrImage: "assets/images/payment/gcash-qr-placeholder.svg",
    instructions:
      "Please send your payment to the official GCash account shown below. Include your order reference when sending payment. Send your payment receipt or screenshot through Messenger for verification."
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
              name: "Bay Public Meet-up Point (Configurable)",
              exactLocation:
                "[Owner to set exact public, well-lit landmark in Bay, Laguna — confirmed via Messenger]",
              availableDays: ["Monday", "Wednesday", "Friday", "Saturday"],
              timeSlots: [
                "10:00 AM - 12:00 PM",
                "2:00 PM - 4:00 PM",
                "4:00 PM - 6:00 PM"
              ],
              instructions:
                "Please wait for seller confirmation on Messenger before heading to the meet-up point.",
              available: true
            },
            {
              id: "bay-point-2",
              name: "Bay Secondary Meet-up Point (Unavailable Example)",
              exactLocation:
                "[Disabled sample slot — enable or replace in js/config.js]",
              availableDays: ["Sunday"],
              timeSlots: ["1:00 PM - 3:00 PM"],
              instructions:
                "Currently unavailable. Please select another public meet-up location.",
              available: false
            }
          ]
        },
        {
          id: "los-banos-laguna",
          name: "Los Baños, Laguna",
          enabled: true,
          locations: [
            {
              id: "lb-point-1",
              name: "Los Baños Public Meet-up Point (Configurable)",
              exactLocation:
                "[Owner to set exact public, well-lit landmark in Los Baños, Laguna — confirmed via Messenger]",
              availableDays: ["Tuesday", "Thursday", "Saturday"],
              timeSlots: [
                "11:00 AM - 1:00 PM",
                "3:00 PM - 5:00 PM"
              ],
              instructions:
                "Meet-up timing depends on seller schedule confirmation via Messenger.",
              available: true
            }
          ]
        },
        {
          id: "calauan-laguna",
          name: "Calauan, Laguna",
          enabled: true,
          locations: [
            {
              id: "calauan-point-1",
              name: "Calauan Public Meet-up Point (Configurable)",
              exactLocation:
                "[Owner to set exact public, well-lit landmark in Calauan, Laguna — confirmed via Messenger]",
              availableDays: ["Wednesday", "Saturday", "Sunday"],
              timeSlots: [
                "10:00 AM - 12:00 PM",
                "3:00 PM - 5:00 PM"
              ],
              instructions:
                "Please confirm availability with the seller on Messenger prior to your requested date.",
              available: true
            }
          ]
        },
        {
          id: "other-laguna",
          name: "Other Laguna Area (Configurable)",
          enabled: false, // Set to true after adding locations below
          locations: [
            {
              id: "other-point-1",
              name: "Custom Laguna Meet-up Point",
              exactLocation: "[Add municipality and public meeting place in js/config.js]",
              availableDays: ["Saturday"],
              timeSlots: ["1:00 PM - 3:00 PM"],
              instructions: "Subject to seller approval via Messenger.",
              available: false
            }
          ]
        }
      ]
    },

    // OPTION B: LOCAL DELIVERY
    delivery: {
      enabled: true,
      // Set a number (e.g. 80) if you have a fixed delivery fee, or keep null
      // so customers see "To be confirmed by seller through Messenger".
      fee: null,
      cashOnDeliveryEnabled: false, // Only set true if you officially offer COD
      deliveryMunicipalities: [
        "Bay, Laguna",
        "Los Baños, Laguna",
        "Calauan, Laguna",
        "Victoria, Laguna",
        "Calamba, Laguna",
        "Other Laguna / Nearby Area (Confirm via Messenger)"
      ],
      instructions:
        "Delivery arrangement and exact courier or rider fee will be confirmed by Mountain Thrifts through Messenger before dispatch."
    },

    // OPTION C: SELLER-APPROVED PICKUP
    pickup: {
      enabled: true,
      fee: 0,
      cashOnPickupEnabled: true,
      pickupPointNote:
        "Public Bay, Laguna pickup spot and exact schedule are shared by the seller directly through Messenger after order review (private home address is never posted publicly).",
      instructions:
        "Wait for Mountain Thrifts to confirm your pickup time via Messenger before arriving."
    }
  }
};
