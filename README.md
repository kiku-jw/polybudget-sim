# polybudget-sim

Simulation-first CLI for researching public prediction-market traders and backtesting simple copy-style strategies on historical data.

This repository is intentionally research-only:

- no wallet support
- no private keys
- no order placement
- no bot automation
- no dashboard for live operations

It only reads public market data and writes local JSON reports.

Note: Polymarket's public historical activity endpoint currently enforces an offset cap, so very large trader histories may be truncated.

## What it does

- fetches public trader activity from Polymarket data endpoints
- simulates copy-style strategies with virtual capital
- saves run outputs into `simulation_results/`
- compares saved runs side by side
- analyzes trader history and positions into local reports

## Install

```bash
git clone https://github.com/kiku-jw/polybudget-sim.git
cd polybudget-sim
npm install
npm run build
```

## Quick Start

Run one simulation:

```bash
npm run simulate -- \
  --trader 0x7c3db723f1d4d8cb9c550095203b686cb11e5c6b \
  --days 30 \
  --copy-percent 10 \
  --multiplier 1 \
  --starting-capital 1000
```

Run a preset batch:

```bash
npm run simulate:batch -- --preset standard
```

Analyze one or more traders:

```bash
npm run analyze -- \
  0x7c3db723f1d4d8cb9c550095203b686cb11e5c6b \
  0x6bab41a0dc40d6dd4c1a915b8c01969479fd1292
```

Compare saved simulation runs:

```bash
npm run compare
```

## Output folders

- `simulation_results/` for saved simulation JSON files
- `trader_analysis_results/` for trader analysis JSON and text reports
- `trader_data_cache/` for cached raw trade history pulls

## Strategy Model

The simulator mirrors a percentage of each public trade's notional size using virtual capital. It is a rough research model, not an execution model. It does not account for:

- orderbook slippage in depth
- latency and queue position
- fees and settlement edge cases
- private trader state that is not visible in public data

Treat the outputs as research artifacts, not as trading advice.

## Commands

- `npm run simulate` runs one CLI-configured scenario
- `npm run simulate:batch` runs preset combinations across one or more traders
- `npm run analyze` writes trader summary reports from public data
- `npm run compare` reads saved simulation files and prints a leaderboard

## License

AGPL-3.0

<!-- author-links:start -->
<p align="center">
  <a href="https://kikuai.dev/"><img src="https://img.shields.io/badge/Website-kikuai.dev-111827?style=for-the-badge&logo=safari&logoColor=white" alt="KikuAI website"></a>
  <a href="https://t.me/kiku_ai"><img src="https://img.shields.io/badge/Telegram-%40kiku__ai-26A5E4?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram @kiku_ai"></a>
  <a href="https://github.com/kiku-jw"><img src="https://img.shields.io/badge/GitHub-%40kiku--jw-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub @kiku-jw"></a>
</p>
<p align="center">
  <sub>Follow new projects and updates from <a href="https://github.com/kiku-jw">@kiku-jw</a>.</sub>
</p>
<!-- author-links:end -->
