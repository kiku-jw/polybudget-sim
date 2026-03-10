import path from "path";
import { fetchTraderPositions, fetchTraderTrades } from "./api";
import { sanitizeFilePart, writeJson } from "./fs";
import {
  SimulatedPosition,
  SimulationConfig,
  SimulationResult,
  TraderPositionSnapshot,
  MarketTrade,
} from "./types";
import { colors } from "./colors";

function createPosition(trade: MarketTrade): SimulatedPosition {
  return {
    market: trade.market,
    outcome: trade.outcome,
    asset: trade.asset,
    sharesHeld: 0,
    invested: 0,
    realizedValue: 0,
    currentValue: 0,
    pnl: 0,
    closed: false,
    trades: [],
  };
}

export function simulateCopyStrategy(
  trades: MarketTrade[],
  currentPositions: TraderPositionSnapshot[],
  config: SimulationConfig,
): SimulationResult {
  let availableCash = config.startingCapital;
  let copiedTrades = 0;
  let skippedTrades = 0;
  let totalInvested = 0;
  let realizedPnl = 0;

  const positions = new Map<string, SimulatedPosition>();

  for (const trade of trades) {
    if (!Number.isFinite(trade.price) || trade.price <= 0) {
      skippedTrades += 1;
      continue;
    }

    const mirroredUsd =
      trade.usdcSize * (config.copyPercentage / 100) * config.multiplier;

    if (mirroredUsd < config.minOrderSizeUsd) {
      skippedTrades += 1;
      continue;
    }

    const positionKey = `${trade.asset}:${trade.outcome}`;
    const position = positions.get(positionKey) ?? createPosition(trade);
    positions.set(positionKey, position);

    if (trade.side === "BUY") {
      const affordableUsd = Math.min(mirroredUsd, availableCash * 0.95);
      if (affordableUsd < config.minOrderSizeUsd) {
        skippedTrades += 1;
        continue;
      }

      const sharesBought = affordableUsd / trade.price;
      position.sharesHeld += sharesBought;
      position.invested += affordableUsd;
      position.currentValue = position.sharesHeld * trade.price;
      position.closed = false;
      position.trades.push({
        timestamp: trade.timestamp,
        side: "BUY",
        price: trade.price,
        shares: sharesBought,
        usdcSize: affordableUsd,
      });

      availableCash -= affordableUsd;
      totalInvested += affordableUsd;
      copiedTrades += 1;
      continue;
    }

    if (position.sharesHeld <= 0) {
      skippedTrades += 1;
      continue;
    }

    const desiredSharesToSell = mirroredUsd / trade.price;
    const sharesSold = Math.min(position.sharesHeld, desiredSharesToSell);

    if (sharesSold <= 0) {
      skippedTrades += 1;
      continue;
    }

    const saleValue = sharesSold * trade.price;
    position.sharesHeld -= sharesSold;
    position.realizedValue += saleValue;
    position.currentValue = position.sharesHeld * trade.price;
    position.trades.push({
      timestamp: trade.timestamp,
      side: "SELL",
      price: trade.price,
      shares: sharesSold,
      usdcSize: saleValue,
    });

    availableCash += saleValue;
    copiedTrades += 1;

    if (position.sharesHeld < 0.000001) {
      position.sharesHeld = 0;
      position.closed = true;
      position.pnl = position.realizedValue - position.invested;
      realizedPnl += position.pnl;
    }
  }

  let unrealizedPnl = 0;
  let markedToMarketValue = 0;

  for (const position of positions.values()) {
    if (position.closed) {
      continue;
    }

    const traderPosition = currentPositions.find(
      (snapshot) => snapshot.asset === position.asset,
    );
    const currentPrice =
      traderPosition && traderPosition.size > 0
        ? traderPosition.currentValue / traderPosition.size
        : position.trades[position.trades.length - 1]?.price ?? 0;

    position.currentValue = position.sharesHeld * currentPrice;
    position.pnl =
      position.realizedValue + position.currentValue - position.invested;
    unrealizedPnl += position.pnl;
    markedToMarketValue += position.currentValue;
  }

  const endingCapital = availableCash + markedToMarketValue;
  const totalPnl = endingCapital - config.startingCapital;
  const roi = (totalPnl / config.startingCapital) * 100;

  return {
    id: `sim_${config.traderAddress.slice(0, 8)}_${Date.now()}`,
    timestamp: Date.now(),
    traderAddress: config.traderAddress.toLowerCase(),
    historyDays: config.historyDays,
    startingCapital: config.startingCapital,
    endingCapital,
    availableCash,
    totalTrades: trades.length,
    copiedTrades,
    skippedTrades,
    totalInvested,
    realizedPnl,
    unrealizedPnl,
    totalPnl,
    roi,
    config,
    positions: Array.from(positions.values()),
  };
}

