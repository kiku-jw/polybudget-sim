export interface MarketTrade {
  id: string;
  timestamp: number;
  market: string;
  asset: string;
  side: "BUY" | "SELL";
  price: number;
  usdcSize: number;
  size: number;
  outcome: string;
}

export interface TraderPositionSnapshot {
  asset: string;
  conditionId: string;
  size: number;
  avgPrice: number;
  initialValue: number;
  currentValue: number;
  cashPnl: number;
  percentPnl: number;
  realizedPnl: number;
  curPrice: number;
  title: string;
  outcome: string;
  redeemable: boolean;
}

export interface TraderProfile {
  name?: string;
  username?: string;
}

export interface SimulationTradeRecord {
  timestamp: number;
  side: "BUY" | "SELL";
  price: number;
  shares: number;
  usdcSize: number;
}

export interface SimulatedPosition {
  market: string;
  outcome: string;
  asset: string;
  sharesHeld: number;
  invested: number;
  realizedValue: number;
  currentValue: number;
  pnl: number;
  closed: boolean;
  trades: SimulationTradeRecord[];
}

export interface SimulationConfig {
  traderAddress: string;
  historyDays: number;
  startingCapital: number;
  copyPercentage: number;
  multiplier: number;
  minOrderSizeUsd: number;
  maxTrades: number;
  tag?: string;
}

export interface SimulationResult {
  id: string;
  timestamp: number;
  traderAddress: string;
  historyDays: number;
  startingCapital: number;
  endingCapital: number;
  availableCash: number;
  totalTrades: number;
  copiedTrades: number;
  skippedTrades: number;
  totalInvested: number;
  realizedPnl: number;
  unrealizedPnl: number;
  totalPnl: number;
  roi: number;
  config: SimulationConfig;
  positions: SimulatedPosition[];
}

export interface MonthlyStats {
  month: string;
  totalBought: number;
  totalSold: number;
  netFlow: number;
  tradeCount: number;
}

export interface TraderAnalysis {
  address: string;
  label: string;
  analysisDate: string;
  trades: {
    total: number;
    buys: number;
    sells: number;
    firstTrade: string;
    lastTrade: string;
    daysActive: number;
  };
  volume: {
    totalBought: number;
    totalSold: number;
    netFlow: number;
  };
  positions: {
    total: number;
    open: number;
    winners: number;
    losers: number;
    winRate: number;
    currentValue: number;
  };
  pnl: {
    unrealized: number;
    realized: number;
    total: number;
    roi: number;
    monthlyRoi: number;
    annualizedRoi: number;
  };
  monthlyBreakdown: MonthlyStats[];
  topWinners: Array<{ title: string; outcome: string; pnl: number; roi: number }>;
  topLosers: Array<{ title: string; outcome: string; pnl: number; roi: number }>;
}
