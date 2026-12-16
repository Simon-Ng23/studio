import { dimensions, statuses, scentKey } from './model.js';

const SCHEMA_VERSION = 1;
const ID_RE = /^[a-zA-Z0-9_-]{1,100}$/;
const photoCache = new Map();
let seedCache = null;

function problem(status, message) {
  return Object.assign(new Error(message), { status });
}

function requireValue(ok, message, status = 400) {
  if (!ok) throw problem(status, message);
}

const cleanStr = (value, max = 240) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const cleanTags = value => [...new Set(Array.isArray(value) ? value.slice(0, 70).map(v => cleanStr(v, 120)).filter(Boolean) : [])];
const cleanDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') && Number.isFinite(Date.parse(value)) ? value : '';
const cleanHttps = value => {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : '';
  } catch {
    return '';
  }
};
const cleanUrls = value => [...new Set(Array.isArray(value) ? value.slice(0, 30).map(cleanHttps).filter(Boolean) : [])];
const requiredId = value => {
  requireValue(ID_RE.test(value ?? ''), '记录编号无效。');
  return value;
};

function cleanRecord(value, product = false) {
  requireValue(value && typeof value === 'object' && !Array.isArray(value), '记录格式无效。');
  const record = Object.fromEntries(
    ['brand', 'name', 'concentration', 'version', 'series', 'family', 'capacity', 'longevity', 'projection']
      .map(k => [k, cleanStr(value[k])])
  );
  requireValue(record.name && record.concentration && (product || record.brand), '请填写品牌、香水名称和浓度。');
  for (const key of ['top', 'heart', 'base', 'notes', 'accords', 'seasons', 'occasions']) {
    record[key] = cleanTags(value[key]);
  }
  for (const key of ['ingredients', 'review', 'description']) {
    record[key] = cleanStr(value[key], 16000);
  }
  const year = Number(value.year);
  record.year = Number.isInteger(year) && year >= 1000 && year <= 2100 ? year : null;
  record.weights = {};
  for (const [key] of dimensions) {
    const weight = Number(value.weights?.[key]);
    if (Number.isFinite(weight) && weight > 0 && weight <= 100) record.weights[key] = weight;
  }
  if (product) {
    Object.assign(record, {
      brandId: requiredId(value.brandId),
      officialName: cleanStr(value.officialName),
      market: cleanStr(value.market),
      stockStatus: cleanStr(value.stockStatus),
      inStock: typeof value.inStock === 'boolean' ? value.inStock : undefined,
      ingredientsSource: cleanHttps(value.ingredientsSource),
      imageAlt: cleanStr(value.imageAlt),
      city: cleanStr(value.city),
      concentrationNote: cleanStr(value.concentrationNote),
      relatedId: ID_RE.test(value.relatedId ?? '') ? value.relatedId : undefined,
      sizes: Array.isArray(value.sizes) ? value.sizes.slice(0, 40).filter(p => p && typeof p === 'object').map(p => ({
        size: cleanStr(p.size),
        sku: cleanStr(p.sku),
        officialUrl: cleanHttps(p.officialUrl),
        imageUrl: cleanHttps(p.imageUrl),
        availability: cleanStr(p.availability)
      })) : undefined,
      weightSource: cleanStr(value.weightSource),
      scentId: cleanStr(value.scentId),
      groupId: cleanStr(value.groupId),
      variantGroup: cleanStr(value.variantGroup),
      productGroup: cleanStr(value.productGroup),
      status: value.status === 'historical' ? 'historical' : value.status === 'unverified' ? 'unverified' : 'current',
      availability: cleanStr(value.availability),
      perfumer: cleanStr(value.perfumer),
      checkedAt: cleanDate(value.checkedAt),
      officialUrl: cleanHttps(value.officialUrl),
      imageUrl: cleanHttps(value.imageUrl),
      imageSource: cleanHttps(value.imageSource),
      sources: cleanUrls(value.sources),
      variants: Array.isArray(value.variants) ? value.variants.slice(0, 30).filter(v => typeof v === 'string').map(v => requiredId(v)) : []
    });
    requireValue(!record.imageUrl || record.imageSource, '请为产品图片填写版本对应的来源链接。');
  } else {
    requireValue(Object.hasOwn(statuses, value.status), '请选择个人使用状态。');
    const rating = value.rating === '' || value.rating == null ? null : Number(value.rating);
    requireValue(rating === null || (Number.isInteger(rating) && rating >= 1 && rating <= 5), '个人评分必须为 1–5 星。');
    Object.assign(record, {
      status: value.status,
      rating,
      acquired: cleanDate(value.acquired),
      started: cleanDate(value.started),
      ended: cleanDate(value.ended),
      ssdPath: cleanStr(value.ssdPath, 500)
    });
    requireValue(!record.started || !record.ended || record.started <= record.ended, '使用结束日期须晚于开始日期。');
  }
  return record;
}