export async function runSimulation(config: SimulationConfig): Promise<SimulationResult> {
  const trades = await fetchTraderTrades(config.traderAddress, {
    days: config.historyDays,
    maxTrades: config.maxTrades,
  });
  const currentPositions = await fetchTraderPositions(config.traderAddress);
  return simulateCopyStrategy(trades, currentPositions, config);
}

export function printSimulationReport(result: SimulationResult): void {
  console.log("\n" + colors.cyan("=".repeat(80)));
  console.log(colors.bold(colors.cyan("  PREDICTION-MARKET SIMULATION REPORT")));
  console.log(colors.cyan("=".repeat(80)) + "\n");

  console.log(`Trader: ${colors.blue(result.traderAddress)}`);
  console.log(`History: ${result.historyDays} day(s)`);
  console.log(`Starting capital: ${colors.green(`$${result.startingCapital.toFixed(2)}`)}`);
  console.log(`Ending capital:   ${colors.green(`$${result.endingCapital.toFixed(2)}`)}`);
  console.log(`Cash on hand:     ${colors.yellow(`$${result.availableCash.toFixed(2)}`)}`);
  console.log();

  const pnlColor = result.totalPnl >= 0 ? colors.green : colors.red;
  const roiColor = result.roi >= 0 ? colors.green : colors.red;

  console.log(`Total P&L:   ${pnlColor(`${result.totalPnl >= 0 ? "+" : ""}$${result.totalPnl.toFixed(2)}`)}`);
  console.log(`ROI:         ${roiColor(`${result.roi >= 0 ? "+" : ""}${result.roi.toFixed(2)}%`)}`);
  console.log(`Realized:    ${result.realizedPnl >= 0 ? "+" : ""}$${result.realizedPnl.toFixed(2)}`);
  console.log(`Unrealized:  ${result.unrealizedPnl >= 0 ? "+" : ""}$${result.unrealizedPnl.toFixed(2)}`);
  console.log();

  console.log(`Total trades scanned: ${result.totalTrades}`);
  console.log(`Copied trades:        ${result.copiedTrades}`);
  console.log(`Skipped trades:       ${result.skippedTrades}`);
  console.log(`Total deployed:       $${result.totalInvested.toFixed(2)}`);
  console.log();

  const openPositions = result.positions.filter((position) => !position.closed);
  console.log(`Open positions: ${openPositions.length}`);
  openPositions.slice(0, 10).forEach((position, index) => {
    const pnl =
      position.pnl >= 0
        ? colors.green(`+$${position.pnl.toFixed(2)}`)
        : colors.red(`-$${Math.abs(position.pnl).toFixed(2)}`);
    console.log(
      `  ${index + 1}. ${position.market.slice(0, 52)} | ${position.outcome} | value $${position.currentValue.toFixed(2)} | pnl ${pnl}`,
    );
  });
}

export function saveSimulationResult(result: SimulationResult): string {
  const resultsDir = path.join(process.cwd(), "simulation_results");
  const tag = result.config.tag ? `_${sanitizeFilePart(result.config.tag)}` : "";
  const baseName =
    `sim_${result.traderAddress}_${result.historyDays}d_` +
    `copy${result.config.copyPercentage}pct_m${result.config.multiplier}${tag}_` +
    `${new Date(result.timestamp).toISOString().split("T")[0]}`;
  const filePath = path.join(resultsDir, `${sanitizeFilePart(baseName)}.json`);
  writeJson(filePath, result);
  return filePath;
}
