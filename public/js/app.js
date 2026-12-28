/* MOCHIZZA — Artisan Wood-Fired Pizza & Craft Mochi Frontend Engine */
(function () {
  const GUEST_CART_KEY = 'mochizza_guest_cart';
  const THEME_KEY = 'mochizza_theme';
  const FREE_DELIVERY_MIN = 1199;

  // Apply saved theme immediately (default: Light)
  if (localStorage.getItem(THEME_KEY) === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }

  const Icons = {
    sun: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
    moon: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z"/></svg>`,
    bag: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
    heart: (filled = false) => `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`,
    star: `<svg class="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24"><path d="m12 2 3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14 2 9.27l6.91-1.01L12 2Z"/></svg>`,
    plus: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
    minus: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14"/></svg>`,
    x: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
    menu: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`,
    home: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
    utensils: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`,
    calendar: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>`,
    truck: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>`,
    user: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    clock: `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    flame: `<svg class="w-3 h-3" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c.5 3.5-1.2 5.5-2.5 7-.6.7-1.1 1.4-1.3 2.3C7.4 10.6 7 9.5 7 8c-2 2-3 4.4-3 6.8C4 19 7.6 22 12 22s8-3 8-7.2C20 10 15.8 5.2 12 2Z"/></svg>`,
    trash: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
    arrowRight: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-7-7 7 7-7 7"/></svg>`,
    shield: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    search: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
    check: `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`
  };

  const state = {
    user: null,
    cart: { items: [], subtotal: 0, count: 0 },
    wishlistIds: new Set(),
    initialized: false
  };

  function logoMarkup(size = 'md') {
    const dim = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
    const textClass = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';
    return `
      <span class="inline-flex items-center gap-2.5 select-none group">
        <span class="${dim} shrink-0 rounded-xl overflow-hidden shadow-sm ring-1 ring-gold/40 transition-transform duration-300 group-hover:scale-105">
          <img src="/images/logo-icon.svg" alt="MOCHIZZA Emblem" class="w-full h-full object-cover" width="44" height="44">
        </span>
        <span class="flex flex-col leading-none">
          <span class="font-display ${textClass} font-bold tracking-[0.12em] text-espresso dark:text-[#FAF5EE]">MOCHIZZA</span>
          <span class="text-[9px] font-bold uppercase tracking-[0.26em] text-terracotta dark:text-gold mt-0.5">Pizza &amp; Mochi</span>
        </span>
      </span>
    `;
  }

  function money(n) {
    const val = Number(n || 0);
    const hasFraction = Math.abs(val - Math.round(val)) > 0.005;
    return `₹${val.toLocaleString('en-IN', {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: hasFraction ? 2 : 0
    })}`;
  }

  function escapeHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeImg(url) {
    return url && String(url).trim() ? url : '/images/hero-pizza.jpg';
  }

  function dietaryBadge(d) {
    const map = {
      veg: { label: 'Veg', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60', dot: 'bg-emerald-500' },
      vegan: { label: 'Vegan', cls: 'bg-lime-50 text-lime-700 border-lime-200 dark:bg-lime-950/60 dark:text-lime-300 dark:border-lime-800/60', dot: 'bg-lime-500' },
      'gluten-free': { label: 'GF', cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60', dot: 'bg-amber-500' },
      'non-veg': { label: 'Non-Veg', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60', dot: 'bg-rose-500' }
    };
    const info = map[d] || map.veg;
    return `<span class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${info.cls}"><span class="w-1.5 h-1.5 rounded-full ${info.dot}"></span>${info.label}</span>`;
  }

  function spiceBadge(spice) {
    if (!spice || spice === 'none') return '';
    const count = spice === 'hot' ? 3 : spice === 'medium' ? 2 : 1;
    const color = spice === 'hot' ? 'text-rose-600 dark:text-rose-400' : 'text-terracotta dark:text-amber-400';
    return `<span class="inline-flex items-center gap-0.5 ${color}" title="Spice level: ${escapeHtml(spice)}">${Icons.flame.repeat(count)}</span>`;
  }

  function statusBadge(status) {
    const map = {
      placed: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
      confirmed: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
      preparing: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
      out_for_delivery: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300',
      delivered: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
      cancelled: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
      pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
      seated: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
      completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
      paid: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
      failed: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'
    };
    const cls = map[status] || 'bg-parchment text-espresso dark:bg-white/10 dark:text-white';
    return `<span class="pill-badge ${cls}">${escapeHtml(String(status || '').replace(/_/g, ' '))}</span>`;
  }

  function stars(rating) {
    const r = Math.round(Number(rating || 5));
    return `<span class="inline-flex items-center gap-0.5 text-gold">${Array.from({ length: 5 }, (_, i) => `<span class="${i < r ? 'opacity-100' : 'opacity-25'}">${Icons.star}</span>`).join('')}</span>`;
  }

  function initials(name) {
    return String(name || 'M').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  }

  // --- API Helper ---
  async function api(url, opts = {}) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    const config = Object.assign({}, opts, { headers, credentials: 'same-origin' });
    if (opts.body && typeof opts.body !== 'string') config.body = JSON.stringify(opts.body);
    const res = await fetch(url, config);
    let data = {};
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  // --- Theme ---
  function getTheme() {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  }
  function applyTheme(mode) {
    const root = document.documentElement;
    if (mode === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem(THEME_KEY, mode);
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.innerHTML = mode === 'dark' ? Icons.sun : Icons.moon;
      btn.setAttribute('aria-label', mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      btn.title = mode === 'dark' ? 'Light mode' : 'Dark mode';
    });
  }
  function toggleTheme() {
    applyTheme(getTheme() === 'dark' ? 'light' : 'dark');
  }

  // --- Toasts ---
  function ensureToastRoot() {
    let root = document.getElementById('toast-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'toast-root';
      root.className = 'fixed bottom-20 md:bottom-6 right-4 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none';
      document.body.appendChild(root);
    }
    return root;
  }
  function toast(message, type = 'success') {
    const root = ensureToastRoot();
    const el = document.createElement('div');
    const accent = type === 'error'
      ? 'border-rose-500/40 bg-rose-950 text-white'
      : type === 'info'
        ? 'border-gold/50 bg-espresso text-ivory'
        : 'border-emerald-500/35 bg-espresso text-ivory dark:bg-cocoa';
    el.className = `pointer-events-auto flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-elevated transition-all duration-300 translate-y-4 opacity-0 ${accent}`;
    const dot = type === 'error' ? 'bg-rose-400' : type === 'info' ? 'bg-gold' : 'bg-emerald-400';
    el.innerHTML = `<span class="w-2 h-2 rounded-full shrink-0 ${dot}"></span><span class="flex-1">${escapeHtml(message)}</span>`;
    root.appendChild(el);
    requestAnimationFrame(() => el.classList.remove('translate-y-4', 'opacity-0'));
    setTimeout(() => {
      el.classList.add('translate-y-4', 'opacity-0');
      setTimeout(() => el.remove(), 300);
    }, 3400);
  }

  // --- Cart ---
  function readGuestCart() {
    try {
      const raw = JSON.parse(localStorage.getItem(GUEST_CART_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch { return []; }
  }
  function clearGuestCart() {
    localStorage.removeItem(GUEST_CART_KEY);
  }
  function writeGuestCart(items) {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
    const subtotal = Number(items.reduce((s, i) => s + Number(i.price) * Number(i.quantity), 0).toFixed(2));
    const count = items.reduce((s, i) => s + Number(i.quantity), 0);
    state.cart = { items, subtotal, count };
    updateCartBadges(true);
    renderCartDrawer();
  }

  function updateCartBadges(bounce = false) {
    const count = state.cart.count || 0;
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = count;
      el.classList.toggle('hidden', count === 0);
      if (bounce && count > 0) {
        el.classList.remove('animate-badge-pop');
        void el.offsetWidth;
        el.classList.add('animate-badge-pop');
      }
    });
  }

  async function refreshCart() {
    if (state.user) {
      try {
        const data = await api('/api/cart');
        state.cart = data;
      } catch {}
    } else {
      const items = readGuestCart();
      const subtotal = Number(items.reduce((s, i) => s + Number(i.price) * Number(i.quantity), 0).toFixed(2));
      const count = items.reduce((s, i) => s + Number(i.quantity), 0);
      state.cart = { items, subtotal, count };
    }
    updateCartBadges();
    renderCartDrawer();
    document.dispatchEvent(new CustomEvent('mochizza:cart', { detail: state.cart }));
    return state.cart;
  }

  async function addToCart(dish, qty = 1, openDrawer = false) {
    if (!dish) return;
    const id = Number(dish.id || dish.menu_item_id);
    if (state.user) {
      try {
        const data = await api('/api/cart', { method: 'POST', body: { menu_item_id: id, quantity: qty } });
        state.cart = data;
        updateCartBadges(true);
        renderCartDrawer();
        toast(data.message || 'Added to your bag');
        document.dispatchEvent(new CustomEvent('mochizza:cart', { detail: state.cart }));
      } catch (err) {
        toast(err.message, 'error');
        return;
      }
    } else {
      const items = readGuestCart();
      const found = items.find((i) => Number(i.menu_item_id) === id);
      if (found) found.quantity = Math.min(30, found.quantity + qty);
      else {
        items.unshift({
          menu_item_id: id,
          name: dish.name,
          slug: dish.slug,
          price: Number(dish.price),
          image_url: dish.image_url,
          category_name: dish.category_name || 'MOCHIZZA',
          dietary: dish.dietary || 'veg',
          quantity: qty
        });
      }
      writeGuestCart(items);
      toast(`${dish.name} added to your bag.`);
      document.dispatchEvent(new CustomEvent('mochizza:cart', { detail: state.cart }));
    }
    if (openDrawer) openCartDrawer();
  }

  async function updateCartQty(menuItemId, quantity) {
    const id = Number(menuItemId);
    if (state.user) {
      try {
        const data = await api(`/api/cart/${id}`, { method: 'PUT', body: { quantity } });
        state.cart = data;
        updateCartBadges();
        renderCartDrawer();
        document.dispatchEvent(new CustomEvent('mochizza:cart', { detail: state.cart }));
      } catch (err) {
        toast(err.message, 'error');
      }
    } else {
      let items = readGuestCart();
      if (quantity <= 0) items = items.filter((i) => Number(i.menu_item_id) !== id);
      else {
        const found = items.find((i) => Number(i.menu_item_id) === id);
        if (found) found.quantity = Math.min(30, quantity);
      }
      writeGuestCart(items);
      document.dispatchEvent(new CustomEvent('mochizza:cart', { detail: state.cart }));
    }
  }

  async function clearCart() {
    if (state.user) {
      try {
        state.cart = await api('/api/cart', { method: 'DELETE' });
      } catch {}
    } else {
      writeGuestCart([]);
    }
    updateCartBadges();
    renderCartDrawer();
    document.dispatchEvent(new CustomEvent('mochizza:cart', { detail: state.cart }));
  }

  // --- Wishlist ---
  async function toggleWishlist(menuItemId, btnEl) {
    if (!state.user) {
      toast('Please sign in to save dishes to your wishlist.', 'info');
      setTimeout(() => { window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`; }, 800);
      return;
    }
    try {
      const data = await api('/api/wishlist/toggle', { method: 'POST', body: { menu_item_id: Number(menuItemId) } });
      state.wishlistIds = new Set(data.ids.map(Number));
      toast(data.message);
      document.querySelectorAll(`[data-wish-btn="${menuItemId}"]`).forEach((b) => {
        b.innerHTML = Icons.heart(data.saved);
        b.classList.toggle('text-rose-500', data.saved);
        b.classList.toggle('border-rose-200', data.saved);
        b.setAttribute('aria-pressed', data.saved ? 'true' : 'false');
      });
      document.dispatchEvent(new CustomEvent('mochizza:wishlist', { detail: data }));
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  // --- Dish Card Template ---
  function dishCard(dish) {
    const isSaved = state.wishlistIds.has(Number(dish.id));
    const hasDiscount = dish.original_price && Number(dish.original_price) > Number(dish.price);
    const pct = hasDiscount ? Math.round((1 - Number(dish.price) / Number(dish.original_price)) * 100) : 0;
    const jsonAttr = escapeHtml(JSON.stringify({
      id: dish.id, name: dish.name, slug: dish.slug, price: dish.price,
      image_url: dish.image_url, category_name: dish.category_name, dietary: dish.dietary
    }));

    return `
      <article class="dish-card card-surface group flex flex-col overflow-hidden hover:-translate-y-1 hover:shadow-elevated">
        <div class="relative aspect-[4/3] overflow-hidden bg-parchment dark:bg-obsidian">
          <a href="/dish/${encodeURIComponent(dish.slug)}" class="block w-full h-full">
            <img src="${escapeHtml(safeImg(dish.image_url))}" alt="${escapeHtml(dish.image_alt || dish.name)}" loading="lazy" width="480" height="360"
                 class="dish-img w-full h-full object-cover transition-transform duration-700 ease-out">
          </a>
          <div class="absolute top-3 left-3 flex flex-wrap gap-1.5">
            ${dish.is_bestseller ? `<span class="rounded-full bg-espresso/90 text-ivory px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur">Bestseller</span>` : ''}
            ${hasDiscount ? `<span class="rounded-full bg-terracotta text-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">${pct}% Off</span>` : ''}
          </div>
          <button type="button" data-wish-btn="${dish.id}" aria-pressed="${isSaved}" aria-label="Save ${escapeHtml(dish.name)} to wishlist"
                  onclick="window.Mochizza.toggleWishlist(${dish.id}, this)"
                  class="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 dark:bg-obsidian/80 backdrop-blur flex items-center justify-center border border-black/5 dark:border-white/10 shadow-sm transition-all hover:scale-110 ${isSaved ? 'text-rose-500 border-rose-200' : 'text-espresso dark:text-white'}">
            ${Icons.heart(isSaved)}
          </button>
        </div>
        <div class="flex flex-1 flex-col p-4 sm:p-5">
          <div class="flex items-center justify-between gap-2 mb-2">
            <div class="flex items-center gap-1.5">
              ${dietaryBadge(dish.dietary)}
              ${spiceBadge(dish.spice_level)}
            </div>
            <span class="inline-flex items-center gap-1 text-xs font-semibold text-espresso dark:text-[#F5EFE6]">
              <span class="text-gold">${Icons.star}</span>${Number(dish.rating_avg || 4.8).toFixed(1)}
            </span>
          </div>
          <a href="/dish/${encodeURIComponent(dish.slug)}" class="font-display text-lg font-semibold text-espresso dark:text-[#FAF5EE] hover:text-terracotta dark:hover:text-gold transition-colors line-clamp-1">${escapeHtml(dish.name)}</a>
          <p class="mt-1.5 text-xs sm:text-sm text-umber dark:text-[#B9AEA1] line-clamp-2 flex-1">${escapeHtml(dish.description)}</p>
          <div class="mt-4 pt-3.5 border-t border-espresso/[0.07] dark:border-white/[0.08] flex items-center justify-between gap-3">
            <div>
              <span class="font-display text-xl font-bold text-espresso dark:text-[#FAF5EE]">${money(dish.price)}</span>
              ${hasDiscount ? `<span class="ml-1.5 text-xs text-umber line-through">${money(dish.original_price)}</span>` : ''}
              <div class="text-[11px] text-umber dark:text-[#9E9388] inline-flex items-center gap-1 ml-2">${Icons.clock} ${Number(dish.prep_time || 15)}m</div>
            </div>
            <button type="button" onclick='window.Mochizza.addToCart(${jsonAttr}, 1, false)'
                    class="inline-flex items-center gap-1.5 rounded-full bg-espresso text-ivory dark:bg-terracotta dark:text-white px-4 py-2 text-xs font-semibold transition-all hover:bg-terracotta dark:hover:bg-terracotta-light active:scale-95 shrink-0">
              ${Icons.plus} Add
            </button>
          </div>
        </div>
      </article>
    `;
  }

  // --- Global Header ---
  function renderHeader() {
    const host = document.getElementById('site-header');
    if (!host) return;
    const path = window.location.pathname;
    const navLinks = [
      { href: '/', label: 'Home' },
      { href: '/menu', label: 'Menu' },
      { href: '/offers', label: 'Offers' },
      { href: '/reserve', label: 'Reserve' },
      { href: '/track', label: 'Track Order' },
      { href: '/reviews', label: 'Reviews' }
    ];
    const isActive = (href) => (href === '/' ? path === '/' : path.startsWith(href));
    const user = state.user;

    host.className = 'sticky top-0 z-40 nav-glass transition-colors';
    host.innerHTML = `
      <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div class="flex h-16 sm:h-[72px] items-center justify-between gap-4">
          <a href="/" class="shrink-0" aria-label="MOCHIZZA Home">${logoMarkup('md')}</a>

          <nav class="hidden lg:flex items-center gap-1" aria-label="Main navigation">
            ${navLinks.map((l) => `
              <a href="${l.href}" class="px-3.5 py-2 rounded-full text-sm font-medium transition-colors ${isActive(l.href) ? 'bg-espresso/5 text-terracotta dark:bg-white/10 dark:text-gold font-semibold' : 'text-umber hover:text-espresso dark:text-[#C8BEB2] dark:hover:text-white'}">${l.label}</a>
            `).join('')}
          </nav>

          <div class="flex items-center gap-1.5 sm:gap-2">
            <a href="/menu?focus=search" class="hidden sm:inline-flex w-9 h-9 rounded-full items-center justify-center text-umber hover:bg-parchment hover:text-espresso dark:text-[#C8BEB2] dark:hover:bg-white/10 transition-colors" aria-label="Search menu">${Icons.search}</a>

            <button type="button" data-theme-toggle onclick="window.Mochizza.toggleTheme()"
                    class="w-9 h-9 rounded-full flex items-center justify-center text-umber hover:bg-parchment hover:text-espresso dark:text-gold dark:hover:bg-white/10 transition-colors"
                    aria-label="Toggle theme">${getTheme() === 'dark' ? Icons.sun : Icons.moon}</button>

            <a href="/wishlist" class="hidden sm:inline-flex w-9 h-9 rounded-full items-center justify-center text-umber hover:bg-parchment hover:text-rose-500 dark:text-[#C8BEB2] dark:hover:bg-white/10 transition-colors" aria-label="Wishlist">${Icons.heart(false)}</a>

            <button type="button" onclick="window.Mochizza.openCartDrawer()" aria-label="Open order bag"
                    class="relative inline-flex items-center gap-2 rounded-full border border-espresso/12 bg-white dark:bg-cocoa dark:border-white/15 px-3 py-2 text-xs sm:text-sm font-semibold text-espresso dark:text-[#FAF5EE] hover:border-terracotta transition-colors">
              ${Icons.bag}
              <span class="hidden sm:inline">Bag</span>
              <span data-cart-count class="hidden min-w-[20px] h-5 px-1 rounded-full bg-terracotta text-white text-[11px] font-bold flex items-center justify-center">0</span>
            </button>

            ${user ? `
              <div class="relative group hidden md:block">
                <button type="button" class="inline-flex items-center gap-2 rounded-full pl-1 pr-3 py-1 border border-espresso/10 bg-white dark:bg-cocoa dark:border-white/15 hover:border-terracotta transition-colors">
                  <span class="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center" style="background:${escapeHtml(user.avatar_color || '#C2410C')}">${initials(user.name)}</span>
                  <span class="text-xs font-semibold text-espresso dark:text-white max-w-[90px] truncate">${escapeHtml(user.name.split(' ')[0])}</span>
                </button>
                <div class="invisible opacity-0 translate-y-2 group-hover:visible group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 absolute right-0 top-full pt-2 w-52 z-50">
                  <div class="card-surface p-2 shadow-elevated">
                    <div class="px-3 py-2 border-b border-espresso/10 dark:border-white/10 mb-1">
                      <p class="text-xs font-bold text-espresso dark:text-white truncate">${escapeHtml(user.name)}</p>
                      <p class="text-[11px] text-umber truncate">${escapeHtml(user.email)}</p>
                    </div>
                    <a href="/account" class="block px-3 py-2 rounded-xl text-sm hover:bg-parchment dark:hover:bg-white/10">My Profile</a>
                    <a href="/orders" class="block px-3 py-2 rounded-xl text-sm hover:bg-parchment dark:hover:bg-white/10">Orders &amp; Tracking</a>
                    <a href="/wishlist" class="block px-3 py-2 rounded-xl text-sm hover:bg-parchment dark:hover:bg-white/10">Saved Wishlist</a>
                    <a href="/reserve#my" class="block px-3 py-2 rounded-xl text-sm hover:bg-parchment dark:hover:bg-white/10">My Reservations</a>
                    ${user.role === 'admin' ? `<a href="/admin" class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-terracotta dark:text-gold hover:bg-terracotta/10">${Icons.shield} Admin Console</a>` : ''}
                    <button type="button" onclick="window.Mochizza.logout()" class="w-full text-left px-3 py-2 mt-1 border-t border-espresso/10 dark:border-white/10 rounded-b-xl text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30">Sign Out</button>
                  </div>
                </div>
              </div>
            ` : `
              <a href="/login" class="hidden md:inline-flex btn-primary !py-2 !px-4 !text-xs">Sign In</a>
            `}

            <button type="button" onclick="window.Mochizza.toggleMobileMenu()" class="lg:hidden w-9 h-9 rounded-full flex items-center justify-center text-espresso dark:text-white hover:bg-parchment dark:hover:bg-white/10" aria-label="Open menu">${Icons.menu}</button>
          </div>
        </div>
      </div>

      <!-- Mobile Slide-Out Menu -->
      <div id="mobile-menu" class="hidden fixed inset-0 z-50 lg:hidden">
        <div class="absolute inset-0 bg-black/50 backdrop-blur-sm" onclick="window.Mochizza.toggleMobileMenu(false)"></div>
        <div class="absolute right-0 top-0 bottom-0 w-72 max-w-[85vw] bg-ivory dark:bg-obsidian p-6 shadow-elevated flex flex-col justify-between overflow-y-auto">
          <div>
            <div class="flex items-center justify-between mb-8">
              ${logoMarkup('sm')}
              <button type="button" onclick="window.Mochizza.toggleMobileMenu(false)" class="p-2 rounded-full hover:bg-parchment dark:hover:bg-white/10" aria-label="Close menu">${Icons.x}</button>
            </div>
            <nav class="flex flex-col gap-1">
              ${navLinks.map((l) => `<a href="${l.href}" class="px-4 py-3 rounded-2xl text-sm font-semibold ${isActive(l.href) ? 'bg-terracotta/10 text-terracotta dark:text-gold' : 'text-espresso dark:text-[#FAF5EE] hover:bg-parchment dark:hover:bg-white/5'}">${l.label}</a>`).join('')}
              <a href="/wishlist" class="px-4 py-3 rounded-2xl text-sm font-semibold hover:bg-parchment dark:hover:bg-white/5">Saved Wishlist</a>
              <a href="/orders" class="px-4 py-3 rounded-2xl text-sm font-semibold hover:bg-parchment dark:hover:bg-white/5">Order History</a>
              <a href="/about" class="px-4 py-3 rounded-2xl text-sm font-semibold hover:bg-parchment dark:hover:bg-white/5">Our Story</a>
              ${user && user.role === 'admin' ? `<a href="/admin" class="px-4 py-3 rounded-2xl text-sm font-bold text-terracotta dark:text-gold bg-terracotta/10">Admin Console</a>` : ''}
            </nav>
          </div>
          <div class="pt-6 border-t border-espresso/10 dark:border-white/10 space-y-2">
            ${user ? `
              <a href="/account" class="btn-secondary w-full !py-2.5">${escapeHtml(user.name)}</a>
              <button type="button" onclick="window.Mochizza.logout()" class="w-full text-center py-2 text-sm text-rose-600 font-semibold">Sign Out</button>
            ` : `
              <a href="/login" class="btn-primary w-full !py-2.5">Sign In</a>
              <a href="/register" class="btn-secondary w-full !py-2.5">Create Account</a>
            `}
          </div>
        </div>
      </div>
    `;
    updateCartBadges();
  }

  function toggleMobileMenu(force) {
    const el = document.getElementById('mobile-menu');
    if (!el) return;
    const show = typeof force === 'boolean' ? force : el.classList.contains('hidden');
    el.classList.toggle('hidden', !show);
  }

  // --- Cart Drawer ---
  function ensureCartDrawer() {
    let drawer = document.getElementById('cart-drawer');
    if (!drawer) {
      drawer = document.createElement('div');
      drawer.id = 'cart-drawer';
      drawer.className = 'fixed inset-0 z-[60] pointer-events-none opacity-0 transition-opacity duration-300';
      drawer.innerHTML = `
        <div data-cart-backdrop onclick="window.Mochizza.closeCartDrawer()" class="absolute inset-0 bg-black/50 backdrop-blur-[2px]"></div>
        <aside data-cart-panel class="absolute right-0 top-0 bottom-0 w-full max-w-md bg-ivory dark:bg-obsidian shadow-elevated translate-x-full transition-transform duration-300 flex flex-col">
          <div class="flex items-center justify-between px-6 py-5 border-b border-espresso/10 dark:border-white/10">
            <div>
              <h2 class="font-display text-2xl font-semibold text-espresso dark:text-[#FAF5EE]">Your Bag</h2>
              <p id="cart-drawer-sub" class="text-xs text-umber mt-0.5">0 items selected</p>
            </div>
            <button type="button" onclick="window.Mochizza.closeCartDrawer()" class="w-9 h-9 rounded-full flex items-center justify-center hover:bg-parchment dark:hover:bg-white/10" aria-label="Close bag">${Icons.x}</button>
          </div>
          <div id="cart-drawer-progress" class="px-6 py-3 bg-parchment/70 dark:bg-white/5 border-b border-espresso/5 dark:border-white/5"></div>
          <div id="cart-drawer-body" class="flex-1 overflow-y-auto px-6 py-4 space-y-3"></div>
          <div id="cart-drawer-foot" class="border-t border-espresso/10 dark:border-white/10 p-6 bg-white dark:bg-cocoa"></div>
        </aside>
      `;
      document.body.appendChild(drawer);
    }
    return drawer;
  }

  function renderCartDrawer() {
    const drawer = ensureCartDrawer();
    const body = drawer.querySelector('#cart-drawer-body');
    const foot = drawer.querySelector('#cart-drawer-foot');
    const sub = drawer.querySelector('#cart-drawer-sub');
    const prog = drawer.querySelector('#cart-drawer-progress');

    const { items = [], subtotal = 0, count = 0 } = state.cart;
    sub.textContent = `${count} item${count === 1 ? '' : 's'} selected`;

    const remaining = Math.max(0, FREE_DELIVERY_MIN - subtotal);
    const pct = Math.min(100, (subtotal / FREE_DELIVERY_MIN) * 100);
    prog.innerHTML = remaining > 0
      ? `<p class="text-xs font-medium text-espresso dark:text-[#F5EFE6]">Add <strong class="text-terracotta dark:text-gold">${money(remaining)}</strong> more for <strong>Free Delivery</strong></p>
         <div class="mt-2 h-1.5 rounded-full bg-espresso/10 dark:bg-white/10 overflow-hidden"><div class="h-full rounded-full bg-terracotta transition-all duration-500" style="width:${pct}%"></div></div>`
      : `<p class="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">${Icons.check} You unlocked Free Delivery!</p>`;

    if (!items.length) {
      body.innerHTML = `
        <div class="h-full flex flex-col items-center justify-center text-center py-12">
          <div class="w-16 h-16 rounded-full bg-parchment dark:bg-white/5 flex items-center justify-center text-umber mb-4">${Icons.bag}</div>
          <p class="font-display text-xl font-semibold text-espresso dark:text-white">Your bag is waiting</p>
          <p class="text-sm text-umber mt-1 max-w-xs">Explore our 48-hour sourdough pizzas, savory mochi specials, and gelato mochi boxes.</p>
          <a href="/menu" onclick="window.Mochizza.closeCartDrawer()" class="btn-primary mt-6">Browse Menu</a>
        </div>
      `;
      foot.innerHTML = '';
      return;
    }

    body.innerHTML = items.map((item) => `
      <div class="flex gap-3 p-3 rounded-2xl bg-white dark:bg-cocoa border border-espresso/[0.06] dark:border-white/[0.08]">
        <img src="${escapeHtml(safeImg(item.image_url))}" alt="${escapeHtml(item.name)}" class="w-16 h-16 rounded-xl object-cover shrink-0">
        <div class="flex-1 min-w-0">
          <div class="flex items-start justify-between gap-2">
            <a href="/dish/${encodeURIComponent(item.slug || '')}" class="text-sm font-semibold text-espresso dark:text-white truncate hover:text-terracotta">${escapeHtml(item.name)}</a>
            <button type="button" onclick="window.Mochizza.updateCartQty(${item.menu_item_id}, 0)" class="text-umber hover:text-rose-500 p-0.5" aria-label="Remove item">${Icons.trash}</button>
          </div>
          <p class="text-xs text-umber mt-0.5">${money(item.price)} each</p>
          <div class="mt-2 flex items-center justify-between">
            <div class="inline-flex items-center gap-1 rounded-full border border-espresso/15 dark:border-white/15 px-1.5 py-0.5">
              <button type="button" onclick="window.Mochizza.updateCartQty(${item.menu_item_id}, ${Number(item.quantity) - 1})" class="w-6 h-6 rounded-full flex items-center justify-center hover:bg-parchment dark:hover:bg-white/10" aria-label="Decrease quantity">${Icons.minus}</button>
              <span class="w-6 text-center text-xs font-bold">${Number(item.quantity)}</span>
              <button type="button" onclick="window.Mochizza.updateCartQty(${item.menu_item_id}, ${Number(item.quantity) + 1})" class="w-6 h-6 rounded-full flex items-center justify-center hover:bg-parchment dark:hover:bg-white/10" aria-label="Increase quantity">${Icons.plus}</button>
            </div>
            <span class="text-sm font-bold text-espresso dark:text-white">${money(Number(item.price) * Number(item.quantity))}</span>
          </div>
        </div>
      </div>
    `).join('');

    foot.innerHTML = `
      <div class="space-y-2 text-sm mb-4">
        <div class="flex justify-between text-umber"><span>Subtotal</span><span class="font-semibold text-espresso dark:text-white">${money(subtotal)}</span></div>
        <div class="flex justify-between text-umber"><span>Est. Delivery</span><span>${remaining === 0 ? '<strong class="text-emerald-600">Free</strong>' : money(99)}</span></div>
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <a href="/cart" class="btn-secondary !py-3 !text-xs">View Bag</a>
        <a href="/checkout" class="btn-primary !py-3 !text-xs">Checkout ${Icons.arrowRight}</a>
      </div>
    `;
  }

  function openCartDrawer() {
    const drawer = ensureCartDrawer();
    renderCartDrawer();
    drawer.classList.remove('pointer-events-none', 'opacity-0');
    drawer.querySelector('[data-cart-panel]').classList.remove('translate-x-full');
  }
  function closeCartDrawer() {
    const drawer = document.getElementById('cart-drawer');
    if (!drawer) return;
    drawer.classList.add('pointer-events-none', 'opacity-0');
    drawer.querySelector('[data-cart-panel]').classList.add('translate-x-full');
  }

  // --- Footer ---
  function renderFooter() {
    const host = document.getElementById('site-footer');
    if (!host) return;
    host.className = 'mt-20 border-t border-espresso/10 bg-parchment/60 dark:border-white/10 dark:bg-cocoa/60 no-print';
    host.innerHTML = `
      <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div>
            <a href="/" class="inline-block">${logoMarkup('md')}</a>
            <p class="mt-4 text-sm text-umber dark:text-[#B9AEA1] leading-relaxed">Where 48-hour Italian sourdough fire meets delicate Japanese mochi artistry. Baked fresh to order in San Francisco.</p>
            <p class="mt-4 text-xs text-umber dark:text-[#9E9388]">412 Mercer Culinary Ave, San Francisco, CA 94107<br>Daily: 11:00 AM – 11:00 PM · +1 (555) 800-1000</p>
          </div>
          <div>
            <h3 class="font-display text-lg font-semibold text-espresso dark:text-white mb-4">Explore</h3>
            <ul class="space-y-2.5 text-sm text-umber dark:text-[#B9AEA1]">
              <li><a href="/menu" class="hover:text-terracotta dark:hover:text-gold transition-colors">Full Menu</a></li>
              <li><a href="/menu/wood-fired-pizzas" class="hover:text-terracotta dark:hover:text-gold transition-colors">Wood-Fired Pizzas</a></li>
              <li><a href="/menu/mochi-specials" class="hover:text-terracotta dark:hover:text-gold transition-colors">Mochi Specials</a></li>
              <li><a href="/menu/mochi-desserts" class="hover:text-terracotta dark:hover:text-gold transition-colors">Gelato Mochi Desserts</a></li>
              <li><a href="/offers" class="hover:text-terracotta dark:hover:text-gold transition-colors">Offers &amp; Coupons</a></li>
            </ul>
          </div>
          <div>
            <h3 class="font-display text-lg font-semibold text-espresso dark:text-white mb-4">Guest Care</h3>
            <ul class="space-y-2.5 text-sm text-umber dark:text-[#B9AEA1]">
              <li><a href="/reserve" class="hover:text-terracotta dark:hover:text-gold transition-colors">Table Reservations</a></li>
              <li><a href="/track" class="hover:text-terracotta dark:hover:text-gold transition-colors">Live Order Tracking</a></li>
              <li><a href="/orders" class="hover:text-terracotta dark:hover:text-gold transition-colors">Order History</a></li>
              <li><a href="/reviews" class="hover:text-terracotta dark:hover:text-gold transition-colors">Customer Reviews</a></li>
              <li><a href="/about" class="hover:text-terracotta dark:hover:text-gold transition-colors">Our Story</a></li>
            </ul>
          </div>
          <div>
            <h3 class="font-display text-lg font-semibold text-espresso dark:text-white mb-4">First Order Perk</h3>
            <p class="text-sm text-umber dark:text-[#B9AEA1] mb-3">Use code below at checkout for <strong>20% off</strong> your first wood-fired order.</p>
            <button type="button" onclick="navigator.clipboard?.writeText('WELCOME20'); window.Mochizza.toast('Copied code WELCOME20!')"
                    class="w-full rounded-2xl border-2 border-dashed border-terracotta/50 bg-white dark:bg-obsidian px-4 py-3 text-center font-mono text-sm font-bold tracking-widest text-terracotta dark:text-gold hover:bg-terracotta/5 transition-colors">
              WELCOME20
            </button>
            <div class="mt-4 flex items-center gap-3 text-xs text-umber">
              <a href="/sitemap.xml" class="hover:underline">Sitemap</a>
              <span>·</span>
              <a href="/robots.txt" class="hover:underline">Robots.txt</a>
              <span>·</span>
              <a href="/admin" class="hover:underline">Admin</a>
            </div>
          </div>
        </div>
        <div class="mt-12 pt-6 border-t border-espresso/10 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-umber">
          <p>© ${new Date().getFullYear()} MOCHIZZA Artisan Kitchen. All rights reserved.</p>
          <p>Online Payments &amp; Cash on Delivery · Encrypted Checkout · Mobile Optimized</p>
        </div>
      </div>
    `;
  }

  // --- Mobile Bottom Bar ---
  function renderMobileBar() {
    if (document.body.dataset.hideMobileBar === 'true') return;
    document.body.classList.add('has-mobile-bar');
    let bar = document.getElementById('mobile-bottom-bar');
    if (!bar) {
      bar = document.createElement('nav');
      bar.id = 'mobile-bottom-bar';
      bar.setAttribute('aria-label', 'Mobile navigation');
      document.body.appendChild(bar);
    }
    const path = window.location.pathname;
    const links = [
      { href: '/', label: 'Home', icon: Icons.home },
      { href: '/menu', label: 'Menu', icon: Icons.utensils },
      { href: '/reserve', label: 'Reserve', icon: Icons.calendar },
      { href: '/track', label: 'Track', icon: Icons.truck },
      { href: state.user ? '/account' : '/login', label: state.user ? 'Account' : 'Sign In', icon: Icons.user }
    ];
    bar.className = 'fixed bottom-0 left-0 right-0 z-40 md:hidden nav-glass border-t border-espresso/10 dark:border-white/10';
    bar.innerHTML = `
      <div class="grid grid-cols-5 h-[66px]">
        ${links.map((l) => {
          const active = l.href === '/' ? path === '/' : path.startsWith(l.href);
          return `<a href="${l.href}" class="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${active ? 'text-terracotta dark:text-gold' : 'text-umber dark:text-[#A99E92]'}">${l.icon}<span>${l.label}</span></a>`;
        }).join('')}
      </div>
    `;
  }

  // --- Scroll Reveal ---
  function observeReveals() {
    const els = document.querySelectorAll('.reveal:not(.is-visible)');
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) {
      els.forEach((e) => e.classList.add('is-visible'));
      return;
    }
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    els.forEach((e) => obs.observe(e));
  }

  async function logout() {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch {}
    state.user = null;
    state.wishlistIds = new Set();
    toast('Signed out successfully.');
    setTimeout(() => { window.location.href = '/'; }, 350);
  }

  async function init() {
    if (state.initialized) return state;
    applyTheme(getTheme());
    renderHeader();
    renderFooter();
    renderMobileBar();
    observeReveals();

    try {
      const data = await api('/api/auth/me');
      if (data.user) {
        state.user = data.user;
        state.wishlistIds = new Set((data.wishlistIds || []).map(Number));
        if (data.cart) state.cart = data.cart;
      } else {
        await refreshCart();
      }
    } catch {
      await refreshCart();
    }

    state.initialized = true;
    renderHeader();
    renderMobileBar();
    updateCartBadges();
    renderCartDrawer();
    document.dispatchEvent(new CustomEvent('mochizza:ready', { detail: state }));
    return state;
  }

  window.Mochizza = {
    Icons,
    state,
    api,
    money,
    escapeHtml,
    safeImg,
    dietaryBadge,
    spiceBadge,
    statusBadge,
    stars,
    initials,
    logoMarkup,
    toast,
    toggleTheme,
    applyTheme,
    getTheme,
    readGuestCart,
    clearGuestCart,
    refreshCart,
    addToCart,
    updateCartQty,
    clearCart,
    openCartDrawer,
    closeCartDrawer,
    toggleWishlist,
    toggleMobileMenu,
    dishCard,
    observeReveals,
    logout,
    init,
    FREE_DELIVERY_MIN
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
