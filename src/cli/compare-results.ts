import fs from "fs";
import path from "path";
import { colors } from "../lib/colors";
import { SimulationResult } from "../lib/types";

function loadResults(): SimulationResult[] {
  const resultsDir = path.join(process.cwd(), "simulation_results");
  if (!fs.existsSync(resultsDir)) {
    return [];
  }

  return fs
    .readdirSync(resultsDir)
    .filter((fileName) => fileName.endsWith(".json"))
    .map((fileName) => {
      const fullPath = path.join(resultsDir, fileName);
      return JSON.parse(fs.readFileSync(fullPath, "utf8")) as SimulationResult;
    });
}

function main(): void {
  const results = loadResults();

  if (results.length === 0) {
    console.log(colors.yellow("No simulation results found in simulation_results/"));
    return;
  }

  const ranked = results.slice().sort((left, right) => right.roi - left.roi);

  console.log("\n" + colors.cyan("=".repeat(96)));
  console.log(colors.bold(colors.cyan("  SIMULATION LEADERBOARD")));
  console.log(colors.cyan("=".repeat(96)));
  console.log(
    `${"Scenario".padEnd(32)} | ${"Trader".padEnd(14)} | ${"ROI".padStart(8)} | ${"P&L".padStart(12)} | ${"Copied".padStart(8)} | ${"Skipped".padStart(8)}`,
  );
  console.log("-".repeat(96));

  ranked.forEach((result) => {
    const scenario =
      `${result.historyDays}d ${result.config.copyPercentage}% x${result.config.multiplier}` +
      `${result.config.tag ? ` ${result.config.tag}` : ""}`;
    console.log(
      `${scenario.slice(0, 32).padEnd(32)} | ` +
        `${result.traderAddress.slice(0, 14).padEnd(14)} | ` +
        `${`${result.roi.toFixed(2)}%`.padStart(8)} | ` +
        `${`$${result.totalPnl.toFixed(2)}`.padStart(12)} | ` +
        `${String(result.copiedTrades).padStart(8)} | ` +
        `${String(result.skippedTrades).padStart(8)}`,
    );
  });

  const best = ranked[0];
  const worst = ranked[ranked.length - 1];
  console.log("\nBest run:");
  console.log(
    `  ${best.traderAddress} | ROI ${best.roi.toFixed(2)}% | P&L $${best.totalPnl.toFixed(2)}`,
  );
  console.log("Worst run:");
  console.log(
    `  ${worst.traderAddress} | ROI ${worst.roi.toFixed(2)}% | P&L $${worst.totalPnl.toFixed(2)}`,
  );
}

main();
