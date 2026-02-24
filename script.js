// ========================================
// SCRIPT - Loja de Flores e Cestas
// ========================================

// --- Product Data ---
// Carrega produtos do Supabase (nuvem). Fallback: localStorage → DEFAULT_PRODUCTS.
let products = [];

// --- WhatsApp Config ---
const WHATSAPP_NUMBER = "554598346650";
const WHATSAPP_CATALOG = "https://wa.me/c/554598346650";

// --- State ---
let cart = JSON.parse(localStorage.getItem('cart')) || [];
let activeFilter = 'todos';
let modalQty = 1;

// --- DOM Elements ---
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// --- Initialize ---
document.addEventListener('DOMContentLoaded', async () => {
    // Tenta carregar do Supabase
    const fromDB = await getProductsFromDB();
    if (fromDB && fromDB.length > 0) {
        products = fromDB;
        // Atualiza cache local para uso offline
        localStorage.setItem('admin_products', JSON.stringify(products));
    } else {
        // Fallback: localStorage → DEFAULT_PRODUCTS
        const cached = localStorage.getItem('admin_products');
        products = cached ? JSON.parse(cached) : DEFAULT_PRODUCTS;
    }

    renderProducts();
    updateCartUI();
    setupEventListeners();
    setupScrollEffects();
});

// --- Render Products ---
function renderProducts(filter = 'todos') {
    const grid = $('#products-grid');
    if (!grid) return;

    const filtered = filter === 'todos'
        ? products
        : products.filter(p => p.category === filter);

    grid.innerHTML = filtered.map(product => `
    <article class="product-card reveal" data-id="${product.id}" onclick="openProductModal(${product.id})">
      <div class="product-card__img-wrapper">
        <img class="product-card__img" src="${product.image}" alt="${product.name}" loading="lazy">
        ${product.tag ? `<span class="product-card__tag">${product.tag}</span>` : ''}
        <button class="product-card__quick-add" onclick="event.stopPropagation(); addToCart(${product.id})" title="Adicionar ao carrinho">+</button>
      </div>
      <div class="product-card__body">
        <span class="product-card__category">${getCategoryLabel(product.category)}</span>
        <h3 class="product-card__name">${product.name}</h3>
        <p class="product-card__desc">${product.description}</p>
        <div class="product-card__footer">
          <span class="product-card__price">R$ ${product.price.toFixed(2).replace('.', ',')}</span>
          <button class="product-card__btn" onclick="event.stopPropagation(); addToCart(${product.id})">
            <span>+</span> Adicionar
          </button>
        </div>
      </div>
    </article>
  `).join('');

    // Re-trigger scroll reveals
    setTimeout(() => {
        $$('.reveal').forEach(el => {
            const observer = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        el.classList.add('visible');
                        observer.unobserve(el);
                    }
                });
            }, { threshold: 0.1 });
            observer.observe(el);
        });
    }, 100);
}

function getCategoryLabel(cat) {
    const labels = {
        buques: '🌹 Buquês',
        noiva: '👰 Noiva',
        bombom: '🍫 Bombom',
        cafe: '☕ Café da Manhã',
        cestas: '🎁 Cestas',
        frios: '🧀 Frios',
        canecas: '☕ Canecas',
        adicionais: '➕ Adicionais'
    };
    return labels[cat] || cat;
}

