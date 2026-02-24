// ========================================
// ADMIN.JS — Imperial Cestas
// ========================================

// --- Credentials (secret) ---
const ADMIN_USER = 'imperialcestas';
const ADMIN_PASS = '@imperial2026';
const SESSION_KEY = 'imperial_admin_session';
const PRODUCTS_KEY = 'admin_products';

// --- Default products: carregado de catalog.js (fonte única da verdade) ---
// DEFAULT_PRODUCTS é definido em catalog.js, carregado antes deste script.

// --- State ---
let adminProducts = [];
let filterText = '';
let filterCat = 'todos';
let editingId = null;
let confirmCallback = null;

// ========================================
// INIT
// ========================================
document.addEventListener('DOMContentLoaded', () => {
    // Check existing session
    if (sessionStorage.getItem(SESSION_KEY) === 'true') {
        enterAdmin();
    }
});

// ========================================
// LOGIN
// ========================================
function handleLogin(e) {
    e.preventDefault();
    const user = document.getElementById('login-user').value.trim();
    const pass = document.getElementById('login-pass').value;
    const errorEl = document.getElementById('login-error');

    if (user === ADMIN_USER && pass === ADMIN_PASS) {
        sessionStorage.setItem(SESSION_KEY, 'true');
        errorEl.classList.add('hidden');
        enterAdmin();
    } else {
        errorEl.classList.remove('hidden');
        document.getElementById('login-pass').value = '';
        document.getElementById('login-pass').focus();
    }
}

function handleLogout() {
    showConfirm('Sair do admin?', 'Você será desconectado da área administrativa.', () => {
        sessionStorage.removeItem(SESSION_KEY);
        document.getElementById('admin-panel').classList.add('hidden');
        document.getElementById('login-screen').classList.remove('hidden');
        document.getElementById('login-user').value = '';
        document.getElementById('login-pass').value = '';
    });
}

function enterAdmin() {
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('admin-panel').classList.remove('hidden');
    loadProducts();
}

function togglePassword() {
    const input = document.getElementById('login-pass');
    input.type = input.type === 'password' ? 'text' : 'password';
}

// ========================================
// PRODUCTS DATA
// ========================================
async function loadProducts() {
    // Tenta carregar do Supabase primeiro (Fonte da verdade)
    const fromDB = await getProductsFromDB();
    if (fromDB && fromDB.length > 0) {
        adminProducts = fromDB;
        // Não salvamos mais no localStorage para evitar QuotaExceededError
    } else {
        // Fallback: DEFAULT_PRODUCTS (catálogo inicial)
        adminProducts = [...DEFAULT_PRODUCTS];
    }
    renderProductsTable();
    updateStats();
}

async function saveProducts() {
    // Salva no Supabase (Fonte da verdade)
    const ok = await saveProductsToDB(adminProducts);
    if (!ok) {
        showToastAdmin('⚠️ Erro ao salvar no servidor. Verifique sua conexão.', 'warning');
        return false;
    } else {
        showToastAdmin('✅ Mudanças sincronizadas no servidor.');
        return true;
    }
}

function updateStats() {
    document.getElementById('stat-total').textContent = adminProducts.length;
}

// ========================================
// RENDER TABLE
// ========================================
const CATEGORY_LABELS = {
    buques: '🌹 Buquês', noiva: '👰 Noiva', bombom: '🍫 Bombom',
    cafe: '☕ Café', cestas: '🎁 Cestas', frios: '🧀 Frios',
    canecas: '☕ Canecas', adicionais: '➕ Adicionais'
};

