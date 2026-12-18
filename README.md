# Clacca

A web app for the weekly 7-fold Clacca: collect each player's pick, track results and keep the season's leaderboard and stats.

## Running it

Open `index.html` in a browser. You don't need to install or build anything.

Until Firebase is set up (see **Sharing with the group** below), data is only saved in the browser you're using. The badge in the top bar says **This device only**.

## Sharing with the group (one-off setup, about 10 minutes)

### 1. Create the database

1. Go to <https://console.firebase.google.com>, sign in with a Google account and click **Create a project**. Call it something like `clacca`. You can turn Google Analytics off.
2. In the left menu, open **Build → Firestore Database → Create database**. Choose the **europe-west2 (London)** location and start in **production mode**.
3. Open the **Rules** tab, replace everything with the contents of `firestore.rules`, and click **Publish**.

### 2. Connect the site

1. Go to **Project settings** (the cog icon) → **General** → **Your apps**, click the **</>** (Web) icon and register an app called `clacca`. You don't need Firebase Hosting.
2. Copy the `firebaseConfig = { ... }` object it shows you.
3. Open `js/firebase-config.js` and replace `null` with that object. Follow the example in the file.
4. Reload the site. The top-bar badge should turn green: **Live – synced**.

The first time the site connects, it uploads the data from your browser (including the GW1–20 results) to the database.

### 3. Put it online

1. Go to <https://app.netlify.com/drop> and sign up for free.
2. Drag this whole project folder onto the page. You'll get a link like `https://something.netlify.app`. You can rename it in **Site settings**.
3. Send that link to the group. Everyone sees the same live gameweek and picks, and when anyone saves, everyone else's screen updates.

If you change any files later, drag the folder onto the site's **Deploys** page on Netlify again.

**Note:** there are no logins, so anyone with the link can add or change picks. The database rules only let it touch Clacca data. The Firebase config is not a secret; it is designed to sit in web pages.

## How it works

- **Players:** Alex, James, Oli, Sam, Tom, Will, Zach.
- **Placer rota:** goes round in alphabetical order. The first gameweek starts with **Will**, then Zach, Alex, James and so on. You can override the placer on any gameweek.
- **Odds rule:** each pick must be **1.40 decimal or above** (2/5 or longer), so 1.40 is allowed but 1.39 isn't. Enter odds as `4/6`, `11/10`, `evens` or a decimal like `1.67`. Short prices are rejected. You can change the minimum in Settings.
- **Stake:** £15 by default. You can change it per gameweek or in Settings.
- **Results:** mark each leg as Won, Lost, Void or Pending. Void legs drop out of the acca odds.

## Pages

- **Dashboard:** the live gameweek, who still owes a pick, potential return, the placing rota and a mini leaderboard.
- **Gameweeks:** every gameweek, past and live. Open one to enter each pick with its selection, match, kick-off date and time, odds and justification. Saved picks flash green with a "✓ Saved" badge. You can also settle results and copy a summary for the group chat.
- **Leaderboard:** a sortable table showing form, W/L/V, win %, average odds, best winner, streaks, solo busts, £1-singles P/L and how many times each person placed the bet. It also has awards like Sharpshooter, Golden Boot and The Bottler.
- **Admin:** start the next gameweek (weekend or midweek). The number, placer and stake are filled in for you, and the gameweek goes live for everyone straight away.
- **Stats:** group P/L, acca and leg hit rates, near misses, a win % chart, a winners-over-time chart, a results grid, records, and each placer's "lucky hands" record.

You can filter stats by season or view them all-time.

## Data

The 2026/27 results for GW1–20 load automatically the first time the app opens in a new browser. Placers weren't recorded for those weeks, so they show as "Not recorded" (you can fill them in on each gameweek's page). GW21 is next, with Will placing.

Once Firebase is connected, all data lives in your Firestore database. Gameweeks, picks and results sync live, and each pick is saved on its own, so two people saving at the same time don't overwrite each other. Use **Settings → Export backup** now and then to keep a copy.
