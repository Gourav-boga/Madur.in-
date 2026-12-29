/**
 * Shared helpers for product unit parsing and Admin-configured weight/price ratios.
 * Strictly respects the exact units configured by Admin without injecting extra fallback weights.
 */

export function parseUnitValue(unitStr: string): { value: number; unit: string } {
  const match = (unitStr || "").toLowerCase().match(/(\d+(?:\.\d+)?)\s*(g|kg|ml|l|unit|grms|litre|pc|pcs|bunch|pack)/);
  if (!match) return { value: 1, unit: "unit" };
  let value = parseFloat(match[1]);
  let unit = match[2];

  if (unit === "kg") {
    value *= 1000;
    unit = "g";
  } else if (unit === "l" || unit === "litre") {
    value *= 1000;
    unit = "ml";
  } else if (unit === "grms") {
    unit = "g";
  }

  return { value: value > 0 ? value : 1, unit };
}

export function parseAvailableUnits(unitField?: string | null): string[] {
  if (!unitField || !unitField.trim()) return ["1 unit"];
  const parts = unitField
    .split(",")
    .map((u) => u.trim())
    .filter((u) => u.length > 0 && !u.toLowerCase().includes("1000grms"));
  return parts.length > 0 ? parts : ["1 unit"];
}

export function parseUnitPrices(raw: unknown): Record<string, number> {
  if (!raw) return {};
  if (typeof raw === "object" && !Array.isArray(raw)) {
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      const n = Number(v);
      if (k.trim() && Number.isFinite(n) && n > 0) out[k.trim()] = n;
    }
    return out;
  }
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return parseUnitPrices(parsed);
    } catch {
      return {};
    }
  }
  return {};
}

export function computeUnitPrice(
  basePrice: number,
  units: string[],
  targetUnit: string,
  unitPrices?: Record<string, number> | null
): number {
  const custom = unitPrices?.[targetUnit];
  if (typeof custom === "number" && Number.isFinite(custom) && custom > 0) {
    return Math.round(custom);
  }
  const baseUnitStr = units[0] || targetUnit;
  if (targetUnit === baseUnitStr) return Math.round(basePrice);

  const baseInfo = parseUnitValue(baseUnitStr);
  const selectedInfo = parseUnitValue(targetUnit);

  // Only scale proportionally when both units are in compatible mass/volume dimensions
  if (baseInfo.unit === selectedInfo.unit && baseInfo.value > 0) {
    return Math.round((basePrice / baseInfo.value) * selectedInfo.value);
  }
  return Math.round(basePrice);
}
