import fs from "fs";
import path from "path";
import { getPositionalArgs } from "../lib/args";
import {
  analyzeTrader,
  printAnalysisSummary,
  formatTraderReport,
} from "../lib/analyze";
import { colors } from "../lib/colors";
import { ensureDir, sanitizeFilePart, writeJson } from "../lib/fs";
import { TraderAnalysis } from "../lib/types";

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const addresses = getPositionalArgs(args);

  if (addresses.length === 0) {
    console.log(`Usage:
  npm run analyze -- <address> [address...]
`);
    return;
  }

  const outputDir = path.join(process.cwd(), "trader_analysis_results");
  ensureDir(outputDir);

  const analyses: TraderAnalysis[] = [];
  for (const address of addresses) {
    console.log(colors.cyan(`\nAnalyzing ${address}...`));
    const analysis = await analyzeTrader(address);
    analyses.push(analysis);

    const baseName = sanitizeFilePart(`${analysis.address}_${analysis.label}`);
    const jsonPath = path.join(outputDir, `${baseName}.json`);
    const textPath = path.join(outputDir, `${baseName}.txt`);

    writeJson(jsonPath, analysis);
    fs.writeFileSync(textPath, formatTraderReport(analysis), "utf8");
    console.log(colors.green(`Saved: ${jsonPath}`));
    console.log(colors.green(`Saved: ${textPath}`));
  }

  writeJson(path.join(outputDir, "_summary.json"), analyses);
  printAnalysisSummary(analyses);
}

main().catch((error) => {
  const detail = error instanceof Error ? error.message : String(error);
  console.error(colors.red(`Analysis failed: ${detail}`));
  process.exit(1);
});
