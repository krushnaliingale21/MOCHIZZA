const path = require('path');
const fs = require('fs');
const express = require('express');
const cookieParser = require('cookie-parser');
const { getDb, queryAll, queryOne, run, recomputeItemRating } = require('../lib/db');
const {
  hashPassword,
  verifyPassword,
  createSessionToken,
  verifySessionToken,
  generateOtp,
  hashOtp,
  generateOrderNumber,
  generateReservationCode,
  slugify,
  isValidEmail,
  sendOtpEmail
} = require('../lib/security');
const { PAGE_META, buildRestaurantJsonLd, injectSeoMeta } = require('../lib/seo');

const app = express();
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const COOKIE_NAME = 'mochizza_session';
const ORDER_FLOW = ['placed', 'confirmed', 'preparing', 'out_for_delivery', 'delivered'];

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(cookieParser());

// Ensure SQLite DB is initialized before every request
app.use(async (req, res, next) => {
  try {
    await getDb();
    next();
  } catch (err) {
    console.error('[MOCHIZZA] DB init error:', err);
    res.status(500).json({ error: 'Database initialization failed.' });
  }
});

// Resolve authenticated user from cookie
app.use((req, res, next) => {
  const token = req.cookies && req.cookies[COOKIE_NAME];
  if (token) {
    const payload = verifySessionToken(token);
    if (payload && payload.id) {
      const user = queryOne(
        `SELECT id, name, email, phone, address, city, zip, role, is_verified, is_active, avatar_color, created_at
         FROM users WHERE id = ?`,
        [payload.id]
      );
      if (user && Number(user.is_active) === 1) {
        req.user = user;
      }
    }
  }
  next();
});

function setSessionCookie(res, user) {
  const token = createSessionToken({ id: user.id, email: user.email, role: user.role });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && Boolean(process.env.VERCEL),
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/'
  });
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: '/' });
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Admin sign in required.' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Administrator access required.' });
  next();
}

function getSiteUrl(req) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

function buildCartResponse(userId) {
  const items = queryAll(
    `SELECT c.id, c.menu_item_id, c.quantity, m.name, m.slug, m.price, m.original_price,
            m.image_url, m.image_alt, m.dietary, m.spice_level, m.is_available,
            cat.name AS category_name
     FROM cart_items c
     JOIN menu_items m ON m.id = c.menu_item_id
     LEFT JOIN categories cat ON cat.id = m.category_id
     WHERE c.user_id = ?
     ORDER BY c.id DESC`,
    [userId]
  );
  const subtotal = Number(items.reduce((s, i) => s + Number(i.price) * Number(i.quantity), 0).toFixed(2));
  const count = items.reduce((s, i) => s + Number(i.quantity), 0);
  return { items, subtotal, count };
}

function evaluateCoupon(code, subtotal) {
  if (!code) return { valid: false, discount: 0, offer: null, error: null };
  const clean = String(code).trim().toUpperCase();
  const offer = queryOne('SELECT * FROM offers WHERE UPPER(code) = ?', [clean]);
  if (!offer || Number(offer.is_active) !== 1) {
    return { valid: false, discount: 0, offer: null, error: 'Promo code not found or inactive.' };
  }
  if (offer.expires_at && new Date(`${offer.expires_at}T23:59:59Z`) < new Date()) {
    return { valid: false, discount: 0, offer: null, error: 'This promo code has expired.' };
  }
  if (offer.usage_limit > 0 && offer.used_count >= offer.usage_limit) {
    return { valid: false, discount: 0, offer: null, error: 'This promo code has reached its usage limit.' };
  }
  if (subtotal < Number(offer.min_order || 0)) {
    return {
      valid: false,
      discount: 0,
      offer: null,
      error: `Minimum order of ₹${Number(offer.min_order).toLocaleString('en-IN')} required for ${clean}.`
    };
  }
  let discount = 0;
  if (offer.discount_type === 'percent') {
    discount = subtotal * (Number(offer.discount_value) / 100);
    if (Number(offer.max_discount) > 0) discount = Math.min(discount, Number(offer.max_discount));
  } else {
    discount = Math.min(subtotal, Number(offer.discount_value));
  }
  discount = Number(discount.toFixed(2));
  return { valid: true, discount, offer, error: null };
}

async function issueOtp(email, name, purpose) {
  const code = generateOtp();
  const codeHash = hashOtp(code);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  // Invalidate prior unused OTPs for same email & purpose
  run('UPDATE otp_codes SET used = 1 WHERE email = ? AND purpose = ? AND used = 0', [email.toLowerCase(), purpose]);
  run(
    'INSERT INTO otp_codes (email, code_hash, purpose, expires_at) VALUES (?, ?, ?, ?)',
    [email.toLowerCase(), codeHash, purpose, expiresAt]
  );
  return sendOtpEmail({ to: email, name, code, purpose });
}

function verifyOtpRecord(email, code, purpose) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanCode = String(code || '').trim();
  const record = queryOne(
    `SELECT * FROM otp_codes
     WHERE email = ? AND purpose = ? AND used = 0
     ORDER BY id DESC LIMIT 1`,
    [cleanEmail, purpose]
  );
  if (!record) return { ok: false, error: 'No active code found. Please request a new OTP.' };
  if (new Date(record.expires_at) < new Date()) return { ok: false, error: 'This code has expired. Please resend OTP.' };
  if (Number(record.attempts) >= 5) return { ok: false, error: 'Too many failed attempts. Please request a new code.' };

  if (hashOtp(cleanCode) !== record.code_hash) {
    run('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', [record.id]);
    return { ok: false, error: 'Invalid verification code. Please check and try again.' };
  }
  run('UPDATE otp_codes SET used = 1 WHERE id = ?', [record.id]);
  return { ok: true };
}

// ==========================================
// HEALTH CHECK
// ==========================================
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', brand: 'MOCHIZZA', runtime: process.env.VERCEL ? 'vercel' : 'local', timestamp: new Date().toISOString() });
});

// ==========================================
// AUTHENTICATION & PROFILE
// ==========================================
app.get('/api/auth/me', (req, res) => {
  if (!req.user) return res.json({ user: null });
  const wishlistIds = queryAll('SELECT menu_item_id FROM wishlist_items WHERE user_id = ?', [req.user.id]).map((r) => Number(r.menu_item_id));
  const cart = buildCartResponse(req.user.id);
  res.json({ user: req.user, wishlistIds, cart });
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const password = String(req.body.password || '');

    if (name.length < 2) return res.status(400).json({ error: 'Please enter your full name.' });
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });

    const existing = queryOne('SELECT id, is_verified FROM users WHERE email = ?', [email]);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    }

    const palette = ['#C2410C', '#4A7C59', '#9E732E', '#1B1714', '#B91C1C', '#3B5B8C'];
    const avatarColor = palette[Math.floor(Math.random() * palette.length)];

    run(
      `INSERT INTO users (name, email, phone, password_hash, role, is_verified, avatar_color)
       VALUES (?, ?, ?, ?, 'customer', 0, ?)`,
      [name, email, phone, hashPassword(password), avatarColor]
    );

    const delivery = await issueOtp(email, name, 'verify');
    res.status(201).json({
      message: 'Account created! Enter the 6-digit OTP sent to your email to verify.',
      email,
      requiresOtp: true,
      previewOtp: delivery.previewCode || undefined
    });
  } catch (err) {
    console.error('[register]', err);
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

app.post('/api/auth/verify-otp', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const code = String(req.body.code || '').trim();
  if (!isValidEmail(email) || code.length !== 6) {
    return res.status(400).json({ error: 'Please enter your email and 6-digit code.' });
  }
  const check = verifyOtpRecord(email, code, 'verify');
  if (!check.ok) return res.status(400).json({ error: check.error });

  run('UPDATE users SET is_verified = 1 WHERE email = ?', [email]);
  const user = queryOne(
    `SELECT id, name, email, phone, address, city, zip, role, is_verified, avatar_color, created_at FROM users WHERE email = ?`,
    [email]
  );
  if (!user) return res.status(404).json({ error: 'Account not found.' });
  setSessionCookie(res, user);
  res.json({ message: 'Email verified! Welcome to MOCHIZZA.', user });
});

