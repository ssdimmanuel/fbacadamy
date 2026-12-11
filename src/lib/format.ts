export function formatINR(amount: number | string | null | undefined): string {
  const value = Number(amount ?? 0);
  if (Number.isNaN(value)) return "₹0";
  return `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}
