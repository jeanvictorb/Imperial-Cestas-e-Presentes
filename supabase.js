// ========================================
// SUPABASE.JS — Integração com banco de dados na nuvem
// Imperial Cestas — Foz do Iguaçu
// ========================================

const SUPABASE_URL = 'https://btwmplvqiniscyemxwws.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ0d21wbHZxaW5pc2N5ZW14d3dzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE4NjU5MTYsImV4cCI6MjA4NzQ0MTkxNn0.9VHlM9eg0Xk-1u1aHK2xqf_9MS4RTXUkcDKvv7xtQL8';
const STORAGE_BUCKET = 'produtos';
const STORAGE_BASE_URL = `${SUPABASE_URL}/storage/v1/object/public/${STORAGE_BUCKET}`;

const SUPABASE_HEADERS = {
    'Content-Type': 'application/json',
    'apikey': SUPABASE_ANON_KEY,
    'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
    'Prefer': 'return=representation'
};

// ----------------------------------------
// Lê todos os produtos do banco
// Retorna array de produtos ou null em caso de erro
// ----------------------------------------
async function getProductsFromDB() {
    try {
        const resp = await fetch(
            `${SUPABASE_URL}/rest/v1/products?select=*&order=id.asc`,
            { headers: SUPABASE_HEADERS }
        );
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const data = await resp.json();
        // Converte campo images de JSON string para array (se necessário)
        return data.map(p => ({
            ...p,
            price: parseFloat(p.price),
            images: p.images ? (Array.isArray(p.images) ? p.images : p.images) : undefined
        }));
    } catch (err) {
        console.warn('[Supabase] Erro ao carregar produtos:', err);
        return null;
    }
}

// ----------------------------------------
// Salva o catálogo completo no banco
// Apaga todos os registros e reinsere (substituição completa)
// ----------------------------------------
async function saveProductsToDB(products) {
    try {
        // 1. Apaga todos os produtos atuais
        const delResp = await fetch(
            `${SUPABASE_URL}/rest/v1/products?id=gte.0`,
            {
                method: 'DELETE',
                headers: SUPABASE_HEADERS
            }
        );
        if (!delResp.ok) throw new Error(`DELETE falhou: HTTP ${delResp.status}`);

        // 2. Reinsere todos os produtos atualizados
        const rows = products.map(p => ({
            id: p.id,
            name: p.name,
            price: p.price,
            category: p.category,
            tag: p.tag || '',
            description: p.description || '',
            image: p.image || '',
            images: p.images ? p.images : null
        }));

        const insResp = await fetch(
            `${SUPABASE_URL}/rest/v1/products`,
            {
                method: 'POST',
                headers: SUPABASE_HEADERS,
                body: JSON.stringify(rows)
            }
        );
        if (!insResp.ok) {
            const errText = await insResp.text();
            throw new Error(`INSERT falhou: HTTP ${insResp.status} — ${errText}`);
        }
        return true;
    } catch (err) {
        console.error('[Supabase] Erro ao salvar produtos:', err);
        return false;
    }
}

// ----------------------------------------
// Faz upload de um arquivo de imagem para o Supabase Storage
// Recebe um objeto File e retorna a URL pública ou null em caso de erro
// ----------------------------------------
async function uploadImageToDB(file) {
    try {
        const filename = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const resp = await fetch(
            `${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}/${encodeURIComponent(filename)}`,
            {
                method: 'POST',
                headers: {
                    'apikey': SUPABASE_ANON_KEY,
                    'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                    'Content-Type': file.type,
                    'x-upsert': 'true'
                },
                body: file
            }
        );
        if (!resp.ok) throw new Error(await resp.text());
        return `${STORAGE_BASE_URL}/${encodeURIComponent(filename)}`;
    } catch (err) {
        console.error('[Supabase Storage] Erro no upload:', err);
        return null;
    }
}