app.post('/api/auth/resend-otp', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const purpose = req.body.purpose === 'reset' ? 'reset' : 'verify';
  if (!isValidEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  const user = queryOne('SELECT name, email FROM users WHERE email = ?', [email]);
  if (!user) return res.status(404).json({ error: 'No account found with this email.' });
  const delivery = await issueOtp(email, user.name, purpose);
  res.json({
    message: 'A fresh 6-digit verification code has been sent.',
    previewOtp: delivery.previewCode || undefined
  });
});

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const guestCart = Array.isArray(req.body.guestCart) ? req.body.guestCart : [];

  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });
  const user = queryOne('SELECT * FROM users WHERE email = ?', [email]);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (Number(user.is_active) !== 1) {
    return res.status(403).json({ error: 'This account has been suspended. Please contact MOCHIZZA support.' });
  }
  if (Number(user.is_verified) !== 1 && user.role !== 'admin') {
    return res.status(403).json({
      error: 'Please verify your email with the 6-digit OTP first.',
      requiresOtp: true,
      email: user.email
    });
  }

  // Merge guest cart seamlessly into DB
  for (const item of guestCart) {
    const itemId = Number(item.menu_item_id || item.id);
    const qty = Math.min(30, Math.max(1, Number(item.quantity || 1)));
    if (!itemId) continue;
    const exists = queryOne('SELECT id FROM menu_items WHERE id = ?', [itemId]);
    if (!exists) continue;
    const existingCart = queryOne('SELECT id, quantity FROM cart_items WHERE user_id = ? AND menu_item_id = ?', [user.id, itemId]);
    if (existingCart) {
      run('UPDATE cart_items SET quantity = ? WHERE id = ?', [Math.min(30, Number(existingCart.quantity) + qty), existingCart.id]);
    } else {
      run('INSERT INTO cart_items (user_id, menu_item_id, quantity) VALUES (?, ?, ?)', [user.id, itemId, qty]);
    }
  }

  setSessionCookie(res, user);
  const { password_hash, ...safeUser } = user;
  res.json({ message: `Welcome back, ${safeUser.name.split(' ')[0]}!`, user: safeUser });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(res);
  res.json({ message: 'Signed out successfully.' });
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!isValidEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  const user = queryOne('SELECT id, name, email FROM users WHERE email = ?', [email]);
  if (!user) return res.status(404).json({ error: 'No account found with this email address.' });
  const delivery = await issueOtp(email, user.name, 'reset');
  res.json({
    message: 'A 6-digit password reset code has been sent to your email.',
    email,
    previewOtp: delivery.previewCode || undefined
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const code = String(req.body.code || '').trim();
  const newPassword = String(req.body.newPassword || '');
  if (!isValidEmail(email) || code.length !== 6) {
    return res.status(400).json({ error: 'Valid email and 6-digit OTP code are required.' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }
  const check = verifyOtpRecord(email, code, 'reset');
  if (!check.ok) return res.status(400).json({ error: check.error });

  run('UPDATE users SET password_hash = ?, is_verified = 1 WHERE email = ?', [hashPassword(newPassword), email]);
  res.json({ message: 'Password reset successfully! You can now sign in.' });
});

app.put('/api/auth/profile', requireAuth, (req, res) => {
  const name = String(req.body.name || req.user.name).trim();
  const phone = String(req.body.phone ?? req.user.phone ?? '').trim();
  const address = String(req.body.address ?? req.user.address ?? '').trim();
  const city = String(req.body.city ?? req.user.city ?? '').trim();
  const zip = String(req.body.zip ?? req.user.zip ?? '').trim();
  if (name.length < 2) return res.status(400).json({ error: 'Name must be at least 2 characters.' });

  run(
    'UPDATE users SET name = ?, phone = ?, address = ?, city = ?, zip = ? WHERE id = ?',
    [name, phone, address, city, zip, req.user.id]
  );
  const updated = queryOne(
    `SELECT id, name, email, phone, address, city, zip, role, is_verified, avatar_color, created_at FROM users WHERE id = ?`,
    [req.user.id]
  );
  res.json({ message: 'Profile updated successfully.', user: updated });
});

app.put('/api/auth/change-password', requireAuth, (req, res) => {
  const currentPassword = String(req.body.currentPassword || '');
  const newPassword = String(req.body.newPassword || '');
  if (newPassword.length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters.' });

  const user = queryOne('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!user || !verifyPassword(currentPassword, user.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  run('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(newPassword), req.user.id]);
  res.json({ message: 'Password changed successfully.' });
});

// ==========================================
// CATEGORIES, MENU, SEARCH & FILTERS
// ==========================================
app.get('/api/categories', (req, res) => {
  const rows = queryAll(
    `SELECT c.*, (SELECT COUNT(*) FROM menu_items m WHERE m.category_id = c.id AND m.is_available = 1) AS item_count
     FROM categories c
     ORDER BY c.sort_order ASC, c.name ASC`
  );
  res.json({ categories: rows });
});

app.get('/api/menu', (req, res) => {
  const { q, category, dietary, spice, minPrice, maxPrice, featured, bestseller, sort, availableOnly } = req.query;
  const where = ['1=1'];
  const params = [];

  if (availableOnly !== 'false') where.push('m.is_available = 1');
  if (category && category !== 'all') {
    if (/^\d+$/.test(String(category))) {
      where.push('m.category_id = ?');
      params.push(Number(category));
    } else {
      where.push('c.slug = ?');
      params.push(String(category));
    }
  }
  if (dietary && dietary !== 'all') {
    where.push('m.dietary = ?');
    params.push(String(dietary));
  }
  if (spice && spice !== 'all') {
    where.push('m.spice_level = ?');
    params.push(String(spice));
  }
  if (featured === 'true' || featured === '1') where.push('m.is_featured = 1');
  if (bestseller === 'true' || bestseller === '1') where.push('m.is_bestseller = 1');
  if (minPrice !== undefined && minPrice !== '') {
    where.push('m.price >= ?');
    params.push(Number(minPrice));
  }
  if (maxPrice !== undefined && maxPrice !== '') {
    where.push('m.price <= ?');
    params.push(Number(maxPrice));
  }
  if (q && String(q).trim()) {
    const like = `%${String(q).trim().toLowerCase()}%`;
    where.push('(LOWER(m.name) LIKE ? OR LOWER(m.description) LIKE ? OR LOWER(c.name) LIKE ?)');
    params.push(like, like, like);
  }

  let orderBy = 'm.is_bestseller DESC, m.is_featured DESC, m.rating_avg DESC, m.id ASC';
  if (sort === 'price_asc') orderBy = 'm.price ASC';
  else if (sort === 'price_desc') orderBy = 'm.price DESC';
  else if (sort === 'rating') orderBy = 'm.rating_avg DESC, m.review_count DESC';
  else if (sort === 'newest') orderBy = 'm.id DESC';
  else if (sort === 'name') orderBy = 'm.name ASC';

  const items = queryAll(
    `SELECT m.*, c.name AS category_name, c.slug AS category_slug
     FROM menu_items m
     LEFT JOIN categories c ON c.id = m.category_id
     WHERE ${where.join(' AND ')}
     ORDER BY ${orderBy}`,
    params
  );
  res.json({ items });
});

app.get('/api/menu/:slug', (req, res) => {
  const param = req.params.slug;
  const item = /^\d+$/.test(param)
    ? queryOne(
        `SELECT m.*, c.name AS category_name, c.slug AS category_slug
         FROM menu_items m LEFT JOIN categories c ON c.id = m.category_id WHERE m.id = ?`,
        [Number(param)]
      )
    : queryOne(
        `SELECT m.*, c.name AS category_name, c.slug AS category_slug
         FROM menu_items m LEFT JOIN categories c ON c.id = m.category_id WHERE m.slug = ?`,
        [param]
      );
  if (!item) return res.status(404).json({ error: 'Dish not found.' });

  const reviews = queryAll(
    `SELECT r.*, u.avatar_color
     FROM reviews r
     LEFT JOIN users u ON u.id = r.user_id
     WHERE r.menu_item_id = ? AND r.is_approved = 1
     ORDER BY r.id DESC`,
    [item.id]
  );
  const related = queryAll(
    `SELECT m.*, c.name AS category_name, c.slug AS category_slug
     FROM menu_items m LEFT JOIN categories c ON c.id = m.category_id
     WHERE m.category_id = ? AND m.id != ? AND m.is_available = 1
     ORDER BY m.is_bestseller DESC, m.rating_avg DESC LIMIT 4`,
    [item.category_id, item.id]
  );
  res.json({ item, reviews, related });
});

// ==========================================
// OFFERS / COUPONS
// ==========================================
app.get('/api/offers', (req, res) => {
  const rows = queryAll(
    `SELECT id, code, title, description, discount_type, discount_value, min_order, max_discount, expires_at, is_active
     FROM offers WHERE is_active = 1 ORDER BY id DESC`
  );
  res.json({ offers: rows });
});

app.post('/api/offers/validate', (req, res) => {
  const code = req.body.code;
  const subtotal = Number(req.body.subtotal || 0);
  const result = evaluateCoupon(code, subtotal);
  if (!result.valid) return res.status(400).json({ error: result.error });
  res.json({
    valid: true,
    code: result.offer.code,
    title: result.offer.title,
    discount: result.discount,
    offer: result.offer
  });
});

// ==========================================
// CART
// ==========================================
app.get('/api/cart', requireAuth, (req, res) => {
  res.json(buildCartResponse(req.user.id));
});

app.post('/api/cart', requireAuth, (req, res) => {
  const menuItemId = Number(req.body.menu_item_id);
  const qty = Math.min(30, Math.max(1, Number(req.body.quantity || 1)));
  const item = queryOne('SELECT id, name, is_available FROM menu_items WHERE id = ?', [menuItemId]);
  if (!item) return res.status(404).json({ error: 'Dish not found.' });
  if (Number(item.is_available) !== 1) return res.status(400).json({ error: 'This dish is currently unavailable.' });

  const existing = queryOne('SELECT id, quantity FROM cart_items WHERE user_id = ? AND menu_item_id = ?', [req.user.id, menuItemId]);
  if (existing) {
    run('UPDATE cart_items SET quantity = ? WHERE id = ?', [Math.min(30, Number(existing.quantity) + qty), existing.id]);
  } else {
    run('INSERT INTO cart_items (user_id, menu_item_id, quantity) VALUES (?, ?, ?)', [req.user.id, menuItemId, qty]);
  }
  res.json({ message: `${item.name} added to your bag.`, ...buildCartResponse(req.user.id) });
});

app.put('/api/cart/:menuItemId', requireAuth, (req, res) => {
  const menuItemId = Number(req.params.menuItemId);
  const qty = Number(req.body.quantity || 0);
  if (qty <= 0) {
    run('DELETE FROM cart_items WHERE user_id = ? AND menu_item_id = ?', [req.user.id, menuItemId]);
  } else {
    run('UPDATE cart_items SET quantity = ? WHERE user_id = ? AND menu_item_id = ?', [Math.min(30, qty), req.user.id, menuItemId]);
  }
  res.json(buildCartResponse(req.user.id));
});

app.delete('/api/cart/:menuItemId', requireAuth, (req, res) => {
  run('DELETE FROM cart_items WHERE user_id = ? AND menu_item_id = ?', [req.user.id, Number(req.params.menuItemId)]);
  res.json({ message: 'Item removed.', ...buildCartResponse(req.user.id) });
});

app.delete('/api/cart', requireAuth, (req, res) => {
  run('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);
  res.json(buildCartResponse(req.user.id));
});

// ==========================================
// WISHLIST
// ==========================================
app.get('/api/wishlist', requireAuth, (req, res) => {
  const items = queryAll(
    `SELECT w.id AS wishlist_id, m.*, c.name AS category_name, c.slug AS category_slug
     FROM wishlist_items w
     JOIN menu_items m ON m.id = w.menu_item_id
     LEFT JOIN categories c ON c.id = m.category_id
     WHERE w.user_id = ?
     ORDER BY w.id DESC`,
    [req.user.id]
  );
  res.json({ items, ids: items.map((i) => Number(i.id)) });
});

app.post('/api/wishlist/toggle', requireAuth, (req, res) => {
  const menuItemId = Number(req.body.menu_item_id);
  const dish = queryOne('SELECT id, name FROM menu_items WHERE id = ?', [menuItemId]);
  if (!dish) return res.status(404).json({ error: 'Dish not found.' });

  const existing = queryOne('SELECT id FROM wishlist_items WHERE user_id = ? AND menu_item_id = ?', [req.user.id, menuItemId]);
  let saved = false;
  if (existing) {
    run('DELETE FROM wishlist_items WHERE id = ?', [existing.id]);
    saved = false;
  } else {
    run('INSERT INTO wishlist_items (user_id, menu_item_id) VALUES (?, ?)', [req.user.id, menuItemId]);
    saved = true;
  }
  const ids = queryAll('SELECT menu_item_id FROM wishlist_items WHERE user_id = ?', [req.user.id]).map((r) => Number(r.menu_item_id));
  res.json({ saved, ids, message: saved ? `${dish.name} saved to wishlist.` : `${dish.name} removed from wishlist.` });
});

// ==========================================
// ORDERS & LIVE TRACKING
// ==========================================
app.post('/api/orders', (req, res) => {
  try {
    const customerName = String(req.body.customer_name || (req.user && req.user.name) || '').trim();
    const customerEmail = String(req.body.customer_email || (req.user && req.user.email) || '').trim().toLowerCase();
    const customerPhone = String(req.body.customer_phone || (req.user && req.user.phone) || '').trim();
    const orderType = req.body.order_type === 'pickup' ? 'pickup' : 'delivery';
    const deliveryAddress = orderType === 'pickup'
      ? 'MOCHIZZA Kitchen Pickup — 412 Mercer Culinary Ave'
      : String(req.body.delivery_address || (req.user && req.user.address) || '').trim();
    const deliveryCity = String(req.body.delivery_city || (req.user && req.user.city) || '').trim();
    const deliveryZip = String(req.body.delivery_zip || (req.user && req.user.zip) || '').trim();
    const notes = String(req.body.notes || '').trim();
    const paymentMethod = req.body.payment_method === 'online' ? 'online' : 'cod';
    const couponCode = String(req.body.coupon_code || '').trim().toUpperCase();
    const rawItems = Array.isArray(req.body.items) ? req.body.items : null;

    if (customerName.length < 2) return res.status(400).json({ error: 'Please provide your full name.' });
    if (!isValidEmail(customerEmail)) return res.status(400).json({ error: 'Please provide a valid email address.' });
    if (customerPhone.length < 6) return res.status(400).json({ error: 'Please provide a valid phone number.' });
    if (orderType === 'delivery' && deliveryAddress.length < 5) {
      return res.status(400).json({ error: 'Please enter a complete delivery address.' });
    }

    // Pull authoritative prices from SQLite
    let cartSource = [];
    if (req.user) {
      const dbCart = queryAll('SELECT menu_item_id, quantity FROM cart_items WHERE user_id = ?', [req.user.id]);
      if (dbCart.length) cartSource = dbCart;
    }
    if (!cartSource.length && rawItems && rawItems.length) {
      cartSource = rawItems.map((i) => ({ menu_item_id: Number(i.menu_item_id || i.id), quantity: Number(i.quantity || 1) }));
    }
    if (!cartSource.length) return res.status(400).json({ error: 'Your bag is empty.' });

    let subtotal = 0;
    const lineItems = [];
    for (const c of cartSource) {
      const dish = queryOne('SELECT * FROM menu_items WHERE id = ?', [Number(c.menu_item_id)]);
      if (!dish) continue;
      const qty = Math.min(30, Math.max(1, Number(c.quantity || 1)));
      const lineTotal = Number((Number(dish.price) * qty).toFixed(2));
      subtotal += lineTotal;
      lineItems.push({ dish, qty, lineTotal });
    }
    if (!lineItems.length) return res.status(400).json({ error: 'No valid menu items found.' });
    subtotal = Number(subtotal.toFixed(2));

    let discount = 0;
    let appliedCoupon = '';
    if (couponCode) {
      const couponCheck = evaluateCoupon(couponCode, subtotal);
      if (couponCheck.valid) {
        discount = couponCheck.discount;
        appliedCoupon = couponCheck.offer.code;
        run('UPDATE offers SET used_count = used_count + 1 WHERE id = ?', [couponCheck.offer.id]);
      }
    }

    const taxable = Math.max(0, subtotal - discount);
    const tax = Number((taxable * 0.05).toFixed(2));
    const deliveryFee = orderType === 'pickup' || subtotal >= 1199 || appliedCoupon === 'FREEDEL' ? 0 : 99;
    const total = Number((taxable + tax + deliveryFee).toFixed(2));

    const orderNumber = generateOrderNumber();
    const paymentStatus = paymentMethod === 'online' ? 'paid' : 'pending';
    const transactionId = paymentMethod === 'online'
      ? `TXN-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`
      : '';
    const orderStatus = paymentMethod === 'online' ? 'confirmed' : 'placed';
    const etaMinutes = orderType === 'pickup' ? 20 : 32;

    const inserted = run(
      `INSERT INTO orders
        (order_number, user_id, customer_name, customer_email, customer_phone, delivery_address, delivery_city, delivery_zip, notes, order_type, payment_method, payment_status, transaction_id, order_status, coupon_code, subtotal, discount, tax, delivery_fee, total, eta_minutes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [orderNumber, req.user ? req.user.id : null, customerName, customerEmail, customerPhone, deliveryAddress, deliveryCity, deliveryZip, notes, orderType, paymentMethod, paymentStatus, transactionId, orderStatus, appliedCoupon, subtotal, discount, tax, deliveryFee, total, etaMinutes]
    );

    const orderId = inserted.lastInsertRowid;
    for (const li of lineItems) {
      run(
        `INSERT INTO order_items (order_id, menu_item_id, item_name, item_image, unit_price, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [orderId, li.dish.id, li.dish.name, li.dish.image_url, li.dish.price, li.qty, li.lineTotal]
      );
    }

    run(
      'INSERT INTO order_status_history (order_id, status, note) VALUES (?, ?, ?)',
      [orderId, 'placed', 'Order received by MOCHIZZA kitchen.']
    );
    if (paymentMethod === 'online') {
      run(
        'INSERT INTO order_status_history (order_id, status, note) VALUES (?, ?, ?)',
        [orderId, 'confirmed', `Online payment confirmed (${transactionId}). Sent straight to our brick oven queue.`]
      );
    }

    if (req.user) {
      run('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);
    }

    const order = queryOne('SELECT * FROM orders WHERE id = ?', [orderId]);
    order.items = queryAll('SELECT * FROM order_items WHERE order_id = ?', [orderId]);
    order.history = queryAll('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id ASC', [orderId]);

    res.status(201).json({
      message: 'Order placed successfully! Your wood-fired feast is underway.',
      order
    });
  } catch (err) {
    console.error('[orders:create]', err);
    res.status(500).json({ error: 'Unable to place order. Please try again.' });
  }
});

app.get('/api/orders/my', requireAuth, (req, res) => {
  const orders = queryAll(
    'SELECT * FROM orders WHERE user_id = ? OR LOWER(customer_email) = ? ORDER BY id DESC',
    [req.user.id, req.user.email.toLowerCase()]
  );
  for (const o of orders) {
    o.items = queryAll('SELECT * FROM order_items WHERE order_id = ?', [o.id]);
    o.history = queryAll('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id ASC', [o.id]);
  }
  res.json({ orders });
});

app.get('/api/orders/:orderNumber/track', (req, res) => {
  const num = String(req.params.orderNumber || '').trim().toUpperCase();
  const order = queryOne('SELECT * FROM orders WHERE UPPER(order_number) = ?', [num]);
  if (!order) return res.status(404).json({ error: 'Order not found. Please verify your order number (e.g. MCZ-...).' });

  order.items = queryAll('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
  order.history = queryAll('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id ASC', [order.id]);
  const stepIndex = ORDER_FLOW.indexOf(order.order_status);
  order.step_index = stepIndex;
  order.steps = ORDER_FLOW;
  res.json({ order });
});

app.post('/api/orders/:orderNumber/cancel', requireAuth, (req, res) => {
  const num = String(req.params.orderNumber || '').trim().toUpperCase();
  const order = queryOne('SELECT * FROM orders WHERE UPPER(order_number) = ?', [num]);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (order.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Not authorized to cancel this order.' });
  }
  if (!['placed', 'confirmed'].includes(order.order_status)) {
    return res.status(400).json({ error: 'Orders already being prepared in the oven cannot be cancelled.' });
  }
  run("UPDATE orders SET order_status = 'cancelled', eta_minutes = 0, updated_at = datetime('now') WHERE id = ?", [order.id]);
  run("INSERT INTO order_status_history (order_id, status, note) VALUES (?, 'cancelled', ?)", [order.id, 'Order cancelled by customer.']);
  res.json({ message: 'Order cancelled successfully.' });
});

// ==========================================
// TABLE RESERVATIONS
// ==========================================
app.post('/api/reservations', (req, res) => {
  const guestName = String(req.body.guest_name || (req.user && req.user.name) || '').trim();
  const guestEmail = String(req.body.guest_email || (req.user && req.user.email) || '').trim().toLowerCase();
  const guestPhone = String(req.body.guest_phone || (req.user && req.user.phone) || '').trim();
  const partySize = Math.min(20, Math.max(1, Number(req.body.party_size || 2)));
  const date = String(req.body.reservation_date || '').trim();
  const time = String(req.body.reservation_time || '').trim();
  const seatingZone = String(req.body.seating_zone || 'Main Dining').trim();
  const occasion = String(req.body.occasion || 'Casual Dining').trim();
  const specialRequest = String(req.body.special_request || '').trim();

  if (guestName.length < 2) return res.status(400).json({ error: 'Guest name is required.' });
  if (!isValidEmail(guestEmail)) return res.status(400).json({ error: 'Valid email address is required.' });
  if (!date || !time) return res.status(400).json({ error: 'Please select a date and time slot.' });

  const code = generateReservationCode();
  const inserted = run(
    `INSERT INTO reservations
      (reservation_code, user_id, guest_name, guest_email, guest_phone, party_size, reservation_date, reservation_time, seating_zone, occasion, special_request, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')`,
    [code, req.user ? req.user.id : null, guestName, guestEmail, guestPhone, partySize, date, time, seatingZone, occasion, specialRequest]
  );
  const reservation = queryOne('SELECT * FROM reservations WHERE id = ?', [inserted.lastInsertRowid]);
  res.status(201).json({
    message: `Table reserved! Confirmation code: ${code}`,
    reservation
  });
});

app.get('/api/reservations/my', requireAuth, (req, res) => {
  const rows = queryAll(
    'SELECT * FROM reservations WHERE user_id = ? OR LOWER(guest_email) = ? ORDER BY reservation_date DESC, id DESC',
    [req.user.id, req.user.email.toLowerCase()]
  );
  res.json({ reservations: rows });
});

app.post('/api/reservations/:id/cancel', requireAuth, (req, res) => {
  const r = queryOne('SELECT * FROM reservations WHERE id = ?', [Number(req.params.id)]);
  if (!r) return res.status(404).json({ error: 'Reservation not found.' });
  if (r.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Unauthorized.' });
  }
  run("UPDATE reservations SET status = 'cancelled' WHERE id = ?", [r.id]);
  res.json({ message: 'Reservation cancelled.' });
});

// ==========================================
// REVIEWS & RATINGS
// ==========================================
app.get('/api/reviews', (req, res) => {
  const menuItemId = req.query.menu_item_id;
  const featured = req.query.featured;
  const where = ['r.is_approved = 1'];
  const params = [];
  if (menuItemId) {
    where.push('r.menu_item_id = ?');
    params.push(Number(menuItemId));
  }
  if (featured === 'true') where.push('r.is_featured = 1');

  const reviews = queryAll(
    `SELECT r.*, m.name AS dish_name, m.slug AS dish_slug, m.image_url AS dish_image, u.avatar_color
     FROM reviews r
     LEFT JOIN menu_items m ON m.id = r.menu_item_id
     LEFT JOIN users u ON u.id = r.user_id
     WHERE ${where.join(' AND ')}
     ORDER BY r.is_featured DESC, r.id DESC`,
    params
  );
  const stats = queryOne(
    `SELECT COUNT(*) AS count, ROUND(AVG(rating), 1) AS average FROM reviews WHERE is_approved = 1`
  );
  res.json({ reviews, stats: stats || { count: 0, average: 4.9 } });
});

app.post('/api/reviews', (req, res) => {
  const authorName = String(req.body.author_name || (req.user && req.user.name) || '').trim();
  const menuItemId = req.body.menu_item_id ? Number(req.body.menu_item_id) : null;
  const rating = Math.min(5, Math.max(1, Number(req.body.rating || 5)));
  const title = String(req.body.title || '').trim();
  const comment = String(req.body.comment || '').trim();

  if (authorName.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
  if (comment.length < 8) return res.status(400).json({ error: 'Please share a few words in your review (at least 8 characters).' });

  let verified = 0;
  if (req.user) {
    const pastOrder = queryOne('SELECT id FROM orders WHERE user_id = ? LIMIT 1', [req.user.id]);
    if (pastOrder) verified = 1;
  }

  const inserted = run(
    `INSERT INTO reviews (user_id, menu_item_id, author_name, rating, title, comment, is_verified_order, is_approved)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
    [req.user ? req.user.id : null, menuItemId, authorName, rating, title, comment, verified]
  );
  if (menuItemId) recomputeItemRating(menuItemId);

  const review = queryOne('SELECT * FROM reviews WHERE id = ?', [inserted.lastInsertRowid]);
  res.status(201).json({ message: 'Thank you for sharing your review!', review });
});

app.delete('/api/reviews/:id', requireAuth, (req, res) => {
  const rev = queryOne('SELECT * FROM reviews WHERE id = ?', [Number(req.params.id)]);
  if (!rev) return res.status(404).json({ error: 'Review not found.' });
  if (rev.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Unauthorized.' });
  }
  run('DELETE FROM reviews WHERE id = ?', [rev.id]);
  if (rev.menu_item_id) recomputeItemRating(rev.menu_item_id);
  res.json({ message: 'Review deleted.' });
});

// ==========================================
// ADMIN API SUITE
// ==========================================
app.get('/api/admin/dashboard', requireAdmin, (req, res) => {
  const revRow = queryOne("SELECT COALESCE(SUM(total), 0) AS total_revenue, COUNT(*) AS total_orders, COALESCE(AVG(total), 0) AS avg_order FROM orders WHERE order_status != 'cancelled'");
  const pendingOrders = queryOne("SELECT COUNT(*) AS cnt FROM orders WHERE order_status IN ('placed', 'confirmed', 'preparing', 'out_for_delivery')");
  const customersRow = queryOne("SELECT COUNT(*) AS cnt FROM users WHERE role = 'customer'");
  const resvRow = queryOne("SELECT COUNT(*) AS cnt FROM reservations WHERE status IN ('pending', 'confirmed')");
  const menuCountRow = queryOne('SELECT COUNT(*) AS cnt FROM menu_items');
  const avgRatingRow = queryOne('SELECT ROUND(AVG(rating), 1) AS avg_rating, COUNT(*) AS cnt FROM reviews WHERE is_approved = 1');

  // Revenue last 7 days
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    const row = queryOne(
      "SELECT COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS orders FROM orders WHERE substr(created_at, 1, 10) = ? AND order_status != 'cancelled'",
      [iso]
    );
    days.push({ date: iso, label, revenue: Number(Number(row.revenue || 0).toFixed(2)), orders: Number(row.orders || 0) });
  }

  const statusBreakdown = queryAll('SELECT order_status AS status, COUNT(*) AS count FROM orders GROUP BY order_status');
  const paymentSplit = queryAll("SELECT payment_method AS method, COUNT(*) AS count, ROUND(SUM(total), 2) AS revenue FROM orders WHERE order_status != 'cancelled' GROUP BY payment_method");
  const topDishes = queryAll(
    `SELECT item_name, item_image, SUM(quantity) AS qty_sold, ROUND(SUM(line_total), 2) AS revenue
     FROM order_items GROUP BY item_name ORDER BY qty_sold DESC LIMIT 6`
  );
  const recentOrders = queryAll('SELECT * FROM orders ORDER BY id DESC LIMIT 6');
  const recentReservations = queryAll('SELECT * FROM reservations ORDER BY id DESC LIMIT 5');

  res.json({
    kpis: {
      totalRevenue: Number(Number(revRow.total_revenue || 0).toFixed(2)),
      totalOrders: Number(revRow.total_orders || 0),
      activeOrders: Number(pendingOrders.cnt || 0),
      avgOrderValue: Number(Number(revRow.avg_order || 0).toFixed(2)),
      totalCustomers: Number(customersRow.cnt || 0),
      activeReservations: Number(resvRow.cnt || 0),
      menuItems: Number(menuCountRow.cnt || 0),
      avgRating: Number(avgRatingRow.avg_rating || 4.9),
      reviewCount: Number(avgRatingRow.cnt || 0)
    },
    revenueTrend: days,
    statusBreakdown,
    paymentSplit,
    topDishes,
    recentOrders,
    recentReservations
  });
});

// Admin Menu CRUD
app.get('/api/admin/menu', requireAdmin, (req, res) => {
  const items = queryAll(
    `SELECT m.*, c.name AS category_name, c.slug AS category_slug
     FROM menu_items m LEFT JOIN categories c ON c.id = m.category_id
     ORDER BY m.id DESC`
  );
  res.json({ items });
});

app.post('/api/admin/menu', requireAdmin, (req, res) => {
  const b = req.body;
  const name = String(b.name || '').trim();
  const categoryId = Number(b.category_id);
  const price = Number(b.price);
  if (name.length < 2 || !categoryId || !(price > 0)) {
    return res.status(400).json({ error: 'Name, category, and positive price are required.' });
  }
  let slug = slugify(name);
  if (queryOne('SELECT id FROM menu_items WHERE slug = ?', [slug])) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  const imageUrl = String(b.image_url || '/images/hero-pizza.jpg').trim();
  const imageAlt = String(b.image_alt || `${name} served fresh at MOCHIZZA`).trim();

  const ins = run(
    `INSERT INTO menu_items
      (category_id, name, slug, description, price, original_price, image_url, image_alt, dietary, spice_level, prep_time, calories, is_available, is_featured, is_bestseller)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      categoryId,
      name,
      slug,
      String(b.description || '').trim(),
      price,
      b.original_price ? Number(b.original_price) : null,
      imageUrl,
      imageAlt,
      b.dietary || 'veg',
      b.spice_level || 'none',
      Number(b.prep_time || 15),
      Number(b.calories || 450),
      b.is_available === false || b.is_available === 0 ? 0 : 1,
      b.is_featured ? 1 : 0,
      b.is_bestseller ? 1 : 0
    ]
  );
  const item = queryOne('SELECT * FROM menu_items WHERE id = ?', [ins.lastInsertRowid]);
  res.status(201).json({ message: 'Dish added to menu.', item });
});

app.put('/api/admin/menu/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = queryOne('SELECT * FROM menu_items WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Dish not found.' });
  const b = req.body;
  run(
    `UPDATE menu_items SET
      category_id = ?, name = ?, description = ?, price = ?, original_price = ?,
      image_url = ?, image_alt = ?, dietary = ?, spice_level = ?, prep_time = ?,
      calories = ?, is_available = ?, is_featured = ?, is_bestseller = ?
     WHERE id = ?`,
    [
      b.category_id !== undefined ? Number(b.category_id) : existing.category_id,
      b.name !== undefined ? String(b.name).trim() : existing.name,
      b.description !== undefined ? String(b.description).trim() : existing.description,
      b.price !== undefined ? Number(b.price) : existing.price,
      b.original_price !== undefined ? (b.original_price ? Number(b.original_price) : null) : existing.original_price,
      b.image_url !== undefined ? String(b.image_url).trim() : existing.image_url,
      b.image_alt !== undefined ? String(b.image_alt).trim() : existing.image_alt,
      b.dietary !== undefined ? b.dietary : existing.dietary,
      b.spice_level !== undefined ? b.spice_level : existing.spice_level,
      b.prep_time !== undefined ? Number(b.prep_time) : existing.prep_time,
      b.calories !== undefined ? Number(b.calories) : existing.calories,
      b.is_available !== undefined ? (b.is_available ? 1 : 0) : existing.is_available,
      b.is_featured !== undefined ? (b.is_featured ? 1 : 0) : existing.is_featured,
      b.is_bestseller !== undefined ? (b.is_bestseller ? 1 : 0) : existing.is_bestseller,
      id
    ]
  );
  const item = queryOne('SELECT * FROM menu_items WHERE id = ?', [id]);
  res.json({ message: 'Dish updated.', item });
});

app.delete('/api/admin/menu/:id', requireAdmin, (req, res) => {
  run('DELETE FROM menu_items WHERE id = ?', [Number(req.params.id)]);
  res.json({ message: 'Dish removed from menu.' });
});

// Admin Categories CRUD
app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 2) return res.status(400).json({ error: 'Category name is required.' });
  const slug = slugify(req.body.slug || name);
  if (queryOne('SELECT id FROM categories WHERE slug = ?', [slug])) {
    return res.status(409).json({ error: 'Category slug already exists.' });
  }
  const ins = run(
    'INSERT INTO categories (name, slug, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?)',
    [name, slug, String(req.body.description || '').trim(), String(req.body.image_url || '/images/hero-pizza.jpg').trim(), Number(req.body.sort_order || 10)]
  );
  res.status(201).json({ message: 'Category created.', category: queryOne('SELECT * FROM categories WHERE id = ?', [ins.lastInsertRowid]) });
});

app.put('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = queryOne('SELECT * FROM categories WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Category not found.' });
  run(
    'UPDATE categories SET name = ?, description = ?, image_url = ?, sort_order = ? WHERE id = ?',
    [
      req.body.name !== undefined ? String(req.body.name).trim() : existing.name,
      req.body.description !== undefined ? String(req.body.description).trim() : existing.description,
      req.body.image_url !== undefined ? String(req.body.image_url).trim() : existing.image_url,
      req.body.sort_order !== undefined ? Number(req.body.sort_order) : existing.sort_order,
      id
    ]
  );
  res.json({ message: 'Category updated.' });
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const count = queryOne('SELECT COUNT(*) AS cnt FROM menu_items WHERE category_id = ?', [id]);
  if (count && Number(count.cnt) > 0) {
    return res.status(400).json({ error: `Move or delete the ${count.cnt} dish(es) in this category first.` });
  }
  run('DELETE FROM categories WHERE id = ?', [id]);
  res.json({ message: 'Category deleted.' });
});

