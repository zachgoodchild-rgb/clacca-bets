window.Clacca = window.Clacca || {};

(function (C) {
  'use strict';

  function accaSummary(gw, players) {
    const legs = players.filter((p) => gw.picks[p]).map((p) => Object.assign({ player: p }, gw.picks[p]));
    const tally = { won: 0, lost: 0, void: 0, pending: 0 };
    legs.forEach((l) => { tally[l.result] += 1; });
    const complete = legs.length === players.length;
    const combined = legs.reduce((acc, l) => (l.result === 'void' ? acc : acc * (l.decimal || 1)), 1);
    const losers = legs.filter((l) => l.result === 'lost').map((l) => l.player);

    let status;
    if (tally.lost > 0) status = 'lost';
    else if (!complete) status = 'open';
    else if (tally.pending > 0) status = 'pending';
    else if (tally.void === legs.length) status = 'void';
    else status = 'won';

    const stake = gw.stake;
    const potentialReturn = stake * combined;
    let returns = null;
    if (status === 'won') returns = potentialReturn;
    else if (status === 'void') returns = stake;
    else if (status === 'lost') returns = 0;

    return {
      legs, tally, complete, combined, losers, status, stake, potentialReturn, returns,
      missing: players.filter((p) => !gw.picks[p])
    };
  }

  function emptyPlayer(name) {
    return {
      name, picks: 0, won: 0, lost: 0, void: 0, pending: 0,
      oddsSum: 0, wonOddsSum: 0, bestWinner: null, soloBusts: 0, placed: 0,
      singlesPL: 0, currentStreak: { type: null, count: 0 }, longestWinStreak: 0,
      longestLossStreak: 0, form: [], history: []
    };
  }

  function compute(data, season) {
    const players = data.settings.players;
    const all = C.store.orderedGameweeks();
    const gws = season && season !== 'all' ? all.filter((g) => g.season === season) : all;

    const byPlayer = {};
    players.forEach((p) => { byPlayer[p] = emptyPlayer(p); });

    const group = {
      gameweeks: gws.length, accasWon: 0, accasLost: 0, accasPending: 0, accasVoid: 0,
      staked: 0, returned: 0, nearMisses: 0, biggestOdds: null, biggestWin: null,
      legsWon: 0, legsLost: 0
    };

    const series = { labels: [], wins: {}, winPct: {} };
    players.forEach((p) => { series.wins[p] = []; series.winPct[p] = []; });

    const summaries = {};

    gws.forEach((gw) => {
      const s = accaSummary(gw, players);
      summaries[gw.id] = s;

      if (s.status === 'won') group.accasWon += 1;
      else if (s.status === 'lost') group.accasLost += 1;
      else if (s.status === 'void') group.accasVoid += 1;
      else group.accasPending += 1;

      if (s.complete) {
        group.staked += s.stake;
        if (!group.biggestOdds || s.combined > group.biggestOdds.combined) {
          group.biggestOdds = { gw, combined: s.combined };
        }
      }
      if (s.returns) group.returned += s.returns;
      if (s.status === 'won' && (!group.biggestWin || s.returns > group.biggestWin.returns)) {
        group.biggestWin = { gw, returns: s.returns };
      }
      if (s.status === 'lost' && s.losers.length === 1 && s.complete) group.nearMisses += 1;

      if (byPlayer[gw.placer]) byPlayer[gw.placer].placed += 1;

      s.legs.forEach((leg) => {
        const st = byPlayer[leg.player];
        if (!st) return;
        st.picks += 1;
        st[leg.result] += 1;
        st.oddsSum += leg.decimal || 0;
        st.history.push({ gw, leg });
        if (leg.result === 'won') {
          group.legsWon += 1;
          st.wonOddsSum += leg.decimal || 0;
          st.singlesPL += (leg.decimal || 1) - 1;
          if (!st.bestWinner || leg.decimal > st.bestWinner.leg.decimal) st.bestWinner = { gw, leg };
        } else if (leg.result === 'lost') {
          group.legsLost += 1;
          st.singlesPL -= 1;
          if (s.losers.length === 1 && s.complete) st.soloBusts += 1;
        }
        if (leg.result === 'won' || leg.result === 'lost') {
          const type = leg.result;
          st.currentStreak = st.currentStreak.type === type
            ? { type, count: st.currentStreak.count + 1 }
            : { type, count: 1 };
          if (type === 'won') st.longestWinStreak = Math.max(st.longestWinStreak, st.currentStreak.count);
          else st.longestLossStreak = Math.max(st.longestLossStreak, st.currentStreak.count);
        }
        if (leg.result !== 'pending') st.form.push(leg.result);
      });

      series.labels.push(gw);
      players.forEach((p) => {
        const st = byPlayer[p];
        series.wins[p].push(st.won);
        const settled = st.won + st.lost;
        series.winPct[p].push(settled ? (st.won / settled) * 100 : null);
      });
    });

    const table = players.map((p) => {
      const st = byPlayer[p];
      const settled = st.won + st.lost;
      return Object.assign(st, {
        settled,
        winPct: settled ? (st.won / settled) * 100 : null,
        avgOdds: st.picks ? st.oddsSum / st.picks : null,
        avgWinningOdds: st.won ? st.wonOddsSum / st.won : null,
        form: st.form.slice(-5)
      });
    });

    group.net = group.returned - group.staked;
    const legsSettled = group.legsWon + group.legsLost;
    group.legWinPct = legsSettled ? (group.legsWon / legsSettled) * 100 : null;
    const accasSettled = group.accasWon + group.accasLost;
    group.accaWinPct = accasSettled ? (group.accasWon / accasSettled) * 100 : null;

    return { players, gameweeks: gws, summaries, table, group, series, awards: awards(table) };
  }

  function sortLeaderboard(table) {
    return table.slice().sort((a, b) =>
      (b.winPct == null ? -1 : b.winPct) - (a.winPct == null ? -1 : a.winPct) ||
      b.won - a.won ||
      (b.avgOdds || 0) - (a.avgOdds || 0) ||
      a.name.localeCompare(b.name));
  }

  function leader(table, key, filter, lowest) {
    const pool = table.filter(filter || (() => true)).filter((r) => r[key] != null);
    if (!pool.length) return null;
    const sorted = pool.slice().sort((a, b) => (lowest ? a[key] - b[key] : b[key] - a[key]));
    const top = sorted[0][key];
    if (!lowest && top <= 0 && key !== 'singlesPL') return null;
    return { names: sorted.filter((r) => r[key] === top).map((r) => r.name), value: top };
  }

  function awards(table) {
    const hasSettled = (r) => r.settled > 0;
    return {
      sharpshooter: leader(table, 'winPct', hasSettled),
      goldenBoot: leader(table, 'won'),
      bottler: leader(table, 'soloBusts'),
      bigOdds: leader(table, 'avgOdds', (r) => r.picks > 0),
      streak: leader(table, 'longestWinStreak'),
      bookieBasher: leader(table, 'singlesPL', hasSettled)
    };
  }

  C.stats = { accaSummary, compute, sortLeaderboard };
})(window.Clacca);
