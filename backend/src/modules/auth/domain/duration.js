export function parseDurationMilliseconds(value) {
  const match = /^(\d+)(s|m|h|d)$/.exec(value);
  if (!match) {
    throw new TypeError('Duration must use seconds, minutes, hours, or days.');
  }

  const multiplier = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2]];
  const milliseconds = Number(match[1]) * multiplier;
  if (!Number.isSafeInteger(milliseconds) || milliseconds <= 0) {
    throw new TypeError('Duration must be a positive finite value.');
  }

  return milliseconds;
}
