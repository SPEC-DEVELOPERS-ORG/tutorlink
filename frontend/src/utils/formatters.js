function parseDateInput(value) {
  if (typeof value === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      return new Date(year, month - 1, day);
    }
  }
  return new Date(value);
}

export function formatDate(value, fallback = '—') {
  if (!value) return fallback;
  const date = parseDateInput(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleDateString();
}

export function formatDateTime(value, fallback = '—') {
  if (!value) return fallback;
  const date = parseDateInput(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleString();
}

export function formatCurrency(amount, currency = 'ETB', fallback = '—') {
  if (amount === null || amount === undefined || amount === '') return fallback;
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
