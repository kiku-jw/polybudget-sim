import axios, { AxiosError } from "axios";
import fs from "fs";
import path from "path";
import {
  MarketTrade,
  TraderPositionSnapshot,
  TraderProfile,
} from "./types";
import { ensureDir, writeJson } from "./fs";

const BASE_HEADERS = {
  "User-Agent": "polybudget-sim/0.1",
};

const MAX_ACTIVITY_OFFSET = 3000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isRetriableNetworkError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) {
    return false;
  }

  const axiosError = error as AxiosError;
  return (
    axiosError.code === "ETIMEDOUT" ||
    axiosError.code === "ENETUNREACH" ||
    axiosError.code === "ECONNRESET" ||
    axiosError.code === "ECONNREFUSED" ||
    !axiosError.response
  );
}

function isActivityOffsetLimitError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) {
    return false;
  }
  return (
    error.response?.status === 400 &&
    String((error.response?.data as { error?: string } | undefined)?.error || "")
      .toLowerCase()
      .includes("max historical activity offset")
  );
}

async function fetchJson<T>(url: string): Promise<T> {
  const retries = 3;
  const timeout = 10000;

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const response = await axios.get<T>(url, {
        timeout,
        headers: BASE_HEADERS,
        family: 4,
      });
      return response.data;
    } catch (error) {
      if (attempt === retries || !isRetriableNetworkError(error)) {
        throw error;
      }
      await sleep(1000 * attempt);
    }
  }

  throw new Error(`Failed to fetch ${url}`);
}

function toTrade(item: any): MarketTrade {
  return {
    id: String(item.id ?? `${item.timestamp}-${item.asset}-${item.side}`),
    timestamp: Number(item.timestamp),
    market: item.slug || item.market || "Unknown market",
    asset: String(item.asset),
    side: item.side === "SELL" ? "SELL" : "BUY",
    price: Number(item.price ?? 0),
    usdcSize: Number(item.usdcSize ?? 0),
    size: Number(item.size ?? 0),
    outcome: item.outcome || "Unknown",
  };
}

export async function fetchTraderTrades(
  traderAddress: string,
  options: { days: number; maxTrades: number },
): Promise<MarketTrade[]> {
  const cacheDir = path.join(process.cwd(), "trader_data_cache");
  const today = new Date().toISOString().split("T")[0];
  const cacheFile = path.join(
    cacheDir,
    `${traderAddress.toLowerCase()}_${options.days}d_${today}.json`,
  );

  if (fs.existsSync(cacheFile)) {
    const cached = JSON.parse(fs.readFileSync(cacheFile, "utf8")) as {
      trades: MarketTrade[];
    };
    return cached.trades;
  }

  const sinceTimestamp = Math.floor(
    (Date.now() - options.days * 24 * 60 * 60 * 1000) / 1000,
  );
  const allTrades: MarketTrade[] = [];
  let offset = 0;
  const limit = 500;

  while (allTrades.length < options.maxTrades && offset <= MAX_ACTIVITY_OFFSET) {
    const url =
      `https://data-api.polymarket.com/activity?user=${traderAddress}` +
      `&type=TRADE&limit=${limit}&offset=${offset}`;
    let batch: any[];
    try {
      batch = await fetchJson<any[]>(url);
    } catch (error) {
      if (isActivityOffsetLimitError(error)) {
        break;
      }
      throw error;
    }

    if (!Array.isArray(batch) || batch.length === 0) {
      break;
    }

    const normalized = batch
      .map(toTrade)
      .filter((trade) => trade.timestamp >= sinceTimestamp);

    allTrades.push(...normalized);

    if (batch.length < limit || normalized.length < batch.length) {
      break;
    }

    offset += limit;
  }

  const sorted = allTrades
    .slice(0, options.maxTrades)
    .sort((left, right) => left.timestamp - right.timestamp);

  ensureDir(cacheDir);
  writeJson(cacheFile, {
    traderAddress: traderAddress.toLowerCase(),
    fetchedAt: new Date().toISOString(),
    periodDays: options.days,
    trades: sorted,
  });

  return sorted;
}

export async function fetchTraderPositions(
  traderAddress: string,
): Promise<TraderPositionSnapshot[]> {
  const url = `https://data-api.polymarket.com/positions?user=${traderAddress}`;
  const data = await fetchJson<any[]>(url);

  if (!Array.isArray(data)) {
    return [];
  }

  return data.map((item) => ({
    asset: String(item.asset ?? ""),
    conditionId: String(item.conditionId ?? ""),
    size: Number(item.size ?? 0),
    avgPrice: Number(item.avgPrice ?? 0),
    initialValue: Number(item.initialValue ?? 0),
    currentValue: Number(item.currentValue ?? 0),
    cashPnl: Number(item.cashPnl ?? 0),
    percentPnl: Number(item.percentPnl ?? 0),
    realizedPnl: Number(item.realizedPnl ?? 0),
    curPrice: Number(item.curPrice ?? 0),
    title: item.title || "Unknown market",
    outcome: item.outcome || "Unknown",
    redeemable: Boolean(item.redeemable),
  }));
}

export async function fetchTraderProfile(
  traderAddress: string,
): Promise<TraderProfile | null> {
  try {
    return await fetchJson<TraderProfile>(
      `https://data-api.polymarket.com/users/${traderAddress}`,
    );
  } catch {
    return null;
  }
}
