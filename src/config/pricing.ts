function getNumberEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const PRICING_CONFIG = {
  seasonPriceUsd: getNumberEnv("NEXT_PUBLIC_PRICE_SEASON_USD", 49),
  monthlyPriceUsd: getNumberEnv("NEXT_PUBLIC_PRICE_MONTHLY_USD", 15),
  seasonMonths: getNumberEnv("NEXT_PUBLIC_PRICE_SEASON_MONTHS", 4),
  seasonSavingsPercent: getNumberEnv("NEXT_PUBLIC_PRICE_SEASON_SAVINGS_PERCENT", 18),
  trialDays: getNumberEnv("NEXT_PUBLIC_TRIAL_DAYS", 7),
};
