import { fetchTraderPositions, fetchTraderProfile, fetchTraderTrades } from "./api";
import { colors } from "./colors";
import { MonthlyStats, TraderAnalysis, TraderPositionSnapshot } from "./types";

function formatDate(timestamp: number): string {
  return new Date(timestamp * 1000).toISOString().split("T")[0];
}

function formatMonth(timestamp: number): string {
  return formatDate(timestamp).slice(0, 7);
}

function computeWinRate(positions: TraderPositionSnapshot[]): number {
  if (positions.length === 0) {
    return 0;
  }
  const winners = positions.filter(
    (position) => position.cashPnl + position.realizedPnl > 0,
  );
  return (winners.length / positions.length) * 100;
}

export async function analyzeTrader(address: string): Promise<TraderAnalysis> {
  const normalized = address.toLowerCase();
  const [profile, trades, positions] = await Promise.all([
    fetchTraderProfile(normalized),
    fetchTraderTrades(normalized, { days: 3650, maxTrades: 3500 }),
    fetchTraderPositions(normalized),
  ]);

  const label = profile?.username
    ? `@${profile.username}`
    : profile?.name || `${normalized.slice(0, 8)}...${normalized.slice(-4)}`;

  const monthlyMap = new Map<string, MonthlyStats>();
  let totalBought = 0;
  let totalSold = 0;
  let buys = 0;
  let sells = 0;

  for (const trade of trades) {
    const month = formatMonth(trade.timestamp);
    if (!monthlyMap.has(month)) {
      monthlyMap.set(month, {
        month,
        totalBought: 0,
        totalSold: 0,
        netFlow: 0,
        tradeCount: 0,
      });
    }

    const entry = monthlyMap.get(month)!;
    entry.tradeCount += 1;

    if (trade.side === "BUY") {
      entry.totalBought += trade.usdcSize;
      totalBought += trade.usdcSize;
      buys += 1;
    } else {
      entry.totalSold += trade.usdcSize;
      totalSold += trade.usdcSize;
      sells += 1;
    }
    entry.netFlow = entry.totalSold - entry.totalBought;
  }

  const totalUnrealized = positions.reduce(
    (sum, position) => sum + position.cashPnl,
    0,
  );
  const totalRealized = positions.reduce(
    (sum, position) => sum + position.realizedPnl,
    0,
  );
  const totalPnl = totalUnrealized + totalRealized;
  const deployedCapital = totalBought || 1;
  const roi = (totalPnl / deployedCapital) * 100;

  const firstTrade = trades[0];
  const lastTrade = trades[trades.length - 1];
  const daysActive =
    firstTrade && lastTrade
      ? Math.max(1, Math.round((lastTrade.timestamp - firstTrade.timestamp) / 86400))
      : 0;
  const monthsActive = Math.max(daysActive / 30, 1);
  const monthlyRoi = roi / monthsActive;

  const rankedPositions = positions
    .map((position) => ({
      title: position.title || "Unknown market",
      outcome: position.outcome || "Unknown",
      pnl: position.cashPnl + position.realizedPnl,
      roi: position.percentPnl || 0,
    }))
    .sort((left, right) => right.pnl - left.pnl);

  return {
    address: normalized,
    label,
    analysisDate: new Date().toISOString(),
    trades: {
      total: trades.length,
      buys,
      sells,
      firstTrade: firstTrade ? formatDate(firstTrade.timestamp) : "N/A",
      lastTrade: lastTrade ? formatDate(lastTrade.timestamp) : "N/A",
      daysActive,
    },
    volume: {
      totalBought,
      totalSold,
      netFlow: totalSold - totalBought,
    },
    positions: {
      total: positions.length,
      open: positions.filter(
        (position) => position.curPrice > 0.01 && position.curPrice < 0.99,
      ).length,
      winners: positions.filter(
        (position) => position.cashPnl + position.realizedPnl > 0,
      ).length,
      losers: positions.filter(
        (position) => position.cashPnl + position.realizedPnl < 0,
      ).length,
      winRate: computeWinRate(positions),
      currentValue: positions.reduce(
        (sum, position) => sum + position.currentValue,
        0,
      ),
    },
    pnl: {
      unrealized: totalUnrealized,
      realized: totalRealized,
      total: totalPnl,
      roi,
      monthlyRoi,
      annualizedRoi: monthlyRoi * 12,
    },
    monthlyBreakdown: Array.from(monthlyMap.values()).sort((a, b) =>
      a.month.localeCompare(b.month),
    ),
    topWinners: rankedPositions.filter((position) => position.pnl > 0).slice(0, 5),
    topLosers: rankedPositions.filter((position) => position.pnl < 0).slice(-5).reverse(),
  };
}

