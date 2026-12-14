const fmt = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const fmt0 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
/** All money in the app is INR, stored as numeric rupees; Razorpay amounts are converted to paise server-side. */
export const formatINR = (n: number | string | null | undefined) => {
  const v = Number(n ?? 0);
  return Number.isInteger(v) ? fmt0.format(v) : fmt.format(v);
};
export const inr = formatINR;
