# MOCHIZZA — Artisan Wood-Fired Pizza & Craft Mochi Web App

A full-stack, mobile-friendly, SEO-optimized, **Vercel-deployable** restaurant food ordering web application built with **HTML, Tailwind CSS, JavaScript, Node.js (Express), and SQLite (`sql.js`)**.

## Brand & Design
- **Brand:** `MOCHIZZA` (custom geometric oven-arch & flame/mochi emblem at `public/images/logo-icon.svg`)
- **Theme:** Warm Ivory **Light mode by default** with persistent **Light / Dark toggle**
- **Typography:** `Fraunces` (editorial display) + `Plus Jakarta Sans` (body)
- **Photography:** Curated local high-resolution editorial food photography in `public/images/`

## Demo Credentials
- **Admin Console (`/admin`):** `admin@gmail.com` / `Admin@123`
- **Sample Customer:** `maya@mochizza.com` / `Customer@123`
- **Sample Live Order Number (`/track`):** `MCZ-261226-F641`
- **Active Promo Codes:** `WELCOME20` (20% off), `MOCHIZZA10` (₹300 off ₹1,499+), `WEEKEND15` (15% off ₹1,199+), `FREEDEL` (Free delivery over ₹599)

## Local Development
```bash
npm install
npm run build
npm start
```
Open `http://localhost:3000` (Admin console: `http://localhost:3000/admin`).

> On first launch, the SQLite database (`./data/mochizza.db`) is created and automatically seeded with categories, 18 dishes, offers, customers, sample orders, reservations, and reviews.

## Deploying to Vercel
This repository includes `vercel.json` and `api/index.js` pre-configured for Vercel Serverless Functions:
1. Push this project to GitHub / GitLab / Bitbucket.
2. Import the repository into [Vercel](https://vercel.com/new).
3. Configure optional Environment Variables (see `.env.example`):
   - `SESSION_SECRET` — strong random string for signing cookies
   - `SITE_URL` — your production domain (e.g. `https://mochizza.vercel.app`) for canonical URLs & `sitemap.xml`
   - `GOOGLE_SITE_VERIFICATION` / `BING_SITE_VERIFICATION` — optional search console tags
   - `RESEND_API_KEY` — optional email delivery for live OTP codes (without it, OTPs display in preview mode for effortless testing)
4. Deploy! Vercel runs `npm run build` automatically and serves both static assets (`public/`) and the Node.js API + SEO routes (`api/index.js`).

> **Note on Serverless SQLite:** On Vercel (`process.env.VERCEL`), `sql.js` initializes SQLite at `/tmp/mochizza.db` with automatic schema creation and rich seed data on cold start. For durable multi-instance production persistence across deployments, swap the storage layer in `lib/db.js` to Turso (libSQL), Vercel Postgres, or Neon.

## Key Features
- **Customer:** Register / Login / Logout, 6-digit OTP verification, Forgot & Reset Password, Profile Management, Menu with Categories, Live Search & Filters (dietary, spice, price, sort), Shopping Cart (guest-to-DB auto-merge) & Wishlist, Online Payment (Card/UPI/Net Banking simulation) & Cash on Delivery, Order History & Live 5-step Order Tracking (auto-polling), Table Reservations, Reviews & Ratings.
- **Admin (`/admin`):** Sales & Revenue Dashboard with 7-day trend chart & KPIs, Menu CRUD (prices, categories, images, availability, dietary/spice tags, SEO alt text), Category Management, Offers & Discounts CRUD, Orders Management (live status updates sync to customer tracker), Customers Management, Reservations Management (table assignments & status), Reviews Moderation & Official Replies.
- **SEO:** Dynamic meta title/description/keywords, Open Graph & Twitter Cards, canonical URLs, `sitemap.xml`, `robots.txt`, `indexnow.txt`, `schema.org/Restaurant` & `MenuItem` JSON-LD structured data, Google & Bing verification meta support, descriptive image `alt` tags, lazy loading, minified Tailwind CSS.
