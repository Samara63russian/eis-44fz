export function formatPrice(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "—";
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

export const PROCEDURE_TYPE_LABELS: Record<string, string> = {
  EA44: "Электронный аукцион",
  EZK44: "Запрос котировок",
  EOK44: "Открытый конкурс",
  EZT44: "Двухэтапный конкурс",
  EOKOU44: "Конкурс с ограниченным участием",
  EOKD44: "Двухэтапный конкурс с ограниченным участием",
  EZakA44: "Закупка у единственного поставщика (аукцион)",
  EZakK44: "Закупка у единственного поставщика (конкурс)",
};

export function getProcedureLabel(type: string | null): string {
  if (!type) return "—";
  return PROCEDURE_TYPE_LABELS[type] ?? type;
}