function renderProductsTable() {
    const tbody = document.getElementById('products-table-body');
    const emptyEl = document.getElementById('table-empty');

    let list = adminProducts;

    if (filterText) {
        const q = filterText.toLowerCase();
        list = list.filter(p => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
    }
    if (filterCat !== 'todos') {
        list = list.filter(p => p.category === filterCat);
    }

    if (list.length === 0) {
        tbody.innerHTML = '';
        emptyEl.classList.remove('hidden');
    } else {
        emptyEl.classList.add('hidden');
        tbody.innerHTML = list.map(p => `
            <tr>
                <td><img class="table-product-img" src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" onerror="this.src='data:image/svg+xml,<svg xmlns=\\'http://www.w3.org/2000/svg\\' width=\\'52\\' height=\\'52\\'><rect width=\\'52\\' height=\\'52\\' fill=\\'%23f3f4f6\\'/><text x=\\'50%25\\' y=\\'50%25\\' dominant-baseline=\\'middle\\' text-anchor=\\'middle\\' font-size=\\'20\\'>🖼️</text></svg>'"></td>
                <td class="table-product-name" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</td>
                <td class="table-category">${CATEGORY_LABELS[p.category] || p.category}</td>
                <td class="table-price">R$ ${p.price.toFixed(2).replace('.', ',')}</td>
                <td>${p.tag ? `<span class="table-tag">${escapeHtml(p.tag)}</span>` : '<span style="color:#d1d5db">—</span>'}</td>
                <td>
                    <div class="table-actions">
                        <button class="btn-edit" onclick="editProduct(${p.id})">✏️ Editar</button>
                        <button class="btn-delete" onclick="deleteProduct(${p.id})">🗑️ Excluir</button>
                    </div>
                </td>
            </tr>
        `).join('');
    }
}

function filterProductsAdmin(val) {
    filterText = val;
    renderProductsTable();
}

function filterCategoryAdmin(val) {
    filterCat = val;
    renderProductsTable();
}

// ========================================
// CRUD
// ========================================
function editProduct(id) {
    const product = adminProducts.find(p => p.id === id);
    if (!product) return;

    editingId = id;
    document.getElementById('edit-id').value = id;
    document.getElementById('f-name').value = product.name;
    document.getElementById('f-price').value = product.price;
    document.getElementById('f-category').value = product.category;
    document.getElementById('f-tag').value = product.tag || '';
    document.getElementById('f-desc').value = product.description;

    // Detecta se é base64 (foto local) ou URL
    if (product.image && product.image.startsWith('data:')) {
        switchImgTab('upload');
        // Na aba de upload, mostramos o preview diretamente
        document.getElementById('f-image').value = product.image;
        previewImage(product.image);
    } else {
        switchImgTab('url');
        document.getElementById('f-image-url-display').value = product.image || '';
        document.getElementById('f-image').value = product.image || '';
        previewImage(product.image);
    }

    document.getElementById('form-card-title').textContent = 'Editar Produto';
    document.getElementById('btn-save').textContent = '💾 Salvar Alterações';
    showSection('add');
}

async function saveProduct(e) {
    e.preventDefault();

    const name = document.getElementById('f-name').value.trim();
    const price = parseFloat(document.getElementById('f-price').value);
    const category = document.getElementById('f-category').value;
    const tag = document.getElementById('f-tag').value.trim();
    const desc = document.getElementById('f-desc').value.trim();

    // Pega o valor atual do campo hidden (que pode ser URL ou base64 temporário)
    let image = document.getElementById('f-image').value.trim();
    if (!image) { showToastAdmin('❌ Adicione uma imagem ao produto.'); return; }

    // Bloqueia o botão para evitar múltiplos cliques
    const btnSave = document.getElementById('btn-save');
    const originalText = btnSave.textContent;
    btnSave.disabled = true;
    btnSave.textContent = '⏳ Salvando...';

    try {
        if (editingId) {
            // Update existing
            const idx = adminProducts.findIndex(p => p.id === editingId);
            if (idx !== -1) {
                adminProducts[idx] = { id: editingId, name, price, category, tag, description: desc, image };
            }
            showToastAdmin('✅ Produto atualizado!');
        } else {
            // Add new
            const newId = adminProducts.length > 0 ? Math.max(...adminProducts.map(p => p.id)) + 1 : 1;
            adminProducts.push({ id: newId, name, price, category, tag, description: desc, image });
            showToastAdmin('✅ Produto adicionado!');
        }

        await saveProducts();
        updateStats();
        resetForm();
        showSection('products');
        renderProductsTable();
    } catch (err) {
        showToastAdmin('❌ Erro ao salvar produto.');
    } finally {
        btnSave.disabled = false;
        btnSave.textContent = originalText;
    }
}

function deleteProduct(id) {
    const product = adminProducts.find(p => p.id === id);
    if (!product) return;

    showConfirm(
        'Excluir produto?',
        `"${product.name}" será removido do catálogo.`,
        () => {
            adminProducts = adminProducts.filter(p => p.id !== id);
            saveProducts();
            updateStats();
            renderProductsTable();
            showToastAdmin('🗑️ Produto excluído.');
        }
    );
}

function cancelEdit() {
    resetForm();
    showSection('products');
}

function resetForm() {
    editingId = null;
    document.getElementById('product-form').reset();
    document.getElementById('edit-id').value = '';
    document.getElementById('f-image').value = '';
    document.getElementById('form-card-title').textContent = 'Novo Produto';
    document.getElementById('btn-save').textContent = '💾 Salvar Produto';
    document.getElementById('img-preview').classList.add('hidden');
    document.getElementById('img-placeholder').classList.remove('hidden');
    // Limpa o input de arquivo
    const fileInput = document.getElementById('f-image-file');
    if (fileInput) fileInput.value = '';
}

// ========================================
// SETTINGS
// ========================================
function resetProducts() {
    showConfirm(
        'Resetar catálogo?',
        'Todas as alterações serão perdidas e o catálogo voltará ao estado original da Imperial Cestas.',
        () => {
            adminProducts = [...DEFAULT_PRODUCTS];
            saveProducts();
            renderProductsTable();
            updateStats();
            showToastAdmin('🔄 Catálogo resetado para o padrão.');
        }
    );
}

function exportProducts() {
    const data = JSON.stringify(adminProducts, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'catalogo-imperial-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    URL.revokeObjectURL(url);
    showToastAdmin('📋 Catálogo exportado!');
}

function importProducts(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const imported = JSON.parse(e.target.result);
            if (!Array.isArray(imported)) throw new Error('Formato inválido');
            showConfirm(
                'Importar catálogo?',
                `${imported.length} produtos serão importados. O catálogo atual será substituído.`,
                () => {
                    adminProducts = imported;
                    saveProducts();
                    renderProductsTable();
                    updateStats();
                    showToastAdmin(`✅ ${imported.length} produtos importados!`);
                }
            );
        } catch {
            showToastAdmin('❌ Arquivo JSON inválido.');
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

// ========================================
// UI HELPERS
// ========================================
function showSection(name) {
    // Hide all sections
    document.querySelectorAll('.section-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.sidebar__nav-item').forEach(el => el.classList.remove('active'));

    const titles = {
        products: { title: 'Gerenciar Produtos', sub: 'Adicione, edite ou remova produtos da loja' },
        add: { title: editingId ? 'Editar Produto' : 'Novo Produto', sub: editingId ? 'Altere os dados do produto' : 'Preencha os dados do novo produto' },
        settings: { title: 'Configurações', sub: 'Backup, importação e restauração do catálogo' }
    };

    const t = titles[name];
    if (t) {
        document.getElementById('section-title').textContent = t.title;
        document.getElementById('section-subtitle').textContent = t.sub;
    }

    const sectionEl = document.getElementById('section-' + name);
    const navEl = document.getElementById('nav-' + name);
    if (sectionEl) sectionEl.classList.remove('hidden');
    if (navEl) navEl.classList.add('active');
}

function previewImage(url) {
    const img = document.getElementById('img-preview');
    const placeholder = document.getElementById('img-placeholder');
    const clearBtn = document.getElementById('btn-clear-img');

    if (!url) {
        img.classList.add('hidden');
        placeholder.classList.remove('hidden');
        if (clearBtn) clearBtn.classList.add('hidden');
        return;
    }

    img.onload = () => {
        img.classList.remove('hidden');
        placeholder.classList.add('hidden');
        if (clearBtn) clearBtn.classList.remove('hidden');
    };
    img.onerror = () => {
        img.classList.add('hidden');
        placeholder.classList.remove('hidden');
        if (clearBtn) clearBtn.classList.add('hidden');
    };
    img.src = url;
}

function showToastAdmin(message) {
    const toast = document.getElementById('admin-toast');
    toast.textContent = message;
    toast.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.add('hidden'), 3000);
}

function showConfirm(title, desc, callback) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-desc').textContent = desc;
    document.getElementById('confirm-overlay').classList.remove('hidden');
    confirmCallback = callback;
    document.getElementById('confirm-btn').onclick = () => {
        // Salva o callback ANTES de fechar (closeConfirm zera confirmCallback)
        const cb = confirmCallback;
        closeConfirm();
        if (cb) cb();
    };
}

function closeConfirm() {
    document.getElementById('confirm-overlay').classList.add('hidden');
    confirmCallback = null;
}

// ========================================
// UPLOAD DE FOTO DO COMPUTADOR
// ========================================
async function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    // Feedback visual imediato
    const area = document.getElementById('upload-area');
    const textEl = area.querySelector('.upload-area__text');
    const hintEl = area.querySelector('.upload-area__hint');
    const originalText = textEl.textContent;
    const originalHint = hintEl.textContent;

    textEl.textContent = '⏳ Fazendo upload...';
    hintEl.textContent = 'Enviando para o servidor seguro';

    try {
        const publicUrl = await uploadImageToDB(file);

        if (publicUrl) {
            textEl.textContent = '✅ ' + file.name;
            hintEl.textContent = 'Upload concluído com sucesso!';

            document.getElementById('f-image').value = publicUrl;
            previewImage(publicUrl);
            showToastAdmin('📸 Foto enviada com sucesso!');
        } else {
            throw new Error('Erro no upload');
        }
    } catch (err) {
        textEl.textContent = originalText;
        hintEl.textContent = '❌ Falha no upload. Tente novamente.';
        showToastAdmin('❌ Erro ao enviar a foto para o servidor.');
        event.target.value = '';
    }
}

