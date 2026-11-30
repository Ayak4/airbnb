const vndFormatter = new Intl.NumberFormat("vi-VN");

export function parseVndToNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.round(value);
  }
  const digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) {
    return 0;
  }
  return Number(digits);
}

export function formatVndInput(value: unknown): string {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) {
    return "";
  }
  return formatVnd(Number(digits));
}

export function formatVnd(value: number | string | null | undefined): string {
  const amount = parseVndToNumber(value);
  if (!Number.isFinite(amount)) {
    return "0";
  }
  return vndFormatter.format(Math.round(amount));
}

export function formatVndAmount(value: number | string | null | undefined): string {
  return `${formatVnd(value)} đ`;
}

export function formatVndRange(
  min: number | string | null | undefined,
  max: number | string | null | undefined,
): string {
  if (min === max) {
    return formatVndAmount(min);
  }
  return `${formatVnd(min)} - ${formatVnd(max)} đ`;
}