// --- Filters ---
function setFilter(filter) {
    activeFilter = filter;
    $$('.filter-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelector(`.filter-btn[data-filter="${filter}"]`).classList.add('active');
    renderProducts(filter);
}

// --- Cart Functions ---
function addToCart(productId, qty = 1) {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    const existingItem = cart.find(item => item.id === productId);
    if (existingItem) {
        existingItem.qty += qty;
    } else {
        cart.push({ id: productId, qty: qty });
    }

    saveCart();
    updateCartUI();
    showToast(`${product.name} adicionado ao carrinho! 🛒`);
}

function removeFromCart(productId) {
    cart = cart.filter(item => item.id !== productId);
    saveCart();
    updateCartUI();
}

function updateCartQty(productId, delta) {
    const item = cart.find(i => i.id === productId);
    if (!item) return;

    item.qty += delta;
    if (item.qty <= 0) {
        removeFromCart(productId);
        return;
    }

    saveCart();
    updateCartUI();
}

function saveCart() {
    localStorage.setItem('cart', JSON.stringify(cart));
}

function getCartTotal() {
    return cart.reduce((total, item) => {
        const product = products.find(p => p.id === item.id);
        return total + (product ? product.price * item.qty : 0);
    }, 0);
}

function getCartItemCount() {
    return cart.reduce((count, item) => count + item.qty, 0);
}

// --- Update Cart UI ---
function updateCartUI() {
    // Badge
    const badge = $('.btn-cart__badge');
    const count = getCartItemCount();
    if (badge) {
        badge.textContent = count;
        badge.classList.toggle('hidden', count === 0);
    }

    // Cart Items
    const itemsContainer = $('.cart-drawer__items');
    if (!itemsContainer) return;

    if (cart.length === 0) {
        itemsContainer.innerHTML = `
      <div class="cart-drawer__empty">
        <div class="cart-drawer__empty-icon">🛒</div>
        <div class="cart-drawer__empty-text">Seu carrinho está vazio</div>
        <div class="cart-drawer__empty-hint">Adicione produtos para começar</div>
      </div>
    `;
    } else {
        itemsContainer.innerHTML = cart.map(item => {
            const product = products.find(p => p.id === item.id);
            if (!product) return '';
            return `
        <div class="cart-item" data-id="${item.id}">
          <img class="cart-item__img" src="${product.image}" alt="${product.name}">
          <div class="cart-item__info">
            <div class="cart-item__name">${product.name}</div>
            <div class="cart-item__price">R$ ${(product.price * item.qty).toFixed(2).replace('.', ',')}</div>
            <div class="cart-item__controls">
              <button class="cart-item__qty-btn" onclick="updateCartQty(${item.id}, -1)">−</button>
              <span class="cart-item__qty">${item.qty}</span>
              <button class="cart-item__qty-btn" onclick="updateCartQty(${item.id}, 1)">+</button>
            </div>
          </div>
          <button class="cart-item__remove" onclick="removeFromCart(${item.id})" title="Remover">✕</button>
        </div>
      `;
        }).join('');
    }

    // Count
    const drawerCount = $('.cart-drawer__count');
    if (drawerCount) drawerCount.textContent = count;

    // Total
    const totalEl = $('.cart-drawer__total-value');
    if (totalEl) totalEl.textContent = `R$ ${getCartTotal().toFixed(2).replace('.', ',')}`;

    // Checkout button
    const checkoutBtn = $('.cart-drawer__checkout');
    if (checkoutBtn) checkoutBtn.disabled = cart.length === 0;
}

// --- Product Modal ---
function openProductModal(productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    modalQty = 1;
    const overlay = $('#product-modal');
    const mainImg = overlay.querySelector('.modal__img');

    mainImg.src = product.image;
    mainImg.alt = product.name;
    overlay.querySelector('.modal__category').textContent = getCategoryLabel(product.category);
    overlay.querySelector('.modal__name').textContent = product.name;
    overlay.querySelector('.modal__desc').textContent = product.description;
    overlay.querySelector('.modal__price').innerHTML = `R$ ${product.price.toFixed(2).replace('.', ',')} <small>/ unidade</small>`;
    overlay.querySelector('.modal__qty-value').textContent = modalQty;
    overlay.querySelector('.modal__add-btn').onclick = () => {
        addToCart(productId, modalQty);
        closeProductModal();
    };

    // Galeria de thumbnails (só se o produto tiver múltiplas imagens)
    let gallery = overlay.querySelector('.modal__gallery');
    if (!gallery) {
        gallery = document.createElement('div');
        gallery.className = 'modal__gallery';
        overlay.querySelector('.modal__img-wrapper').appendChild(gallery);
    }

    if (product.images && product.images.length > 1) {
        gallery.innerHTML = product.images.map((src, i) => `
            <img src="${src}" class="modal__thumb${i === 0 ? ' active' : ''}" alt="Foto ${i + 1}" 
                 onclick="switchModalImg('${src}', this)">
        `).join('');
        gallery.style.display = 'flex';
    } else {
        gallery.innerHTML = '';
        gallery.style.display = 'none';
    }

    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function switchModalImg(src, thumb) {
    $('#product-modal .modal__img').src = src;
    document.querySelectorAll('.modal__thumb').forEach(t => t.classList.remove('active'));
    thumb.classList.add('active');
}

function closeProductModal() {
    $('#product-modal').classList.remove('active');
    document.body.style.overflow = '';
}

function changeModalQty(delta) {
    modalQty = Math.max(1, modalQty + delta);
    $('.modal__qty-value').textContent = modalQty;
}

// --- Cart Drawer ---
function openCart() {
    $('.cart-overlay').classList.add('active');
    $('.cart-drawer').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeCart() {
    $('.cart-overlay').classList.remove('active');
    $('.cart-drawer').classList.remove('active');
    document.body.style.overflow = '';
}

// --- Google Ads Conversion Tracking ---
function trackGoogleAdsConversion(type) {
    // Registra evento de conversão no Google Ads
    if (typeof gtag !== 'undefined') {
        gtag('event', 'conversion', {
            'send_to': 'AW-17585618257',
            'event_category': 'WhatsApp',
            'event_label': type
        });
    }
}

// Rastreia clique em qualquer link de WhatsApp da página
function trackWhatsAppClick(type) {
    trackGoogleAdsConversion(type || 'contato_direto');
}

// --- WhatsApp Checkout ---
function checkoutWhatsApp() {
    if (cart.length === 0) return;

    // ✅ Rastreia conversão no Google Ads
    trackGoogleAdsConversion('pedido_carrinho');

    let message = "🌸 *Olá! Gostaria de fazer um pedido:*\n\n";

    cart.forEach(item => {
        const product = products.find(p => p.id === item.id);
        if (product) {
            const subtotal = product.price * item.qty;
            message += `▸ *${product.name}*\n`;
            message += `   Qtd: ${item.qty} × R$ ${product.price.toFixed(2).replace('.', ',')} = R$ ${subtotal.toFixed(2).replace('.', ',')}\n\n`;
        }
    });

    const total = getCartTotal();
    message += `━━━━━━━━━━━━━━━\n`;
    message += `💰 *Total: R$ ${total.toFixed(2).replace('.', ',')}*\n\n`;
    message += `Aguardo confirmação! 😊`;

    const encoded = encodeURIComponent(message);
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encoded}`;

    window.open(url, '_blank');
}

// --- Toast ---
function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.innerHTML = `✅ ${message}`;
    toast.classList.add('active');

    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
        toast.classList.remove('active');
    }, 2500);
}

// --- Event Listeners ---
function setupEventListeners() {
    // Product modal close
    const modalOverlay = $('#product-modal');
    if (modalOverlay) {
        modalOverlay.addEventListener('click', (e) => {
            if (e.target === modalOverlay) closeProductModal();
        });
    }

    // Cart overlay close
    const cartOverlay = $('.cart-overlay');
    if (cartOverlay) {
        cartOverlay.addEventListener('click', closeCart);
    }

    // Keyboard
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeProductModal();
            closeCart();
        }
    });

    // Smooth scroll for anchor links
    $$('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });
}

// --- Scroll Effects ---
function setupScrollEffects() {
    // Header scroll effect
    const header = $('.header');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }
    });

    // Reveal on scroll
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });

    $$('.reveal').forEach(el => observer.observe(el));
}