function switchImgTab(tab) {
    const uploadDiv = document.getElementById('img-input-upload');
    const urlDiv = document.getElementById('img-input-url');
    const tabUpload = document.getElementById('tab-upload');
    const tabUrl = document.getElementById('tab-url');

    if (tab === 'upload') {
        uploadDiv.classList.remove('hidden');
        urlDiv.classList.add('hidden');
        tabUpload.classList.add('active');
        tabUrl.classList.remove('active');
    } else {
        uploadDiv.classList.add('hidden');
        urlDiv.classList.remove('hidden');
        tabUrl.classList.add('active');
        tabUpload.classList.remove('active');
    }
    // Limpa imagem ao trocar de aba
    clearImage();
}

function syncImageUrl(val) {
    document.getElementById('f-image').value = val;
    previewImage(val);
}

function clearImage() {
    const hiddenInput = document.getElementById('f-image');
    if (hiddenInput) hiddenInput.value = '';

    const urlDisplay = document.getElementById('f-image-url-display');
    if (urlDisplay) urlDisplay.value = '';

    const fileInput = document.getElementById('f-image-file');
    if (fileInput) fileInput.value = '';

    // Reset upload area text
    const area = document.getElementById('upload-area');
    if (area) {
        const textEl = area.querySelector('.upload-area__text');
        const hintEl = area.querySelector('.upload-area__hint');
        if (textEl) textEl.textContent = 'Clique para escolher uma foto';
        if (hintEl) hintEl.textContent = 'JPG, PNG, WEBP — máx. 5MB';
    }

    // Esconde preview e botão limpar
    const imgPreview = document.getElementById('img-preview');
    const placeholder = document.getElementById('img-placeholder');
    const clearBtn = document.getElementById('btn-clear-img');

    if (imgPreview) imgPreview.classList.add('hidden');
    if (placeholder) placeholder.classList.remove('hidden');
    if (clearBtn) clearBtn.classList.add('hidden');
}

function escapeHtml(str) {
    if (typeof str !== 'string') return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Close confirm on overlay click
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('confirm-overlay').addEventListener('click', function (e) {
        if (e.target === this) closeConfirm();
    });
});
