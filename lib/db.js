const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const { hashPassword, slugify } = require('./security');

const IS_VERCEL = Boolean(process.env.VERCEL);
const DB_DIR = IS_VERCEL ? '/tmp' : path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DB_DIR, 'mochizza.db');

let dbInstance = null;
let initPromise = null;

function persistDb() {
  if (!dbInstance) return;
  try {
    if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
    const data = dbInstance.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  } catch (err) {
    console.error('[MOCHIZZA DB] Failed to persist SQLite file:', err.message);
  }
}

function queryAll(sql, params = []) {
  const stmt = dbInstance.prepare(sql);
  try {
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    return rows;
  } finally {
    stmt.free();
  }
}

function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length ? rows[0] : null;
}

function run(sql, params = [], skipPersist = false) {
  dbInstance.run(sql, params);
  const lastRow = queryOne('SELECT last_insert_rowid() AS id');
  const changesRow = queryOne('SELECT changes() AS changes');
  if (!skipPersist) persistDb();
  return {
    lastInsertRowid: lastRow ? Number(lastRow.id) : 0,
    changes: changesRow ? Number(changesRow.changes) : 0
  };
}

function createSchema() {
  dbInstance.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT DEFAULT '',
      address TEXT DEFAULT '',
      city TEXT DEFAULT '',
      zip TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer',
      is_verified INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      avatar_color TEXT DEFAULT '#C2410C',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS otp_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      purpose TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      price REAL NOT NULL,
      original_price REAL,
      image_url TEXT DEFAULT '',
      image_alt TEXT DEFAULT '',
      dietary TEXT DEFAULT 'veg',
      spice_level TEXT DEFAULT 'none',
      prep_time INTEGER DEFAULT 18,
      calories INTEGER DEFAULT 420,
      is_available INTEGER NOT NULL DEFAULT 1,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_bestseller INTEGER NOT NULL DEFAULT 0,
      rating_avg REAL DEFAULT 4.8,
      review_count INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      menu_item_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(user_id, menu_item_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS wishlist_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      menu_item_id INTEGER NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(user_id, menu_item_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      discount_type TEXT NOT NULL DEFAULT 'percent',
      discount_value REAL NOT NULL,
      min_order REAL DEFAULT 0,
      max_discount REAL DEFAULT 0,
      usage_limit INTEGER DEFAULT 500,
      used_count INTEGER DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      delivery_city TEXT DEFAULT '',
      delivery_zip TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      order_type TEXT NOT NULL DEFAULT 'delivery',
      payment_method TEXT NOT NULL DEFAULT 'cod',
      payment_status TEXT NOT NULL DEFAULT 'pending',
      transaction_id TEXT DEFAULT '',
      order_status TEXT NOT NULL DEFAULT 'placed',
      coupon_code TEXT DEFAULT '',
      subtotal REAL NOT NULL,
      discount REAL NOT NULL DEFAULT 0,
      tax REAL NOT NULL DEFAULT 0,
      delivery_fee REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL,
      courier_name TEXT DEFAULT 'Kenji M.',
      courier_phone TEXT DEFAULT '+1 (555) 234-8910',
      eta_minutes INTEGER DEFAULT 32,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      menu_item_id INTEGER,
      item_name TEXT NOT NULL,
      item_image TEXT DEFAULT '',
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      line_total REAL NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS order_status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      status TEXT NOT NULL,
      note TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reservation_code TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      guest_name TEXT NOT NULL,
      guest_email TEXT NOT NULL,
      guest_phone TEXT NOT NULL,
      party_size INTEGER NOT NULL DEFAULT 2,
      reservation_date TEXT NOT NULL,
      reservation_time TEXT NOT NULL,
      seating_zone TEXT DEFAULT 'Main Dining',
      occasion TEXT DEFAULT 'Casual Dining',
      special_request TEXT DEFAULT '',
      table_number TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      menu_item_id INTEGER,
      author_name TEXT NOT NULL,
      rating INTEGER NOT NULL,
      title TEXT DEFAULT '',
      comment TEXT NOT NULL,
      is_verified_order INTEGER NOT NULL DEFAULT 0,
      is_approved INTEGER NOT NULL DEFAULT 1,
      is_featured INTEGER NOT NULL DEFAULT 0,
      admin_reply TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE SET NULL
    );
  `);
}

function seedData() {
  const existingUsers = queryOne('SELECT COUNT(*) AS cnt FROM users');
  if (existingUsers && Number(existingUsers.cnt) > 0) return;

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@gmail.com').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123';

  run(
    `INSERT INTO users (name, email, phone, address, city, zip, password_hash, role, is_verified, avatar_color)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'admin', 1, '#1B1714')`,
    ['MOCHIZZA Admin', adminEmail, '+1 (555) 800-1000', '412 Mercer Culinary Ave', 'San Francisco', '94107', hashPassword(adminPassword)],
    true
  );

  const demoUser = run(
    `INSERT INTO users (name, email, phone, address, city, zip, password_hash, role, is_verified, avatar_color)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'customer', 1, '#C2410C')`,
    ['Maya Lin', 'maya@mochizza.com', '+1 (555) 421-9981', '748 Valencia Street, Apt 4B', 'San Francisco', '94110', hashPassword('Customer@123')],
    true
  );

  const secondUser = run(
    `INSERT INTO users (name, email, phone, address, city, zip, password_hash, role, is_verified, avatar_color)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'customer', 1, '#4A7C59')`,
    ['Liam Parker', 'liam@mochizza.com', '+1 (555) 782-3312', '215 Hayes Street', 'San Francisco', '94102', hashPassword('Customer@123')],
    true
  );

  const categories = [
    ['Wood-Fired Pizzas', 'wood-fired-pizzas', '48-hour naturally fermented sourdough crusts blistered at 900°F with Italian San Marzano tomatoes & artisan cheeses.', '/images/hero-pizza.jpg', 1],
    ['Mochi Specials', 'mochi-specials', 'Our signature Japanese-Italian fusion — crisp chewy mochi-crust flatbreads, truffle mochi puffs, and savory rice-cake bites.', '/images/dish-mochi-pizza.jpg', 2],
    ['Pasta & Bowls', 'pasta-bowls', 'Handmade bronze-die pastas tossed in glossy umami sauces, miso vodka cream, and slow-simmered ragu.', '/images/dish-pasta.jpg', 3],
    ['Starters & Sides', 'starters-sides', 'Wood-oven garlic knots, blistered heirloom burrata plates, and crispy sharable plates.', '/images/dish-mochi-pizza.jpg', 4],
    ['Mochi & Desserts', 'mochi-desserts', 'Silky hand-wrapped gelato mochi spheres, ceremonial matcha tiramisu, and warm oven treats.', '/images/dish-mochi-dessert.jpg', 5],
    ['Craft Drinks', 'craft-drinks', 'House-pressed yuzu spritzes, ceremonial iced matcha lattes, and Italian botanical sodas.', '/images/dish-mochi-dessert.jpg', 6]
  ];

  const catIds = {};
  for (const c of categories) {
    const r = run(
      'INSERT INTO categories (name, slug, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?)',
      c,
      true
    );
    catIds[c[1]] = r.lastInsertRowid;
  }

  const dishes = [
    // Wood-Fired Pizzas
    {
      cat: 'wood-fired-pizzas',
      name: 'Margherita Classica DOP',
      desc: '48-hour sourdough crust, crushed San Marzano DOP tomatoes, fior di latte mozzarella, sweet basil, cold-pressed olive oil.',
      price: 499,
      orig: 569,
      img: '/images/hero-pizza.jpg',
      alt: 'Wood-fired Margherita Classica DOP sourdough pizza with fresh basil and melted mozzarella',
      dietary: 'veg',
      spice: 'none',
      prep: 14,
      cal: 680,
      featured: 1,
      bestseller: 1,
      rating: 4.9
    },
    {
      cat: 'wood-fired-pizzas',
      name: 'Black Truffle & Burrata',
      desc: 'Roasted wild cremini mushrooms, whipped Pugliese burrata, caramelized shallots, black truffle crema, and fresh lemon thyme.',
      price: 849,
      orig: 949,
      img: '/images/dish-truffle.jpg',
      alt: 'Black Truffle and Burrata wood-fired artisan pizza topped with wild mushrooms and thyme',
      dietary: 'veg',
      spice: 'none',
      prep: 16,
      cal: 740,
      featured: 1,
      bestseller: 1,
      rating: 5.0
    },
    {
      cat: 'wood-fired-pizzas',
      name: 'Yuzu Chili Honey Pepperoni',
      desc: 'Crispy cupped artisan pepperoni, smoked provolone, charred jalapeño, crushed tomato sauce, drizzled with house yuzu hot honey.',
      price: 749,
      orig: null,
      img: '/images/hero-pizza.jpg',
      alt: 'Yuzu Chili Honey Pepperoni pizza with crispy cupped pepperoni and glossy hot honey drizzle',
      dietary: 'non-veg',
      spice: 'medium',
      prep: 15,
      cal: 820,
      featured: 1,
      bestseller: 1,
      rating: 4.9
    },
    {
      cat: 'wood-fired-pizzas',
      name: 'Garden Pesto Primavera',
      desc: 'Bright genovese basil pesto, blistered heirloom cherry tomatoes, roasted zucchini ribbons, pine nuts, vegan cashew ricotta.',
      price: 599,
      orig: null,
      img: '/images/dish-truffle.jpg',
      alt: 'Garden Pesto Primavera plant-based pizza with cherry tomatoes and zucchini ribbons',
      dietary: 'vegan',
      spice: 'none',
      prep: 14,
      cal: 610,
      featured: 0,
      bestseller: 0,
      rating: 4.7
    },
    {
      cat: 'wood-fired-pizzas',
      name: 'Smoked Diavola Inferno',
      desc: 'Calabrian chili oil, spicy soppressata, roasted red peppers, charred scallion, buffalo mozzarella, flaky sea salt.',
      price: 799,
      orig: null,
      img: '/images/hero-pizza.jpg',
      alt: 'Smoked Diavola Inferno spicy wood-fired pizza with Calabrian chili oil',
      dietary: 'non-veg',
      spice: 'hot',
      prep: 15,
      cal: 850,
      featured: 0,
      bestseller: 1,
      rating: 4.8
    },

    // Mochi Specials
    {
      cat: 'mochi-specials',
      name: 'Crispy Mochi-Crust Quattro',
      desc: 'Our iconic chewy-crisp mochi-infused dough baked golden with gorgonzola dolce, aged parmigiano, taleggio, toasted sesame & honey.',
      price: 699,
      orig: 799,
      img: '/images/dish-mochi-pizza.jpg',
      alt: 'Crispy Mochi-Crust Quattro Formaggi square pizza dusted with sesame and honey',
      dietary: 'veg',
      spice: 'none',
      prep: 17,
      cal: 710,
      featured: 1,
      bestseller: 1,
      rating: 4.9
    },
    {
      cat: 'mochi-specials',
      name: 'Miso Garlic Mochi Flatbread',
      desc: 'Hand-stretched mochi sourdough brushed with roasted white miso butter, melted fontina, nori crisp, and charred scallions.',
      price: 529,
      orig: null,
      img: '/images/dish-mochi-pizza.jpg',
      alt: 'Miso Garlic Mochi Flatbread topped with fontina cheese, nori crisp, and scallions',
      dietary: 'veg',
      spice: 'mild',
      prep: 14,
      cal: 560,
      featured: 0,
      bestseller: 1,
      rating: 4.8
    },
    {
      cat: 'mochi-specials',
      name: 'Teriyaki Mushroom Mochi Bites',
      desc: 'Warm crispy-edged mochi puffs glazed in aged balsamic-teriyaki reduction with shiitake crumble and micro shiso.',
      price: 429,
      orig: null,
      img: '/images/dish-mochi-pizza.jpg',
      alt: 'Teriyaki Mushroom Mochi Bites glazed on stoneware plate with micro herbs',
      dietary: 'vegan',
      spice: 'mild',
      prep: 12,
      cal: 420,
      featured: 0,
      bestseller: 0,
      rating: 4.7
    },

    // Pasta & Bowls
    {
      cat: 'pasta-bowls',
      name: 'Spicy Miso Vodka Rigatoni',
      desc: 'Bronze-die rigatoni folded in silky San Marzano tomato-vodka cream elevated with white miso, Calabrian chili & aged Parmigiano.',
      price: 599,
      orig: 679,
      img: '/images/dish-pasta.jpg',
      alt: 'Spicy Miso Vodka Rigatoni pasta bowl garnished with shaved parmesan and basil',
      dietary: 'veg',
      spice: 'medium',
      prep: 16,
      cal: 690,
      featured: 1,
      bestseller: 1,
      rating: 4.9
    },
    {
      cat: 'pasta-bowls',
      name: 'Truffle Porcini Tagliatelle',
      desc: 'Silky egg ribbons tossed in wild porcini butter emulsion, shaved black truffle, roasted garlic chips, and crispy sage.',
      price: 749,
      orig: null,
      img: '/images/dish-pasta.jpg',
      alt: 'Truffle Porcini Tagliatelle handmade ribbon pasta in creamy mushroom emulsion',
      dietary: 'veg',
      spice: 'none',
      prep: 18,
      cal: 730,
      featured: 0,
      bestseller: 0,
      rating: 4.8
    },
    {
      cat: 'pasta-bowls',
      name: 'Yuzu Lemon Herb Chicken Bowl',
      desc: 'Wood-roasted free-range chicken, warm farro, charred broccolini, avocado, toasted almonds, and bright yuzu-basil vinaigrette.',
      price: 549,
      orig: null,
      img: '/images/dish-truffle.jpg',
      alt: 'Yuzu Lemon Herb Chicken warm grain bowl with broccolini and herbs',
      dietary: 'gluten-free',
      spice: 'none',
      prep: 14,
      cal: 540,
      featured: 0,
      bestseller: 0,
      rating: 4.6
    },

    // Starters & Sides
    {
      cat: 'starters-sides',
      name: 'Wood-Fired Burrata & Focaccia',
      desc: 'Creamy whole burrata served alongside rosemary blistered focaccia, fig-balsamic pearls, roasted cherry tomatoes, and sea salt.',
      price: 479,
      orig: null,
      img: '/images/dish-mochi-pizza.jpg',
      alt: 'Wood-Fired Burrata and rosemary focaccia starter plate with cherry tomatoes',
      dietary: 'veg',
      spice: 'none',
      prep: 10,
      cal: 480,
      featured: 1,
      bestseller: 1,
      rating: 4.9
    },
    {
      cat: 'starters-sides',
      name: 'Truffle Parmesan Garlic Knots',
      desc: 'Six pillowy sourdough knots baked crisp, drenched in black truffle garlic herb butter, and topped with aged pecorino snow.',
      price: 349,
      orig: 399,
      img: '/images/dish-mochi-pizza.jpg',
      alt: 'Golden Truffle Parmesan Garlic Knots served warm with marinara dip',
      dietary: 'veg',
      spice: 'none',
      prep: 11,
      cal: 430,
      featured: 0,
      bestseller: 1,
      rating: 4.8
    },
    {
      cat: 'starters-sides',
      name: 'Charred Shishito & Lime Sea Salt',
      desc: 'Blistered Japanese shishito peppers flashed in the brick oven with smoked Maldon sea salt, grilled lemon, and sesame aioli.',
      price: 299,
      orig: null,
      img: '/images/dish-truffle.jpg',
      alt: 'Charred Shishito peppers topped with flaky sea salt and sesame dip',
      dietary: 'vegan',
      spice: 'mild',
      prep: 9,
      cal: 210,
      featured: 0,
      bestseller: 0,
      rating: 4.7
    },

    // Mochi & Desserts
    {
      cat: 'mochi-desserts',
      name: 'Artisan Gelato Mochi Tasting Box',
      desc: 'Six hand-wrapped mochi spheres: Uji Matcha, Strawberry Cream, Mango Yuzu, Toasted Pistachio, Dark Cacao, and Vanilla Bean.',
      price: 499,
      orig: 599,
      img: '/images/dish-mochi-dessert.jpg',
      alt: 'Artisan Gelato Mochi Tasting Box featuring matcha, strawberry, mango yuzu, and pistachio mochi',
      dietary: 'gluten-free',
      spice: 'none',
      prep: 5,
      cal: 460,
      featured: 1,
      bestseller: 1,
      rating: 5.0
    },
    {
      cat: 'mochi-desserts',
      name: 'Matcha Mascarpone Tiramisu',
      desc: 'Espresso-soaked savoiardi layered with Uji ceremonial matcha mascarpone cream and delicate dark cocoa-matcha dusting.',
      price: 379,
      orig: null,
      img: '/images/dish-mochi-dessert.jpg',
      alt: 'Matcha Mascarpone Tiramisu dusted with ceremonial green tea powder',
      dietary: 'veg',
      spice: 'none',
      prep: 5,
      cal: 390,
      featured: 0,
      bestseller: 1,
      rating: 4.9
    },

    // Craft Drinks
    {
      cat: 'craft-drinks',
      name: 'Yuzu Blood Orange Spritz',
      desc: 'Freshly pressed Japanese yuzu, Sicilian blood orange juice, sparkling mineral water, rosemary sprig over hand-cut crystal ice.',
      price: 200,
      orig: null,
      img: '/images/dish-mochi-dessert.jpg',
      alt: 'Sparkling Yuzu Blood Orange Spritz mocktail with rosemary sprig on marble table',
      dietary: 'vegan',
      spice: 'none',
      prep: 4,
      cal: 110,
      featured: 1,
      bestseller: 1,
      rating: 4.8
    },
    {
      cat: 'craft-drinks',
      name: 'Iced Ceremonial Matcha Cloud',
      desc: 'First-harvest Uji matcha whisked to order over silky oat milk and lightly sweetened vanilla cold foam.',
      price: 249,
      orig: null,
      img: '/images/dish-mochi-dessert.jpg',
      alt: 'Iced Ceremonial Matcha Cloud layered oat latte in clear tall glass',
      dietary: 'vegan',
      spice: 'none',
      prep: 4,
      cal: 140,
      featured: 0,
      bestseller: 1,
      rating: 4.9
    }
  ];

  const dishIds = [];
  for (const d of dishes) {
    const slug = slugify(d.name);
    const r = run(
      `INSERT INTO menu_items
        (category_id, name, slug, description, price, original_price, image_url, image_alt, dietary, spice_level, prep_time, calories, is_available, is_featured, is_bestseller, rating_avg, review_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
      [catIds[d.cat], d.name, slug, d.desc, d.price, d.orig, d.img, d.alt, d.dietary, d.spice, d.prep, d.cal, d.featured, d.bestseller, d.rating, Math.floor(Math.random() * 14) + 6],
      true
    );
    dishIds.push({ id: r.lastInsertRowid, name: d.name, price: d.price, img: d.img });
  }

  // Offers
  const offers = [
    ['WELCOME20', '20% Off First Order', 'Enjoy 20% off your first wood-fired MOCHIZZA feast (min ₹599, max savings ₹400).', 'percent', 20, 599, 400, 1000, '2027-12-31'],
    ['MOCHIZZA10', '₹300 Off Family Feast', 'Save ₹300 instantly when you order ₹1,499 or more across pizzas, pasta & mochi.', 'fixed', 300, 1499, 300, 500, '2027-12-31'],
    ['WEEKEND15', '15% Off Weekend Cravings', 'Pair any artisan pizza with a Gelato Mochi Tasting Box and save 15% (min ₹1,199).', 'percent', 15, 1199, 600, 400, '2027-12-31'],
    ['FREEDEL', 'Free Delivery Bonus', 'Get ₹99 off your order — covers standard delivery fee on orders over ₹599.', 'fixed', 99, 599, 99, 800, '2027-12-31']
  ];
  for (const o of offers) {
    run(
      `INSERT INTO offers (code, title, description, discount_type, discount_value, min_order, max_discount, usage_limit, is_active, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      o,
      true
    );
  }

  // Sample Orders across the past 7 days so dashboard analytics shine immediately
  const sampleOrders = [
    {
      num: 'MCZ-261221-A104', userId: demoUser.lastInsertRowid, name: 'Maya Lin', email: 'maya@mochizza.com',
      phone: '+1 (555) 421-9981', addr: '748 Valencia St, Apt 4B', method: 'online', payStatus: 'paid',
      status: 'delivered', daysAgo: 6, coupon: 'WELCOME20', items: [[0, 1], [14, 1], [16, 2]]
    },
    {
      num: 'MCZ-261222-B209', userId: secondUser.lastInsertRowid, name: 'Liam Parker', email: 'liam@mochizza.com',
      phone: '+1 (555) 782-3312', addr: '215 Hayes St', method: 'cod', payStatus: 'paid',
      status: 'delivered', daysAgo: 5, coupon: '', items: [[1, 2], [11, 1]]
    },
    {
      num: 'MCZ-261223-C318', userId: demoUser.lastInsertRowid, name: 'Maya Lin', email: 'maya@mochizza.com',
      phone: '+1 (555) 421-9981', addr: '748 Valencia St, Apt 4B', method: 'online', payStatus: 'paid',
      status: 'delivered', daysAgo: 4, coupon: '', items: [[5, 2], [8, 1], [17, 2]]
    },
    {
      num: 'MCZ-261224-D422', userId: null, name: 'Elena Rostova', email: 'elena@example.com',
      phone: '+1 (555) 901-4422', addr: '88 Townsend St', method: 'online', payStatus: 'paid',
      status: 'delivered', daysAgo: 3, coupon: 'MOCHIZZA10', items: [[2, 2], [12, 1], [14, 1]]
    },
    {
      num: 'MCZ-261225-E530', userId: secondUser.lastInsertRowid, name: 'Liam Parker', email: 'liam@mochizza.com',
      phone: '+1 (555) 782-3312', addr: '215 Hayes St', method: 'online', payStatus: 'paid',
      status: 'delivered', daysAgo: 2, coupon: '', items: [[1, 1], [2, 1], [15, 2]]
    },
    {
      num: 'MCZ-261226-F641', userId: demoUser.lastInsertRowid, name: 'Maya Lin', email: 'maya@mochizza.com',
      phone: '+1 (555) 421-9981', addr: '748 Valencia St, Apt 4B', method: 'online', payStatus: 'paid',
      status: 'out_for_delivery', daysAgo: 0, coupon: 'FREEDEL', items: [[1, 1], [5, 1], [14, 1]]
    },
    {
      num: 'MCZ-261227-G755', userId: secondUser.lastInsertRowid, name: 'Liam Parker', email: 'liam@mochizza.com',
      phone: '+1 (555) 782-3312', addr: '215 Hayes St', method: 'cod', payStatus: 'pending',
      status: 'preparing', daysAgo: 0, coupon: '', items: [[0, 1], [8, 1], [16, 1]]
    }
  ];

  for (const so of sampleOrders) {
    let subtotal = 0;
    const expanded = so.items.map(([idx, qty]) => {
      const d = dishIds[idx];
      const lineTotal = Number((d.price * qty).toFixed(2));
      subtotal += lineTotal;
      return { d, qty, lineTotal };
    });
    const discount = so.coupon === 'WELCOME20' ? Number(Math.min(400, subtotal * 0.2).toFixed(2))
      : so.coupon === 'MOCHIZZA10' ? 300
        : so.coupon === 'FREEDEL' ? 99 : 0;
    const taxable = Math.max(0, subtotal - discount);
    const tax = Number((taxable * 0.05).toFixed(2));
    const deliveryFee = so.coupon === 'FREEDEL' ? 0 : (subtotal >= 1199 ? 0 : 99);
    const total = Number((taxable + tax + deliveryFee).toFixed(2));
    const createdAt = new Date(Date.now() - so.daysAgo * 86400000).toISOString().slice(0, 19).replace('T', ' ');
    const txn = so.method === 'online' ? `TXN-${so.num.slice(-6)}` : '';

    const ord = run(
      `INSERT INTO orders
        (order_number, user_id, customer_name, customer_email, customer_phone, delivery_address, delivery_city, delivery_zip, order_type, payment_method, payment_status, transaction_id, order_status, coupon_code, subtotal, discount, tax, delivery_fee, total, eta_minutes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'San Francisco', '94110', 'delivery', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [so.num, so.userId, so.name, so.email, so.phone, so.addr, so.method, so.payStatus, txn, so.status, so.coupon, subtotal, discount, tax, deliveryFee, total, so.status === 'delivered' ? 0 : 22, createdAt, createdAt],
      true
    );

    for (const ex of expanded) {
      run(
        `INSERT INTO order_items (order_id, menu_item_id, item_name, item_image, unit_price, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [ord.lastInsertRowid, ex.d.id, ex.d.name, ex.d.img, ex.d.price, ex.qty, ex.lineTotal],
        true
      );
    }

    const flow = ['placed', 'confirmed', 'preparing', 'out_for_delivery', 'delivered'];
    const stopIdx = flow.indexOf(so.status);
    for (let i = 0; i <= (stopIdx >= 0 ? stopIdx : 0); i++) {
      run(
        `INSERT INTO order_status_history (order_id, status, note, created_at) VALUES (?, ?, ?, ?)`,
        [ord.lastInsertRowid, flow[i], `Order marked as ${flow[i].replace(/_/g, ' ')}.`, createdAt],
        true
      );
    }
  }

  // Reservations
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const inTwoDays = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  run(
    `INSERT INTO reservations (reservation_code, user_id, guest_name, guest_email, guest_phone, party_size, reservation_date, reservation_time, seating_zone, occasion, special_request, table_number, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ['TBL-MCZ12', demoUser.lastInsertRowid, 'Maya Lin', 'maya@mochizza.com', '+1 (555) 421-9981', 4, tomorrow, '19:30', 'Chef Counter', 'Anniversary', 'Window-side seating if possible, nut allergy noted.', 'C-04', 'confirmed'],
    true
  );
  run(
    `INSERT INTO reservations (reservation_code, user_id, guest_name, guest_email, guest_phone, party_size, reservation_date, reservation_time, seating_zone, occasion, special_request, table_number, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ['TBL-MCZ48', secondUser.lastInsertRowid, 'Liam Parker', 'liam@mochizza.com', '+1 (555) 782-3312', 2, inTwoDays, '20:00', 'Garden Patio', 'Date Night', 'Heated patio table.', '', 'pending'],
    true
  );

  // Reviews
  const reviews = [
    [demoUser.lastInsertRowid, dishIds[1].id, 'Maya Lin', 5, 'Unforgettable crust & burrata!', 'The Black Truffle & Burrata pizza arrived steaming hot with that unmistakable leopard-charred sourdough aroma. Paired it with the matcha mochi — pure magic.', 1, 1, 1, 'Thank you so much, Maya! Chef Marco sends his warmest regards.'],
    [secondUser.lastInsertRowid, dishIds[5].id, 'Liam Parker', 5, 'Mochi-crust is a revelation', 'Crisp on the outside, delightfully chewy in the center. Easily the most inventive pizza experience in the city.', 1, 1, 1, ''],
    [null, dishIds[14].id, 'Sofia Chen', 5, 'Velvety gelato mochi perfection', 'The Mango Yuzu and Uji Matcha flavors tasted fresh and balanced, not overly sweet. Ordered twice in one week!', 1, 1, 1, ''],
    [null, dishIds[8].id, 'Arjun Mehta', 4, 'Bold miso-vodka depth', 'Such a smart twist on classic spicy rigatoni. Generous portion and lightning fast delivery.', 1, 1, 0, '']
  ];
  for (const rev of reviews) {
    run(
      `INSERT INTO reviews (user_id, menu_item_id, author_name, rating, title, comment, is_verified_order, is_approved, is_featured, admin_reply)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      rev,
      true
    );
  }

  // Wishlist seed for demo user
  run('INSERT INTO wishlist_items (user_id, menu_item_id) VALUES (?, ?)', [demoUser.lastInsertRowid, dishIds[1].id], true);
  run('INSERT INTO wishlist_items (user_id, menu_item_id) VALUES (?, ?)', [demoUser.lastInsertRowid, dishIds[14].id], true);

  persistDb();
}

function recomputeItemRating(menuItemId) {
  if (!menuItemId) return;
  const row = queryOne(
    `SELECT COUNT(*) AS cnt, AVG(rating) AS avg_rating FROM reviews WHERE menu_item_id = ? AND is_approved = 1`,
    [menuItemId]
  );
  if (row && Number(row.cnt) > 0) {
    run(
      `UPDATE menu_items SET rating_avg = ?, review_count = ? WHERE id = ?`,
      [Number(Number(row.avg_rating).toFixed(1)), Number(row.cnt), menuItemId]
    );
  }
}

async function getDb() {
  if (dbInstance) return dbInstance;
  if (!initPromise) {
    initPromise = (async () => {
      const wasmPath = require.resolve('sql.js/dist/sql-wasm.wasm');
      const SQL = await initSqlJs({
        locateFile: () => wasmPath
      });
      if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
      if (fs.existsSync(DB_PATH)) {
        const buffer = fs.readFileSync(DB_PATH);
        dbInstance = new SQL.Database(buffer);
      } else {
        dbInstance = new SQL.Database();
      }
      dbInstance.run('PRAGMA foreign_keys = ON;');
      createSchema();
      seedData();
      return dbInstance;
    })();
  }
  return initPromise;
}

module.exports = {
  getDb,
  queryAll,
  queryOne,
  run,
  persistDb,
  recomputeItemRating,
  DB_PATH
};
