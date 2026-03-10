import { getNumberFlag, getStringFlag, hasFlag } from "../lib/args";
import { colors } from "../lib/colors";
import {
  printSimulationReport,
  runSimulation,
  saveSimulationResult,
} from "../lib/simulation";
import { SimulationConfig } from "../lib/types";

function printHelp(): void {
  console.log(`Usage:
  npm run simulate -- --trader <address> [options]

Options:
  --trader <address>           Trader wallet address
  --days <number>              History window in days (default: 30)
  --copy-percent <number>      Percent of each trade to mirror (default: 10)
  --multiplier <number>        Additional size multiplier (default: 1)
  --starting-capital <number>  Virtual starting capital in USD (default: 1000)
  --min-order <number>         Skip mirrored trades below this USD size (default: 1)
  --max-trades <number>        Hard cap for fetched trades (default: 5000)
  --tag <text>                 Optional tag in the saved filename
  --help                       Show this help
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (hasFlag(args, "--help")) {
    printHelp();
    return;
  }

  const traderAddress = getStringFlag(args, "--trader");
  if (!traderAddress) {
    printHelp();
    throw new Error("--trader is required");
  }

  const config: SimulationConfig = {
    traderAddress,
    historyDays: getNumberFlag(args, "--days", 30),
    copyPercentage: getNumberFlag(args, "--copy-percent", 10),
    multiplier: getNumberFlag(args, "--multiplier", 1),
    startingCapital: getNumberFlag(args, "--starting-capital", 1000),
    minOrderSizeUsd: getNumberFlag(args, "--min-order", 1),
    maxTrades: getNumberFlag(args, "--max-trades", 5000),
    tag: getStringFlag(args, "--tag"),
  };

  console.log(colors.cyan("\nFetching public trader data and running simulation...\n"));
  const result = await runSimulation(config);
  printSimulationReport(result);
  const savedPath = saveSimulationResult(result);
  console.log(colors.green(`\nSaved result: ${savedPath}\n`));
}

main().catch((error) => {
  const detail = error instanceof Error ? error.message : String(error);
  console.error(colors.red(`\nSimulation failed: ${detail}\n`));
  process.exit(1);
});