export function printAnalysisSummary(analyses: TraderAnalysis[]): void {
  console.log("\n" + colors.cyan("=".repeat(88)));
  console.log(colors.bold(colors.cyan("  TRADER ANALYSIS SUMMARY")));
  console.log(colors.cyan("=".repeat(88)));
  console.log(
    `${"Trader".padEnd(26)} | ${"Trades".padStart(7)} | ${"Volume".padStart(12)} | ${"P&L".padStart(12)} | ${"ROI".padStart(8)}`,
  );
  console.log("-".repeat(88));

  analyses
    .slice()
    .sort((left, right) => right.pnl.roi - left.pnl.roi)
    .forEach((analysis) => {
      console.log(
        `${analysis.label.slice(0, 26).padEnd(26)} | ` +
          `${String(analysis.trades.total).padStart(7)} | ` +
          `${`$${analysis.volume.totalBought.toFixed(0)}`.padStart(12)} | ` +
          `${`$${analysis.pnl.total.toFixed(2)}`.padStart(12)} | ` +
          `${`${analysis.pnl.roi.toFixed(2)}%`.padStart(8)}`,
      );
    });
}

export function formatTraderReport(analysis: TraderAnalysis): string {
  let output = "";
  output += `${"=".repeat(72)}\n`;
  output += `TRADER ANALYSIS: ${analysis.label}\n`;
  output += `${"=".repeat(72)}\n\n`;
  output += `Address: ${analysis.address}\n`;
  output += `Analysis date: ${analysis.analysisDate}\n\n`;

  output += `Trades: ${analysis.trades.total}\n`;
  output += `Buys: ${analysis.trades.buys}\n`;
  output += `Sells: ${analysis.trades.sells}\n`;
  output += `First trade: ${analysis.trades.firstTrade}\n`;
  output += `Last trade: ${analysis.trades.lastTrade}\n`;
  output += `Days active: ${analysis.trades.daysActive}\n\n`;

  output += `Total bought: $${analysis.volume.totalBought.toFixed(2)}\n`;
  output += `Total sold: $${analysis.volume.totalSold.toFixed(2)}\n`;
  output += `Net flow: $${analysis.volume.netFlow.toFixed(2)}\n\n`;

  output += `Current value: $${analysis.positions.currentValue.toFixed(2)}\n`;
  output += `Win rate: ${analysis.positions.winRate.toFixed(2)}%\n`;
  output += `Total P&L: $${analysis.pnl.total.toFixed(2)}\n`;
  output += `ROI: ${analysis.pnl.roi.toFixed(2)}%\n`;
  output += `Monthly ROI: ${analysis.pnl.monthlyRoi.toFixed(2)}%\n`;
  output += `Annualized ROI: ${analysis.pnl.annualizedRoi.toFixed(2)}%\n\n`;

  output += `Top winners:\n`;
  for (const winner of analysis.topWinners) {
    output += `  +$${winner.pnl.toFixed(2)} | ${winner.title} (${winner.outcome})\n`;
  }
  output += "\nTop losers:\n";
  for (const loser of analysis.topLosers) {
    output += `  $${loser.pnl.toFixed(2)} | ${loser.title} (${loser.outcome})\n`;
  }

  return output;
}
