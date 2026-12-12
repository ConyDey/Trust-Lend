/** Money is stored as whole paise. Shows it as rupees, e.g. 4500000 becomes ₹45,000 */
export function formatRupees(paise: number): string {
  const rupees = paise / 100;
  return (
    "₹" +
    new Intl.NumberFormat("en-IN", {
      minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(rupees)
  );
}