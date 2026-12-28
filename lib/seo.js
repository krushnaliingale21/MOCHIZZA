const { escapeHtml } = require('./security');

const PAGE_META = {
  '/': {
    file: 'index.html',
    title: 'MOCHIZZA — Artisan Wood-Fired Pizza & Craft Mochi Kitchen',
    description: 'Order wood-fired sourdough pizzas, signature mochi-crust flatbreads, handmade pasta, and gelato mochi desserts online from MOCHIZZA. Fast delivery, table reservations & live tracking.',
    keywords: 'MOCHIZZA, artisan pizza, wood-fired sourdough pizza, mochi crust pizza, gelato mochi, online food ordering, table reservation'
  },
  '/menu': {
    file: 'menu.html',
    title: 'Menu — Wood-Fired Pizzas, Mochi Specials & Pasta | MOCHIZZA',
    description: 'Explore MOCHIZZA’s curated menu of 48-hour sourdough pizzas, savory mochi specials, miso vodka pasta, vegan options, gelato mochi boxes, and craft yuzu drinks.',
    keywords: 'MOCHIZZA menu, pizza categories, vegan pizza, truffle burrata pizza, gelato mochi box, order food online'
  },
  '/dish': {
    file: 'dish.html',
    title: 'Signature Dish | MOCHIZZA Artisan Kitchen',
    description: 'Discover ingredients, dietary info, calories, prep time, and verified guest reviews for our wood-fired dishes.',
    keywords: 'MOCHIZZA dish details, artisan pizza nutrition, customer reviews'
  },
  '/reserve': {
    file: 'reserve.html',
    title: 'Reserve a Table — Dining Room, Patio & Chef’s Counter | MOCHIZZA',
    description: 'Book your table instantly at MOCHIZZA. Choose indoor dining, heated garden patio, or chef’s wood-oven counter for date nights, family dinners, and celebrations.',
    keywords: 'MOCHIZZA table reservation, book restaurant table, dinner reservation, chef counter'
  },
  '/offers': {
    file: 'offers.html',
    title: 'Exclusive Offers & Promo Codes | MOCHIZZA',
    description: 'Save up to 20% with active MOCHIZZA promo codes on first orders, weekend feasts, gelato mochi bundles, and free delivery.',
    keywords: 'MOCHIZZA coupons, pizza promo codes, restaurant offers, food discounts'
  },
  '/cart': {
    file: 'cart.html',
    title: 'Your Bag & Wishlist | MOCHIZZA',
    description: 'Review items in your MOCHIZZA order bag, apply promo codes, and proceed to fast Online Payment or Cash on Delivery checkout.',
    keywords: 'shopping cart, pizza bag, MOCHIZZA checkout'
  },
  '/checkout': {
    file: 'checkout.html',
    title: 'Checkout — Online Payment & Cash on Delivery | MOCHIZZA',
    description: 'Complete your MOCHIZZA order with instant encrypted online payment or Cash on Delivery and live order tracking.',
    keywords: 'food checkout, online payment pizza, cash on delivery'
  },
  '/wishlist': {
    file: 'wishlist.html',
    title: 'Saved Favorites & Wishlist | MOCHIZZA',
    description: 'Your saved MOCHIZZA pizzas, mochi specials, pasta bowls, and desserts ready to add to your bag anytime.',
    keywords: 'MOCHIZZA wishlist, favorite dishes'
  },
  '/orders': {
    file: 'orders.html',
    title: 'Order History & Live Order Tracking | MOCHIZZA',
    description: 'Track your active MOCHIZZA order step-by-step from brick oven to doorstep, reorder favorites, and download receipts.',
    keywords: 'order history, track pizza delivery, live food tracking'
  },
  '/track': {
    file: 'track.html',
    title: 'Live Order Tracker | MOCHIZZA',
    description: 'Enter your MOCHIZZA order number to monitor real-time oven preparation, quality check, and doorstep delivery progress.',
    keywords: 'live order tracker, MCZ order status, delivery ETA'
  },
  '/account': {
    file: 'account.html',
    title: 'My Account & Profile | MOCHIZZA',
    description: 'Manage your MOCHIZZA profile, delivery address, security settings, reservations, and saved favorites.',
    keywords: 'customer profile, restaurant account settings'
  },
  '/reviews': {
    file: 'reviews.html',
    title: 'Customer Reviews & Ratings | MOCHIZZA',
    description: 'Read verified diner reviews and ratings for MOCHIZZA wood-fired sourdough pizzas, mochi specials, and hospitality.',
    keywords: 'MOCHIZZA reviews, pizza ratings, diner testimonials'
  },
  '/about': {
    file: 'about.html',
    title: 'Our Story — Where Tokyo Mochi Meets Naples Fire | MOCHIZZA',
    description: 'Learn how MOCHIZZA blends 48-hour Italian sourdough craft with Japanese mochi artistry, wood-fired passion, and seasonal local ingredients.',
    keywords: 'about MOCHIZZA, artisan restaurant story, wood-fired oven kitchen'
  },
  '/login': {
    file: 'login.html',
    title: 'Sign In | MOCHIZZA',
    description: 'Sign in to your MOCHIZZA account for faster checkout, wishlist sync, table reservations, and live order tracking.',
    keywords: 'MOCHIZZA login, customer sign in'
  },
  '/register': {
    file: 'register.html',
    title: 'Create Account | MOCHIZZA',
    description: 'Join MOCHIZZA for 20% off your first order, saved delivery addresses, wishlist favorites, and priority table booking.',
    keywords: 'MOCHIZZA register, create food ordering account'
  },
  '/verify-otp': {
    file: 'verify-otp.html',
    title: 'Verify Your Email (OTP) | MOCHIZZA',
    description: 'Enter your 6-digit verification code to activate your MOCHIZZA account.',
    keywords: 'OTP verification, email verify'
  },
  '/forgot-password': {
    file: 'forgot-password.html',
    title: 'Forgot & Reset Password | MOCHIZZA',
    description: 'Securely reset your MOCHIZZA account password using a one-time email verification code.',
    keywords: 'reset password, forgot password MOCHIZZA'
  },
  '/admin': {
    file: 'admin.html',
    title: 'Admin Console | MOCHIZZA',
    description: 'MOCHIZZA restaurant management dashboard for menu items, categories, offers, orders, reservations, reviews, and sales analytics.',
    keywords: 'MOCHIZZA admin',
    noindex: true
  }
};