function cleanBrand(value, id) {
  const name = cleanStr(value?.name);
  requireValue(name, '请填写品牌名称。');
  return {
    id,
    name,
    founded: cleanStr(String(value.founded ?? '')),
    description: cleanStr(value.description, 10000),
    philosophy: cleanStr(value.philosophy, 10000),
    series: cleanTags(value.series),
    representatives: cleanTags(value.representatives),
    officialUrl: cleanHttps(value.officialUrl),
    sources: cleanUrls(value.sources)
  };
}

async function getSeed() {
  if (seedCache) return seedCache;
  const r = await fetch('./data/catalog.json');
  if (!r.ok) throw problem(500, '无法加载静态香水资料库。');
  seedCache = await r.json();
  return seedCache;
}

function loadOverlay() {
  const empty = { brands: {}, products: {}, hiddenProducts: [] };
  const raw = window.StudioStorage?.getItem('fragrance', 'overlay', empty);
  return raw && typeof raw === 'object' ? {
    brands: raw.brands || {},
    products: raw.products || {},
    hiddenProducts: Array.isArray(raw.hiddenProducts) ? raw.hiddenProducts : []
  } : empty;
}

function saveOverlay(overlay) {
  window.StudioStorage?.setItem('fragrance', 'overlay', overlay);
}

function loadEntries() {
  const raw = window.StudioStorage?.getItem('fragrance', 'entries', []);
  return Array.isArray(raw) ? raw : [];
}

function saveEntries(entries) {
  window.StudioStorage?.setItem('fragrance', 'entries', entries);
}

async function syncPhotoCache() {
  if (!window.StudioStorage) return;
  const rows = await window.StudioStorage.listMedia('fragrance');
  photoCache.clear();
  for (const row of rows) {
    if (row?.mediaKey && row.payload) {
      photoCache.set(row.mediaKey, row.payload);
    }
  }
}

export function photoSrc(entryId, photoId, size) {
  const key = `${entryId}/${photoId}`;
  const cached = photoCache.get(key);
  if (!cached) return '';
  return size === 'thumb'
    ? (cached.thumbDataUrl || cached.previewDataUrl || '')
    : (cached.previewDataUrl || cached.thumbDataUrl || '');
}

async function buildMergedState(includeHidden = false) {
  const [seed] = await Promise.all([getSeed(), syncPhotoCache()]);
  const overlay = loadOverlay();
  const entries = loadEntries();

  const brandMap = new Map();
  for (const b of seed.brands) brandMap.set(b.id, { ...b, revision: b.revision || 'seed' });
  for (const [id, b] of Object.entries(overlay.brands)) brandMap.set(id, b);
  const brands = [...brandMap.values()].sort((a, b) => a.id.localeCompare(b.id));
  const brandNames = new Map(brands.map(b => [b.id, b.name]));

  const hiddenSet = new Set(overlay.hiddenProducts);
  const productMap = new Map();
  for (const p of seed.products) {
    productMap.set(p.id, { ...p, brand: brandNames.get(p.brandId) || p.brand, revision: p.revision || 'seed:1' });
  }
  for (const [id, p] of Object.entries(overlay.products)) {
    productMap.set(id, { ...p, brand: brandNames.get(p.brandId) || p.brand });
  }

  const allProducts = [...productMap.values()].sort((a, b) => a.id.localeCompare(b.id));
  const products = allProducts.filter(p => !hiddenSet.has(p.id));
  const hiddenProducts = includeHidden ? allProducts.filter(p => hiddenSet.has(p.id)) : [];
  const scentIds = new Map(allProducts.map(p => [p.id, p.scentId]));

  return {
    schemaVersion: SCHEMA_VERSION,
    brands,
    products,
    hiddenProducts,
    entries: entries.map(e => ({ ...e, scentId: scentIds.get(e.productId) }))
  };
}

