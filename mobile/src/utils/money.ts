/** All money is integer kobo on the server. Convert only for display. */
const formatter = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function koboToNaira(kobo: number): number {
  return kobo / 100;
}

export function formatKobo(kobo: number): string {
  return formatter.format(kobo / 100);
}

export function formatNaira(naira: number): string {
  return formatter.format(naira);
}
