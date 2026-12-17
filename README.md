# MOUNTAIN THRIFTS

> **"WEAR THE CULTURE."**
> Static E-Commerce Storefront for Streetwear, Curated Thrift Fashion & Accessories (Bay, Laguna, Philippines).

Built with **HTML5, CSS3, and Vanilla JavaScript** — zero backend servers, zero customer login, and ready for 24/7 public hosting on **GitHub + Vercel**.

---

## Project Structure

```text
mountain-thrifts/
├── index.html
├── favicon.svg
├── vercel.json
├── README.md
├── css/
│   ├── style.css
│   └── responsive.css
├── js/
│   ├── config.js       # Messenger link, GCash, Laguna Meet-up, Delivery & Pickup settings
│   ├── products.js     # Product catalog, prices (₱), sizes, stock & photo paths
│   ├── cart.js         # Shopping cart with localStorage persistence & stock limits
│   ├── checkout.js     # 5-step guest checkout (Meet-up, Delivery, Pickup, GCash/Cash)
│   ├── receipt.js      # Printable PDF receipt & Facebook Messenger handoff
│   └── script.js       # Navigation, filters, search, sorting, modal gallery & UI
└── assets/
    └── images/
        ├── logo/
        ├── hero/
        ├── categories/
        ├── payment/
        └── products/
            ├── shirts/
            ├── hoodies/
            ├── shorts/
            └── earrings/
```

---

## Quick Owner Setup Checklist

Before sharing your public link, update these **two files** and replace the placeholder images:

### 1. Configure Store Settings (`js/config.js`)
Open `js/config.js` and replace the placeholder values with your real information:
- **`messengerUrl`**: Replace `"YOUR_FACEBOOK_MESSENGER_LINK"` with your real Facebook Messenger link (e.g., `"https://m.me/yourpage"`).
- **`instagramUrl`**, **`contactEmail`**, **`contactPhone`**: Fill in if you want them shown on the Contact page.
- **`gcash.accountName`** and **`gcash.accountNumber`**: Enter your official GCash recipient name and number.
- **`gcash.qrImage`**: Upload your real GCash QR image to `assets/images/payment/` and update the path.
- **`fulfillment.meetup.municipalities`**:
  - Enable/disable municipalities (`Bay, Laguna`, `Los Baños, Laguna`, `Calauan, Laguna`, or add your own).
  - Set `exactLocation` to safe, public, well-lit landmarks (never put a private home address).
  - Set `available: true` or `false` per location, plus `availableDays` and `timeSlots`.
- **`fulfillment.delivery`**:
  - Set `fee` to a fixed number (e.g., `80`) or keep `null` to show *"To be confirmed by seller through Messenger"*.
  - Set `cashOnDeliveryEnabled: true` only if you officially offer COD.
- **`fulfillment.pickup`**:
  - Enable/disable seller-approved pickup and `cashOnPickupEnabled`.

### 2. Manage Products (`js/products.js`), Slots (`js/config.js`) & Photos (`assets/images/products/`)
Open `js/config.js` (`catalog.slotsPerCategory`) to adjust the 20-slot limit per category.
Open `js/products.js` to edit `window.PRODUCTS`:
- **Add a product:** Copy any `{ ... }` object, assign a unique `id` (e.g., `"hoodie-001"`), set `category` (`"shirts"`, `"hoodies"`, `"shorts"`, or `"earrings"`), and set `slotNumber` (`1`–`20`).
- **Change price:** Edit `price: 450` (numeric Philippine Peso amount, or `null` while pending).
- **Add front & back photos:** Drop real `3:4` or `4:5` images into `assets/images/products/shirts/`, `hoodies/`, `shorts/`, or `earrings/` and list them in `images: ["...front.jpg", "...back.jpg"]` with matching `imageAlts`.
- **Change size/description/brand/stock:** Edit `size`, `description`, `condition`, `brand`, and `stockQuantity` (leave `stockQuantity: null` if confirmed manually via Messenger).
  - *Policy reminder:* Never represent inspired or unbranded accessories as authentic luxury items.
- **Mark sold or Soon to Stock:** Set `availability: "sold"` and `stockQuantity: 0` when sold out; remove or set `availability: "soon_to_stock"` to show the slot as Soon to Stock.

---

## Windows PowerShell: Local Testing, GitHub & Vercel Deployment

### 1. Open the Project
```powershell
cd "C:\Users\Geraffe Andal\.gemini\antigravity\scratch\mountain-thrifts"
```

### 2. Test Locally in Your Browser
Start a local static web server with Python (or Node `npx serve`):
```powershell
python -m http.server 8080
```
Then open `http://localhost:8080` in Chrome, Edge, or Firefox. Press `Ctrl + C` in PowerShell to stop the server.

### 3. Initialize Git
```powershell
git init
git branch -M main
git add .
git commit -m "Initial commit: Mountain Thrifts static storefront"
```

### 4. Create or Connect Your GitHub Repository
Option A — Using **GitHub CLI (`gh`)** (if installed and logged in):
```powershell
gh repo create mountain-thrifts --public --source=. --remote=origin --push
```

Option B — Using an existing empty repository created on GitHub.com:
```powershell
git remote add origin https://github.com/<YOUR-GITHUB-USERNAME>/mountain-thrifts.git
git push -u origin main
```

### 5. Push Future Changes
```powershell
git add .
git commit -m "Update products and store configuration"
git push
```

### 6. Connect Repository & Deploy to Vercel
Option A — Using the **Vercel Web Dashboard** (recommended for automatic deployments on every GitHub push):
1. Sign in at [vercel.com](https://vercel.com) with your GitHub account.
2. Click **Add New... → Project** and import your `mountain-thrifts` GitHub repository.
3. Keep Framework Preset as **Other** (static site) and Root Directory as `./`.
4. Set Project Name to **`mountain-thrifts`** (Vercel will check if `mountain-thrifts.vercel.app` is available during setup).
5. Click **Deploy**. Every future `git push` to `main` automatically updates your live site!

Option B — Using the **Vercel CLI** in PowerShell:
```powershell
npm install -g vercel
vercel login
vercel --prod
```
Follow the prompts and set the project name to `mountain-thrifts`. Vercel will report whether `https://mountain-thrifts.vercel.app` is assigned or if another available subdomain is needed.

### 7. Updating the Public Website After Deployment
Whenever you add products, mark items sold, or update `js/config.js`:
```powershell
cd "C:\Users\Geraffe Andal\.gemini\antigravity\scratch\mountain-thrifts"
git add .
git commit -m "Update inventory"
git push
```
Vercel automatically rebuilds and publishes the update within seconds — your site stays online 24/7 even when your laptop is off.
