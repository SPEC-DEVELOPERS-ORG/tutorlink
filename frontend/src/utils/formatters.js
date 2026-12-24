export function formatDate(value, fallback = '—') {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleDateString();
}

export function formatDateTime(value, fallback = '—') {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleString();
}

export function formatCurrency(amount, currency = 'ETB', fallback = 'Price not available') {
  const num = Number(amount);
  if (!Number.isFinite(num)) return fallback;
  const formatted = num.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${currency}`;
}

export function formatRate(amount, unit, currency = 'ETB', fallback = '—') {
  const base = formatCurrency(amount, currency, null);
  if (!base) return fallback;
  if (!unit) return base;
  const cleanUnit = String(unit).replace(/^per[_\s-]*/i, '').trim().toLowerCase();
  return cleanUnit ? `${base} / ${cleanUnit}` : base;
}

export function formatRating(average, count) {
  const totalReviews = Number(count) || 0;
  if (totalReviews <= 0) return 'New';
  const avg = Number(average);
  if (!Number.isFinite(avg)) return 'New';
  return `${avg.toFixed(1)} (${totalReviews})`;
}

export function formatList(items, fallback = '—') {
  if (!Array.isArray(items) || items.length === 0) return fallback;
  const cleaned = items.map((item) => String(item || '').trim()).filter(Boolean);
  return cleaned.length > 0 ? cleaned.join(', ') : fallback;
}

export function formatExperience(years) {
  const value = Number(years);
  if (!Number.isFinite(value) || value < 0) return 'Experience not specified';
  if (value === 0) return 'New tutor';
  return `${value} ${value === 1 ? 'year' : 'years'} experience`;
}

export function joinList(values) {
  return formatList(values, 'Not specified');
}