function parseBody(options) {
  const body = options?.body;
  if (!body) return { data: null, files: [] };
  if (body instanceof FormData) {
    let data;
    try {
      data = JSON.parse(body.get('record'));
    } catch {
      throw problem(400, '记录格式无效。');
    }
    const files = ['current', 'previous']
      .filter(k => body.has(k) || body.has(k + 'Thumb'))
      .map(k => ({ file: body.get(k), thumb: body.get(k + 'Thumb') }))
      .filter(p => p.file instanceof Blob || p.thumb instanceof Blob);
    return { data, files };
  }
  if (typeof body === 'string') {
    return { data: JSON.parse(body), files: [] };
  }
  return { data: body, files: [] };
}

async function storeCompressedPhotos(entryId, files) {
  const stored = [];
  for (const pair of files) {
    const src = pair.file instanceof Blob ? pair.file : pair.thumb;
    const compressed = await window.StudioStorage.compressImage(src, {
      maxEdge: 800,
      maxBytes: 100 * 1024
    });
    const photoId = crypto.randomUUID();
    const mediaKey = `${entryId}/${photoId}`;
    await window.StudioStorage.putMedia('fragrance', mediaKey, compressed);
    photoCache.set(mediaKey, compressed);
    stored.push({
      id: photoId,
      name: cleanStr(pair.file?.name || 'photo', 180),
      type: compressed.mimeType,
      size: compressed.byteSize,
      thumbType: compressed.mimeType
    });
  }
  return stored;
}

async function deleteUnusedPhotos(entryId, retiredPhotos) {
  for (const p of retiredPhotos) {
    const mediaKey = `${entryId}/${p.id}`;
    photoCache.delete(mediaKey);
    await window.StudioStorage?.deleteMedia('fragrance', mediaKey);
  }
}

async function saveEntry(id, options, restore = false) {
  const { data, files } = parseBody(options);
  const state = await buildMergedState(true);
  const entries = loadEntries();
  const existingIdx = entries.findIndex(e => e.id === id);
  const existing = existingIdx >= 0 ? entries[existingIdx] : null;

  if (restore && existing) return { skipped: true };
  if (existing && !restore) requireValue(data?.revision === existing.revision, '记录已在其他页面更新，请刷新后重试。', 409);
  else if (!existing && !restore) requireValue(!data?.revision, '记录已被删除，请刷新后重试。', 409);
  requireValue(files.length <= (restore ? 2 : 1), '每条记录一次可添加一张新照片。');

  const productId = data.productId ? requiredId(data.productId) : null;
  const product = productId ? state.products.find(p => p.id === productId) : null;
  requireValue(!productId || product, '关联的资料馆产品已不存在，请刷新。', 409);

  const values = cleanRecord(data);
  const key = scentKey(product ? { ...product, brand: product.brand || values.brand } : values);
  const duplicate = entries.find(e => {
    if (e.id === id) return false;
    const eProd = e.productId ? state.products.find(p => p.id === e.productId) : null;
    const eKey = scentKey(eProd ? { ...eProd, brand: eProd.brand || e.brand } : e);
    return eKey === key || (productId && e.productId === productId);
  });
  if (restore && duplicate) return { skipped: true };
  requireValue(!duplicate, '这个香水版本已在收藏里。', 409);

  const oldPhotos = Array.isArray(existing?.photos) ? existing.photos : [];
  const uploaded = await storeCompressedPhotos(id, files);
  let nextPhotos;
  if (uploaded.length) nextPhotos = [...uploaded, ...oldPhotos].slice(0, 2);
  else if (data.photoAction === 'restore' && oldPhotos.length === 2) nextPhotos = [...oldPhotos].reverse();
  else if (data.photoAction === 'official') nextPhotos = [];
  else nextPhotos = oldPhotos;

  const entry = {
    ...values,
    id,
    productId,
    createdAt: existing?.createdAt ?? (restore && /^\d{4}-\d\d-\d\dT/.test(data.createdAt ?? '') ? data.createdAt : new Date().toISOString()),
    revision: crypto.randomUUID(),
    photos: nextPhotos
  };

  if (existingIdx >= 0) entries[existingIdx] = entry;
  else entries.unshift(entry);
  saveEntries(entries);

  const retired = oldPhotos.filter(p => !nextPhotos.some(n => n.id === p.id));
  await deleteUnusedPhotos(id, retired);

  return { entry };
}

