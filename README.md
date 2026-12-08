# Sello

Seal a forecast on Solana before the outcome is known, then build a public track record.

**Problem.** People say "I called it" after the fact. Screenshots can be faked and posts can be deleted.

**Solution.** Write a forecast with a confidence level. It is stored as a signed memo on Solana devnet with a block timestamp. Later you record the outcome and get a Brier score. Anyone can open your public link and check every proof.

**Why Solana.** Cheap, fast, timestamped records signed by your own wallet. No backend or database: the chain is the database.

## What you can check
Each score shows its formula. The summary compares you with always answering 50%, groups forecasts by confidence (calibration), counts past due unresolved forecasts and warns when the sample is small. The confidence number is the user's own estimate; the app does not generate predictions.

## How to use
1. Set Phantom or Solflare to devnet and get test SOL at https://faucet.solana.com
2. Open the demo, connect, seal a forecast.
3. On the resolution date, mark the outcome.

## Run locally
`npx serve .` (wallets do not work from a `file://` page).

## Limitations
- Devnet only. No money, no trading, no betting.
- Outcomes are self-reported; there is no oracle yet.
- A user can use several wallets and show only the best one.
- Shows the latest 40 transactions of a wallet.

## Next
Oracle-based resolution, calibration chart, leaderboards.

## Built during the hackathon
All app code in `index.html` and `app.js`, written with AI assistance. `solana-web3.min.js` is the open source @solana/web3.js 1.98.4 library from npm.
