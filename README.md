# Clacca

A web app for the weekly 7-fold Clacca: collect each player's pick, track results and keep the season's leaderboard and stats.

## Running it

Open `index.html` in a browser. You don't need to install or build anything.

## How it works

- **Players:** Alex, James, Oli, Sam, Tom, Will, Zach.
- **Placer rota:** goes round in alphabetical order. The first gameweek starts with **Will**, then Zach, Alex, James and so on. You can override the placer on any gameweek.
- **Odds rule:** each pick must be **1.40 decimal or above** (2/5 or longer), so 1.40 is allowed but 1.39 isn't. Enter odds as `4/6`, `11/10`, `evens` or a decimal like `1.67`. Short prices are rejected. You can change the minimum in Settings.
- **Stake:** £15 by default. You can change it per gameweek or in Settings.
- **Results:** mark each leg as Won, Lost, Void or Pending. Void legs drop out of the acca odds.

## Pages

- **Dashboard:** the live gameweek, who still owes a pick, potential return, the placing rota and a mini leaderboard.
- **Gameweeks:** start a weekend or midweek gameweek, then enter each pick with its selection, match, kick-off date and time, odds and justification. Saved picks flash green with a "✓ Saved" badge. You can also settle results and copy a summary for the group chat.
- **Leaderboard:** a sortable table showing form, W/L/V, win %, average odds, best winner, streaks, solo busts, £1-singles P/L and how many times each person placed the bet. It also has awards like Sharpshooter, Golden Boot and The Bottler.
- **Stats:** group P/L, acca and leg hit rates, near misses, a win % chart, a winners-over-time chart, a results grid, records, and each placer's "lucky hands" record.

You can filter stats by season or view them all-time.

## Data

The 2026/27 results for GW1–20 load automatically the first time the app opens in a new browser. Placers weren't recorded for those weeks, so they show as "Not recorded" (you can fill them in on each gameweek's page). GW21 is next, with Will placing.

Data is saved in the browser's local storage, so it only lives on the device and browser you use. Use **Settings → Export backup** regularly. Others can load the exported file with **Import backup**.
