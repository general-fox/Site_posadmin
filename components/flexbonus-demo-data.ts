const dailyPurchases = [
  [18, 2180], [14, 2360], [22, 2440], [25, 2280], [31, 2630],
  [30, 2490], [19, 2310], [15, 2470], [24, 2580], [20, 2350],
  [29, 2670], [35, 2730], [34, 2520], [23, 2390], [22, 2360],
  [18, 2460], [28, 2590], [32, 2660], [37, 2810], [39, 2680],
  [26, 2540], [24, 2440], [31, 2560], [27, 2730], [36, 2820],
  [42, 2890], [40, 2740], [33, 2650], [29, 2520], [35, 2780],
] as const;

// Illustrative purchase data for the loyalty dashboard.
export const purchaseDays = dailyPurchases.map(([orders, average], index) => ({
  date: `2026-09-${String(index + 1).padStart(2, "0")}`,
  orders,
  amount: orders * average,
}));

const numberFormat = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
export const formatFlexNumber = (value: number) => numberFormat.format(value);
