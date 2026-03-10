import { getNumberFlag, getStringFlag, hasFlag } from "../lib/args";
import { colors } from "../lib/colors";
import { runSimulation, saveSimulationResult } from "../lib/simulation";
import { SimulationConfig } from "../lib/types";

const DEFAULT_TRADERS = [
  "0x7c3db723f1d4d8cb9c550095203b686cb11e5c6b",
  "0x6bab41a0dc40d6dd4c1a915b8c01969479fd1292",
];

const PRESETS = {
  quick: { days: 7, multipliers: [1, 2], maxTrades: 500 },
  standard: { days: 30, multipliers: [0.5, 1, 2], maxTrades: 2000 },
  full: { days: 90, multipliers: [0.5, 1, 2, 3], maxTrades: 5000 },
} as const;

function printHelp(): void {
  console.log(`Usage:
  npm run simulate:batch -- [options]

Options:
  --preset <quick|standard|full>  Batch preset (default: standard)
  --traders <addr1,addr2>         Comma-separated trader addresses
  --copy-percent <number>         Percent of each trade to mirror (default: 10)
  --starting-capital <number>     Virtual starting capital (default: 1000)
  --min-order <number>            Skip mirrored trades below this USD size (default: 1)
  --help                          Show this help
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (hasFlag(args, "--help")) {
    printHelp();
    return;
  }

  const presetName =
    (getStringFlag(args, "--preset", "standard") as keyof typeof PRESETS);
  const preset = PRESETS[presetName] ?? PRESETS.standard;
  const traderCsv = getStringFlag(args, "--traders");
  const traders = traderCsv
    ? traderCsv.split(",").map((value) => value.trim()).filter(Boolean)
    : DEFAULT_TRADERS;

  const copyPercentage = getNumberFlag(args, "--copy-percent", 10);
  const startingCapital = getNumberFlag(args, "--starting-capital", 1000);
  const minOrderSizeUsd = getNumberFlag(args, "--min-order", 1);

  const configs: SimulationConfig[] = [];
  for (const traderAddress of traders) {
    for (const multiplier of preset.multipliers) {
      configs.push({
        traderAddress,
        historyDays: preset.days,
        copyPercentage,
        multiplier,
        startingCapital,
        minOrderSizeUsd,
        maxTrades: preset.maxTrades,
        tag: `${presetName}-m${String(multiplier).replace(".", "p")}`,
      });
    }
  }

  console.log(colors.cyan(`\nRunning ${configs.length} simulation(s)...\n`));

  for (let index = 0; index < configs.length; index += 1) {
    const config = configs[index];
    console.log(
      colors.bold(
        `[${index + 1}/${configs.length}] ${config.traderAddress.slice(0, 10)}... ` +
          `${config.historyDays}d @ ${config.multiplier}x`,
      ),
    );
    try {
      const result = await runSimulation(config);
      const savedPath = saveSimulationResult(result);
      console.log(colors.green(`Saved: ${savedPath}\n`));
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      console.log(colors.red(`Failed: ${detail}\n`));
    }
  }
}

main().catch((error) => {
  const detail = error instanceof Error ? error.message : String(error);
  console.error(colors.red(`Batch failed: ${detail}`));
  process.exit(1);
});