export async function localApi(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const cleanPath = String(path).split('?')[0];

  if (method === 'GET' && cleanPath === '/api/state') {
    return buildMergedState(false);
  }
  if (method === 'GET' && cleanPath === '/api/backup') {
    return buildMergedState(true);
  }
  if (method === 'POST' && cleanPath === '/api/backup/metadata') {
    const { data } = parseBody(options);
    requireValue(data?.schemaVersion === SCHEMA_VERSION, '备份版本不兼容。');
    requireValue(Array.isArray(data.products) && data.products.length <= 4000 && Array.isArray(data.brands) && data.brands.length <= 300, '备份格式无效或超出单次导入数量。');
    const overlay = loadOverlay();
    let added = 0;
    for (const b of data.brands) {
      const id = requiredId(b?.id);
      if (b.revision !== 'seed') {
        overlay.brands[id] = { ...cleanBrand(b, id), revision: crypto.randomUUID() };
        added++;
      }
    }
    const hiddenSet = new Set(overlay.hiddenProducts);
    for (const p of data.products) {
      const id = requiredId(p?.id);
      const isSeed = typeof p.revision === 'string' && p.revision.startsWith('seed:');
      if (!isSeed) {
        const cleaned = cleanRecord(p, true);
        overlay.products[id] = { ...cleaned, id, revision: crypto.randomUUID() };
        added++;
      }
      if (p.hidden === true) hiddenSet.add(id);
      else if (p.hidden === false) hiddenSet.delete(id);
    }
    overlay.hiddenProducts = [...hiddenSet];
    saveOverlay(overlay);
    return { added };
  }

  const parts = cleanPath.split('/').filter(Boolean);
  const [, domain, id] = parts;

  if (domain === 'entries' && parts.length === 3 && ID_RE.test(id ?? '')) {
    if (method === 'PUT') return saveEntry(id, options, false);
    if (method === 'DELETE') {
      const entries = loadEntries();
      const idx = entries.findIndex(e => e.id === id);
      requireValue(idx >= 0, '收藏记录已不存在。', 404);
      const ifMatch = options.headers?.['If-Match'];
      requireValue(!ifMatch || ifMatch === entries[idx].revision, '记录已更新，请刷新后重试。', 409);
      const [removed] = entries.splice(idx, 1);
      saveEntries(entries);
      await deleteUnusedPhotos(id, removed.photos || []);
      return { deleted: true };
    }
  }

  if (domain === 'restore' && parts.length === 3 && ID_RE.test(id ?? '') && method === 'PUT') {
    return saveEntry(id, options, true);
  }

  if (domain === 'brands' && parts.length === 3 && ID_RE.test(id ?? '') && method === 'PUT') {
    const { data } = parseBody(options);
    const overlay = loadOverlay();
    overlay.brands[id] = { ...cleanBrand(data, id), revision: crypto.randomUUID() };
    saveOverlay(overlay);
    return { saved: true };
  }

  if (domain === 'products' && parts.length === 3 && ID_RE.test(id ?? '')) {
    const overlay = loadOverlay();
    if (method === 'PUT') {
      const { data } = parseBody(options);
      const cleaned = cleanRecord(data, true);
      overlay.products[id] = { ...cleaned, id, revision: crypto.randomUUID() };
      overlay.hiddenProducts = overlay.hiddenProducts.filter(x => x !== id);
      saveOverlay(overlay);
      return { saved: true };
    }
    if (method === 'DELETE') {
      const entries = loadEntries();
      requireValue(!entries.some(e => e.productId === id), '该条目仍有关联收藏，无法删除。', 409);
      if (!overlay.hiddenProducts.includes(id)) overlay.hiddenProducts.push(id);
      saveOverlay(overlay);
      return { deleted: true };
    }
  }

  throw problem(404, '页面不存在。');
}
