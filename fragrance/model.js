export const dimensions = [
  ['citrus', '柑橘', 'Citrus'],
  ['floral', '花香', 'Floral'],
  ['woody', '木质', 'Woody'],
  ['green', '芳香草本', 'Aromatic / Green'],
  ['fresh', '清新水生', 'Fresh / Aquatic'],
  ['amber', '琥珀树脂', 'Amber / Resinous'],
  ['spicy', '辛香', 'Spicy'],
  ['musky', '麝香粉感', 'Musky / Powdery'],
  ['gourmand', '美食甜香', 'Gourmand']
];

export const statuses = {
  using: '正在使用',
  used: '使用过',
  owned: '已拥有但尚未使用',
  sampled: '试香过',
  wish: '想尝试'
};

export const concentrations = ['EDT', 'EDP', 'Parfum', 'Extrait', 'EDC', 'Solid Perfume', 'Perfume Oil', 'Hair Mist', '其他'];
export const seasons = ['春季', '夏季', '秋季', '冬季'];
export const occasions = ['日常', '通勤', '约会', '晚宴', '旅行', '独处'];
export const identity = value => String(value ?? '').normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ');
export const scentKey = p => JSON.stringify([p.brand, p.name, p.concentration, p.version || p.concentration].map(identity));
export const isRated = e => ['using', 'used', 'sampled'].includes(e.status) && Number.isInteger(e.rating) && e.rating >= 1 && e.rating <= 5;

export function profile(entries) {
  const axes = dimensions.map(([key, label, english]) => ({ key, label, english, mass: 0, sum: 0, samples: [] }));
  const seen = new Set();
  let count = 0;
  for (const e of entries) {
    if (!isRated(e)) continue;
    const fingerprint = e.scentId || e.productId || scentKey(e);
    if (seen.has(fingerprint)) continue;
    const weights = axes.map(({key}) => Math.max(0, Number(e.weights?.[key]) || 0));
    const total = weights.reduce((a, b) => a + b, 0);
    if (!total) continue;
    seen.add(fingerprint);
    count++;
    const rating = (e.rating - 1) * 25;
    axes.forEach((axis, i) => {
      if (!weights[i]) return;
      const weight = weights[i] / total;
      axis.mass += weight;
      axis.sum += weight * rating;
      axis.samples.push({ id: e.id, name: e.name, brand: e.brand, rating: e.rating, weight, contribution: weight * rating });
    });
  }
  return { count, axes: axes.map(a => ({
    ...a, score: a.mass ? a.sum / a.mass : null,
    samples: a.samples.sort((x, y) => y.contribution - x.contribution || y.weight - x.weight)
  })) };
}

export function matches(record, query) {
  const fields = [record.brand, record.name, record.version, record.series, record.concentration,
    record.family, record.notes, record.top, record.heart, record.base, record.accords, record.review].flat();
  const haystack = identity(fields.filter(Boolean).join(' '));
  return identity(query).split(' ').every(term => haystack.includes(term));
}

export function catalogMatches(product, filters) {
  return matches(product, filters.q) &&
    ['brandId', 'family', 'concentration', 'series', 'status', 'year'].every(key =>
      !filters[key] || String(product[key] ?? '') === filters[key]) &&
    (!filters.note || [product.notes, product.top, product.heart, product.base].flat().some(note => identity(note) === identity(filters.note)));
}

export function collectionCsv(entries) {
  const columns = [
    ['brand', '品牌'], ['name', '香水'], ['concentration', '浓度'], ['version', '版本'], ['capacity', '容量'], ['year', '上市年份'],
    ['series', '系列'], ['status', '状态'], ['rating', '评分'], ['family', '香调家族'], ['top', '前调'], ['heart', '中调'],
    ['base', '后调'], ['notes', '主要香材'], ['accords', '主要香调'], ['ingredients', '公开成分表'], ['acquired', '获得日期'],
    ['started', '使用开始'], ['ended', '使用结束'], ['longevity', '留香'], ['projection', '扩散'], ['seasons', '季节'],
    ['occasions', '场景'], ['ssdPath', '外置SSD原图路径'], ['review', '笔记']
  ];
  const quote = value => {
    const text = String(Array.isArray(value) ? value.join('、') : (value ?? ''));
    const cell = /^[\s]*[=+\-@]|^[\t\r\n]/.test(text) ? "'" + text : text;
    return '"' + cell.replaceAll('"', '""') + '"';
  };
  return '\uFEFF' + [columns.map(([, label]) => quote(label)).join(','),
    ...entries.map(e => columns.map(([key]) => quote(key === 'status' ? statuses[e.status] : e[key])).join(','))].join('\r\n');
}