function buildRestaurantJsonLd(siteUrl, dishes = [], reviews = []) {
  const avgRating = reviews.length
    ? (reviews.reduce((s, r) => s + Number(r.rating || 5), 0) / reviews.length).toFixed(1)
    : '4.9';
  return {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: 'MOCHIZZA',
    description: 'Artisan wood-fired sourdough pizza and Japanese craft mochi restaurant offering online ordering, delivery, and table reservations.',
    url: siteUrl,
    image: `${siteUrl}/images/hero-pizza.jpg`,
    logo: `${siteUrl}/images/logo-icon.svg`,
    servesCuisine: ['Italian', 'Japanese Fusion', 'Pizza', 'Artisan Desserts'],
    priceRange: '₹₹',
    telephone: '+1-555-800-1000',
    acceptsReservations: 'True',
    address: {
      '@type': 'PostalAddress',
      streetAddress: '412 Mercer Culinary Ave',
      addressLocality: 'San Francisco',
      addressRegion: 'CA',
      postalCode: '94107',
      addressCountry: 'US'
    },
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        opens: '11:00',
        closes: '23:00'
      }
    ],
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: avgRating,
      reviewCount: Math.max(reviews.length, 48),
      bestRating: '5',
      worstRating: '1'
    },
    hasMenu: dishes.length
      ? {
          '@type': 'Menu',
          name: 'MOCHIZZA All-Day Menu',
          hasMenuItem: dishes.slice(0, 12).map((d) => ({
            '@type': 'MenuItem',
            name: d.name,
            description: d.description,
            image: `${siteUrl}${d.image_url}`,
            offers: {
              '@type': 'Offer',
              price: Number(d.price).toFixed(2),
              priceCurrency: 'INR'
            }
          }))
        }
      : undefined
  };
}

function injectSeoMeta(html, { meta, canonicalUrl, siteUrl, jsonLd, googleVerification, bingVerification, noindex }) {
  const title = escapeHtml(meta.title);
  const desc = escapeHtml(meta.description);
  const keywords = escapeHtml(meta.keywords || 'MOCHIZZA, artisan pizza, mochi');
  const ogImg = `${siteUrl}/images/hero-pizza.jpg`;

  const tags = [
    `<title>${title}</title>`,
    `<meta name="description" content="${desc}">`,
    `<meta name="keywords" content="${keywords}">`,
    `<meta name="robots" content="${noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'}">`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}">`,
    `<meta property="og:site_name" content="MOCHIZZA">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${desc}">`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}">`,
    `<meta property="og:image" content="${escapeHtml(ogImg)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${desc}">`,
    `<meta name="twitter:image" content="${escapeHtml(ogImg)}">`
  ];
  if (googleVerification) {
    tags.push(`<meta name="google-site-verification" content="${escapeHtml(googleVerification)}">`);
  }
  if (bingVerification) {
    tags.push(`<meta name="msvalidate.01" content="${escapeHtml(bingVerification)}">`);
  }
  if (jsonLd) {
    tags.push(`<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`);
  }

  // Replace existing <title> and inject SEO tags right before </head>
  let out = html.replace(/<title>[\s\S]*?<\/title>/i, '');
  out = out.replace(/<!--\s*SEO_HEAD\s*-->/i, tags.join('\n  '));
  if (!/<!--\s*SEO_HEAD\s*-->/i.test(html)) {
    out = out.replace('</head>', `  ${tags.join('\n  ')}\n</head>`);
  }
  return out;
}

module.exports = {
  PAGE_META,
  buildRestaurantJsonLd,
  injectSeoMeta
};