// Admin Offers CRUD
app.get('/api/admin/offers', requireAdmin, (req, res) => {
  res.json({ offers: queryAll('SELECT * FROM offers ORDER BY id DESC') });
});

app.post('/api/admin/offers', requireAdmin, (req, res) => {
  const b = req.body;
  const code = String(b.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!code || !b.title || !(Number(b.discount_value) > 0)) {
    return res.status(400).json({ error: 'Code, title, and discount value are required.' });
  }
  if (queryOne('SELECT id FROM offers WHERE UPPER(code) = ?', [code])) {
    return res.status(409).json({ error: 'Promo code already exists.' });
  }
  run(
    `INSERT INTO offers (code, title, description, discount_type, discount_value, min_order, max_discount, usage_limit, is_active, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      code,
      String(b.title).trim(),
      String(b.description || '').trim(),
      b.discount_type === 'fixed' ? 'fixed' : 'percent',
      Number(b.discount_value),
      Number(b.min_order || 0),
      Number(b.max_discount || 0),
      Number(b.usage_limit || 500),
      b.is_active === false || b.is_active === 0 ? 0 : 1,
      b.expires_at || null
    ]
  );
  res.status(201).json({ message: 'Offer created.' });
});

app.put('/api/admin/offers/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = queryOne('SELECT * FROM offers WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Offer not found.' });
  const b = req.body;
  run(
    `UPDATE offers SET title = ?, description = ?, discount_type = ?, discount_value = ?,
      min_order = ?, max_discount = ?, usage_limit = ?, is_active = ?, expires_at = ?
     WHERE id = ?`,
    [
      b.title !== undefined ? String(b.title).trim() : existing.title,
      b.description !== undefined ? String(b.description).trim() : existing.description,
      b.discount_type !== undefined ? b.discount_type : existing.discount_type,
      b.discount_value !== undefined ? Number(b.discount_value) : existing.discount_value,
      b.min_order !== undefined ? Number(b.min_order) : existing.min_order,
      b.max_discount !== undefined ? Number(b.max_discount) : existing.max_discount,
      b.usage_limit !== undefined ? Number(b.usage_limit) : existing.usage_limit,
      b.is_active !== undefined ? (b.is_active ? 1 : 0) : existing.is_active,
      b.expires_at !== undefined ? b.expires_at : existing.expires_at,
      id
    ]
  );
  res.json({ message: 'Offer updated.' });
});

app.delete('/api/admin/offers/:id', requireAdmin, (req, res) => {
  run('DELETE FROM offers WHERE id = ?', [Number(req.params.id)]);
  res.json({ message: 'Offer deleted.' });
});

// Admin Orders
app.get('/api/admin/orders', requireAdmin, (req, res) => {
  const status = req.query.status;
  const rows = status && status !== 'all'
    ? queryAll('SELECT * FROM orders WHERE order_status = ? ORDER BY id DESC', [status])
    : queryAll('SELECT * FROM orders ORDER BY id DESC');
  for (const o of rows) {
    o.items = queryAll('SELECT * FROM order_items WHERE order_id = ?', [o.id]);
  }
  res.json({ orders: rows });
});

app.put('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = queryOne('SELECT * FROM orders WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Order not found.' });
  const newStatus = req.body.order_status || existing.order_status;
  const newPayStatus = req.body.payment_status || (newStatus === 'delivered' ? 'paid' : existing.payment_status);
  const etaMap = { placed: 32, confirmed: 28, preparing: 20, out_for_delivery: 10, delivered: 0, cancelled: 0 };
  const eta = req.body.eta_minutes !== undefined ? Number(req.body.eta_minutes) : (etaMap[newStatus] ?? existing.eta_minutes);

  run(
    `UPDATE orders SET order_status = ?, payment_status = ?, eta_minutes = ?, updated_at = datetime('now') WHERE id = ?`,
    [newStatus, newPayStatus, eta, id]
  );
  if (newStatus !== existing.order_status) {
    run(
      'INSERT INTO order_status_history (order_id, status, note) VALUES (?, ?, ?)',
      [id, newStatus, req.body.note || `Kitchen updated status to ${newStatus.replace(/_/g, ' ')}.`]
    );
  }
  res.json({ message: 'Order updated.' });
});

// Admin Customers
app.get('/api/admin/customers', requireAdmin, (req, res) => {
  const customers = queryAll(
    `SELECT u.id, u.name, u.email, u.phone, u.city, u.role, u.is_verified, u.is_active, u.avatar_color, u.created_at,
            COUNT(o.id) AS order_count, COALESCE(SUM(CASE WHEN o.order_status != 'cancelled' THEN o.total ELSE 0 END), 0) AS total_spent
     FROM users u
     LEFT JOIN orders o ON o.user_id = u.id
     WHERE u.role = 'customer'
     GROUP BY u.id
     ORDER BY u.id DESC`
  );
  res.json({ customers });
});

app.put('/api/admin/customers/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const isActive = req.body.is_active ? 1 : 0;
  run("UPDATE users SET is_active = ? WHERE id = ? AND role = 'customer'", [isActive, id]);
  res.json({ message: isActive ? 'Customer account activated.' : 'Customer account suspended.' });
});

// Admin Reservations
app.get('/api/admin/reservations', requireAdmin, (req, res) => {
  const rows = queryAll('SELECT * FROM reservations ORDER BY reservation_date DESC, id DESC');
  res.json({ reservations: rows });
});

app.put('/api/admin/reservations/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = queryOne('SELECT * FROM reservations WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Reservation not found.' });
  run(
    'UPDATE reservations SET status = ?, table_number = ? WHERE id = ?',
    [req.body.status || existing.status, req.body.table_number ?? existing.table_number, id]
  );
  res.json({ message: 'Reservation updated.' });
});

app.delete('/api/admin/reservations/:id', requireAdmin, (req, res) => {
  run('DELETE FROM reservations WHERE id = ?', [Number(req.params.id)]);
  res.json({ message: 'Reservation deleted.' });
});

// Admin Reviews
app.get('/api/admin/reviews', requireAdmin, (req, res) => {
  const rows = queryAll(
    `SELECT r.*, m.name AS dish_name FROM reviews r LEFT JOIN menu_items m ON m.id = r.menu_item_id ORDER BY r.id DESC`
  );
  res.json({ reviews: rows });
});

app.put('/api/admin/reviews/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = queryOne('SELECT * FROM reviews WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Review not found.' });
  run(
    'UPDATE reviews SET is_approved = ?, is_featured = ?, admin_reply = ? WHERE id = ?',
    [
      req.body.is_approved !== undefined ? (req.body.is_approved ? 1 : 0) : existing.is_approved,
      req.body.is_featured !== undefined ? (req.body.is_featured ? 1 : 0) : existing.is_featured,
      req.body.admin_reply !== undefined ? String(req.body.admin_reply).trim() : existing.admin_reply,
      id
    ]
  );
  if (existing.menu_item_id) recomputeItemRating(existing.menu_item_id);
  res.json({ message: 'Review updated.' });
});

app.delete('/api/admin/reviews/:id', requireAdmin, (req, res) => {
  const existing = queryOne('SELECT menu_item_id FROM reviews WHERE id = ?', [Number(req.params.id)]);
  run('DELETE FROM reviews WHERE id = ?', [Number(req.params.id)]);
  if (existing && existing.menu_item_id) recomputeItemRating(existing.menu_item_id);
  res.json({ message: 'Review deleted.' });
});

// ==========================================
// SEO ROUTES: SITEMAP, ROBOTS, INDEXNOW
// ==========================================
app.get('/robots.txt', (req, res) => {
  const siteUrl = getSiteUrl(req);
  res.type('text/plain').send(
`User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/
Disallow: /checkout
Disallow: /account

Sitemap: ${siteUrl}/sitemap.xml
`
  );
});

app.get('/indexnow.txt', (req, res) => {
  res.type('text/plain').send(process.env.INDEXNOW_KEY || 'mochizza-indexnow-key-2026');
});

app.get('/sitemap.xml', (req, res) => {
  const siteUrl = getSiteUrl(req);
  const today = new Date().toISOString().slice(0, 10);
  const staticRoutes = [
    { path: '/', priority: '1.0', freq: 'daily' },
    { path: '/menu', priority: '0.95', freq: 'daily' },
    { path: '/reserve', priority: '0.9', freq: 'weekly' },
    { path: '/offers', priority: '0.85', freq: 'daily' },
    { path: '/reviews', priority: '0.8', freq: 'weekly' },
    { path: '/about', priority: '0.75', freq: 'monthly' },
    { path: '/track', priority: '0.6', freq: 'monthly' }
  ];
  const categories = queryAll('SELECT slug FROM categories ORDER BY sort_order ASC');
  const dishes = queryAll('SELECT slug FROM menu_items WHERE is_available = 1 ORDER BY id DESC');

  const urls = [
    ...staticRoutes.map((r) => `  <url><loc>${siteUrl}${r.path}</loc><lastmod>${today}</lastmod><changefreq>${r.freq}</changefreq><priority>${r.priority}</priority></url>`),
    ...categories.map((c) => `  <url><loc>${siteUrl}/menu/${c.slug}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.85</priority></url>`),
    ...dishes.map((d) => `  <url><loc>${siteUrl}/dish/${d.slug}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`)
  ];

  res.type('application/xml').send(
`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`
  );
});

// Serve static assets from public/ (CSS, JS, images, favicon)
app.use(express.static(PUBLIC_DIR, { index: false }));

// Helper to render HTML page with dynamic SEO meta + Restaurant JSON-LD
function serveSeoPage(req, res, pageKey, dynamicMeta = null) {
  const base = PAGE_META[pageKey] || PAGE_META['/'];
  const filePath = path.join(PUBLIC_DIR, base.file);
  if (!fs.existsSync(filePath)) return res.status(404).send('Page not found');
  const raw = fs.readFileSync(filePath, 'utf8');
  const siteUrl = getSiteUrl(req);
  const canonicalUrl = `${siteUrl}${req.path === '/' ? '/' : req.path}`;

  let jsonLd = null;
  if (pageKey === '/' || pageKey === '/menu' || pageKey === '/about') {
    const dishes = queryAll('SELECT name, description, image_url, price FROM menu_items WHERE is_available = 1 LIMIT 12');
    const reviews = queryAll('SELECT rating FROM reviews WHERE is_approved = 1 LIMIT 50');
    jsonLd = buildRestaurantJsonLd(siteUrl, dishes, reviews);
  } else if (dynamicMeta && dynamicMeta.jsonLd) {
    jsonLd = dynamicMeta.jsonLd;
  }

  const html = injectSeoMeta(raw, {
    meta: dynamicMeta || base,
    canonicalUrl,
    siteUrl,
    jsonLd,
    googleVerification: process.env.GOOGLE_SITE_VERIFICATION || '',
    bingVerification: process.env.BING_SITE_VERIFICATION || '',
    noindex: Boolean(base.noindex)
  });
  res.type('html').send(html);
}

// SEO-friendly Clean URLs
app.get('/menu/:slug', (req, res) => {
  const cat = queryOne('SELECT * FROM categories WHERE slug = ?', [req.params.slug]);
  const meta = cat
    ? {
        title: `${cat.name} Menu | MOCHIZZA Artisan Kitchen`,
        description: cat.description || `Explore fresh ${cat.name} handcrafted at MOCHIZZA.`,
        keywords: `MOCHIZZA ${cat.name}, order ${cat.name} online`
      }
    : PAGE_META['/menu'];
  serveSeoPage(req, res, '/menu', meta);
});

app.get('/dish/:slug', (req, res) => {
  const dish = queryOne('SELECT * FROM menu_items WHERE slug = ?', [req.params.slug]);
  const siteUrl = getSiteUrl(req);
  const meta = dish
    ? {
        title: `${dish.name} — ₹${Number(dish.price).toLocaleString('en-IN')} | MOCHIZZA`,
        description: dish.description,
        keywords: `${dish.name}, MOCHIZZA, artisan pizza, ${dish.dietary}`,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'MenuItem',
          name: dish.name,
          description: dish.description,
          image: `${siteUrl}${dish.image_url}`,
          offers: { '@type': 'Offer', price: Number(dish.price).toFixed(2), priceCurrency: 'INR' },
          nutrition: { '@type': 'NutritionInformation', calories: `${dish.calories} calories` }
        }
      }
    : PAGE_META['/dish'];
  serveSeoPage(req, res, '/dish', meta);
});

app.get('/track/:orderNumber', (req, res) => serveSeoPage(req, res, '/track'));

Object.keys(PAGE_META).forEach((route) => {
  if (route === '/dish') return;
  app.get(route, (req, res) => serveSeoPage(req, res, route));
});

// Friendly fallback for unknown API or page routes
app.use('/api/*', (req, res) => res.status(404).json({ error: 'API endpoint not found.' }));
app.use((req, res) => serveSeoPage(req, res, '/'));

module.exports = app;
