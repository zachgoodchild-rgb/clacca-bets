(function (C) {
  'use strict';

  const { store, stats, odds } = C;
  const app = document.getElementById('app');
  const ui = {
    season: store.get().settings.currentSeason,
    editing: new Set(),
    sort: { key: 'rank', dir: 1 }
  };

  const COLORS = {
    Alex: '#e6194b', James: '#3cb44b', Oli: '#4363d8', Sam: '#f58231',
    Tom: '#911eb4', Will: '#14b8a6', Zach: '#f0b429'
  };
  const RESULT_LABEL = { won: 'Won', lost: 'Lost', void: 'Void', pending: 'Pending' };
  const STATUS_LABEL = { won: 'Landed! 🎉', lost: 'Lost', void: 'Void', pending: 'In play', open: 'Collecting picks' };

  // ---------- helpers ----------
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function color(name) { return COLORS[name] || '#64748b'; }
  function pct(v) { return v == null ? '–' : v.toFixed(0) + '%'; }
  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso + 'T00:00:00');
    return isNaN(d) ? iso : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  }
  function gwTitle(gw) { return 'GW' + gw.number + (gw.type === 'midweek' ? ' (Midweek)' : ''); }
  function avatar(name) {
    return '<span class="avatar" style="--c:' + color(name) + '">' + esc(name.charAt(0)) + '</span>';
  }
  function playerTag(name) { return '<span class="player">' + avatar(name) + esc(name) + '</span>'; }
  function placerTag(name) { return name ? playerTag(name) : '<span class="muted">Not recorded</span>'; }
  function placerOptions(selected, allowBlank) {
    return (allowBlank ? '<option value=""' + (!selected ? ' selected' : '') + '>Not recorded</option>' : '') +
      store.get().settings.players.map((p) => '<option' + (p === selected ? ' selected' : '') + '>' + esc(p) + '</option>').join('');
  }
  function oddsCell(pick) {
    const dec = odds.formatDecimal(pick.decimal);
    return '<strong>' + esc(pick.oddsText) + '</strong>' + (pick.oddsText === dec ? '' : '<span class="muted small">' + dec + '</span>');
  }
  function namesList(l) { return l ? l.names.map(esc).join(' & ') : '–'; }
  function statusPill(status) {
    return '<span class="pill pill-' + status + '">' + esc(STATUS_LABEL[status] || status) + '</span>';
  }
  function resultBadge(r) { return '<span class="res res-' + r + '">' + esc(RESULT_LABEL[r]) + '</span>'; }
  function formDots(form) {
    if (!form.length) return '<span class="muted">–</span>';
    return '<span class="form">' + form.map((r) =>
      '<span class="dot dot-' + r + '" title="' + RESULT_LABEL[r] + '">' + (r === 'won' ? 'W' : r === 'lost' ? 'L' : 'V') + '</span>').join('') + '</span>';
  }
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('show'), 2600);
  }
  function seasonSelect() {
    const opts = store.seasons().map((s) =>
      '<option value="' + esc(s) + '"' + (s === ui.season ? ' selected' : '') + '>' + esc(s) + '</option>').join('');
    return '<label class="season-select">Season <select data-change="season">' + opts +
      '<option value="all"' + (ui.season === 'all' ? ' selected' : '') + '>All time</option></select></label>';
  }
  function tile(label, value, sub) {
    return '<div class="tile"><div class="tile-label">' + esc(label) + '</div><div class="tile-value">' + value +
      '</div>' + (sub ? '<div class="tile-sub">' + sub + '</div>' : '') + '</div>';
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    return Promise.resolve();
  }
  function rotationFrom(start) {
    const players = store.get().settings.players;
    const i = Math.max(0, players.indexOf(start));
    return players.slice(i).concat(players.slice(0, i));
  }
  function activeGameweek() {
    const players = store.get().settings.players;
    const gws = store.orderedGameweeks();
    for (let i = gws.length - 1; i >= 0; i--) {
      const s = stats.accaSummary(gws[i], players);
      if (s.status === 'open' || s.status === 'pending') return gws[i];
    }
    return null;
  }

  // ---------- views ----------
  function viewDashboard() {
    const data = store.get();
    const res = stats.compute(data, ui.season);
    const g = res.group;
    const active = activeGameweek();
    const next = store.nextPlacer();
    let hero;

    if (active) {
      const s = stats.accaSummary(active, data.settings.players);
      hero = '<section class="card hero">' +
        '<div class="hero-head"><div><h2>' + esc(gwTitle(active)) + '</h2><p class="muted">' + esc(fmtDate(active.date)) +
        ' · ' + esc(active.season) + '</p></div>' + statusPill(s.status) + '</div>' +
        '<div class="hero-grid">' +
        tile('Picks in', s.legs.length + ' / ' + data.settings.players.length,
          s.missing.length ? 'Waiting on ' + s.missing.map(esc).join(', ') : 'All in – get it on!') +
        tile('Acca odds', odds.formatDecimal(s.combined), 'decimal') +
        tile('Potential return', odds.formatMoney(s.potentialReturn), 'from ' + odds.formatMoney(active.stake)) +
        tile('Placing the bet', playerTag(active.placer), 'Then ' + esc(rotationFrom(active.placer)[1])) +
        '</div>' +
        '<div class="hero-picks">' + data.settings.players.map((p) => {
          const pick = active.picks[p];
          return '<div class="mini-pick ' + (pick ? 'res-bg-' + pick.result : 'missing') + '">' + avatar(p) +
            '<div><strong>' + esc(p) + '</strong><span>' + (pick ? esc(pick.selection) + ' @ ' + esc(pick.oddsText) : 'No pick yet') + '</span></div></div>';
        }).join('') + '</div>' +
        '<div class="actions"><a class="btn primary" href="#/gameweek/' + esc(active.id) + '">Open ' + esc(gwTitle(active)) + '</a></div>' +
        '</section>';
    } else {
      hero = '<section class="card hero">' +
        '<div class="hero-head"><div><h2>No live gameweek</h2><p class="muted">Time to get the next Clacca going.</p></div></div>' +
        '<div class="hero-grid">' + tile('Next to place the bet', playerTag(next), 'Then ' + esc(rotationFrom(next)[1])) +
        tile('Stake', odds.formatMoney(data.settings.stake)) +
        tile('Min odds per pick', data.settings.minDecimal.toFixed(2) + '+', 'decimal (2/5 or longer)') + '</div>' +
        '<div class="actions"><a class="btn primary" href="#/admin">Start ' +
        esc(data.settings.currentSeason) + ' GW' + store.nextNumber(data.settings.currentSeason) + '</a></div></section>';
    }

    const rotation = rotationFrom(active ? active.placer : next);
    const rotationHtml = '<section class="card"><h3>Placing rota</h3><ol class="rota">' + rotation.map((p, i) =>
      '<li class="' + (i === 0 ? 'current' : '') + '">' + playerTag(p) + (i === 0 ? '<span class="tag">' + (active ? 'This week' : 'Up next') + '</span>' : '') + '</li>').join('') +
      '</ol><p class="muted small">Rotates alphabetically: ' + esc(store.get().settings.players.join(' → ')) + ' → …</p></section>';

    const top = stats.sortLeaderboard(res.table);
    const lb = '<section class="card"><div class="card-head"><h3>Leaderboard</h3><a href="#/leaderboard">Full table →</a></div>' +
      '<table class="table compact"><thead><tr><th>#</th><th>Player</th><th>W-L</th><th>Win %</th><th>Form</th></tr></thead><tbody>' +
      top.map((r, i) => '<tr><td>' + (i + 1) + '</td><td>' + playerTag(r.name) + '</td><td>' + r.won + '-' + r.lost +
        '</td><td><strong>' + pct(r.winPct) + '</strong></td><td>' + formDots(r.form) + '</td></tr>').join('') +
      '</tbody></table></section>';

    const summary = '<section class="tiles">' +
      tile('Accas landed', g.accasWon + ' / ' + (g.accasWon + g.accasLost), g.accaWinPct == null ? 'None settled yet' : pct(g.accaWinPct) + ' hit rate') +
      tile('Group P/L', '<span class="' + (g.net >= 0 ? 'pos' : 'neg') + '">' + odds.formatMoney(g.net) + '</span>',
        odds.formatMoney(g.staked) + ' staked · ' + odds.formatMoney(g.returned) + ' back') +
      tile('Leg win rate', pct(g.legWinPct), g.legsWon + ' won · ' + g.legsLost + ' lost') +
      tile('Agonising near misses', String(g.nearMisses), 'Accas lost by a single leg') +
      '</section>';

    return '<div class="page-head"><h2>Dashboard</h2>' + seasonSelect() + '</div>' +
      hero + summary + '<div class="two-col">' + lb + rotationHtml + '</div>';
  }

  function viewGameweeks() {
    const data = store.get();
    const res = stats.compute(data, ui.season);

    const rows = res.gameweeks.slice().reverse().map((gw) => {
      const s = res.summaries[gw.id];
      return '<tr class="clickable" data-href="#/gameweek/' + esc(gw.id) + '">' +
        '<td><a href="#/gameweek/' + esc(gw.id) + '"><strong>' + esc(gwTitle(gw)) + '</strong></a><div class="muted small">' + esc(gw.season) + '</div></td>' +
        '<td>' + esc(fmtDate(gw.date)) + '</td>' +
        '<td>' + placerTag(gw.placer) + '</td>' +
        '<td>' + s.legs.length + '/' + data.settings.players.length + '</td>' +
        '<td>' + odds.formatDecimal(s.combined) + '</td>' +
        '<td>' + (s.returns != null ? odds.formatMoney(s.returns) : '<span class="muted">' + odds.formatMoney(s.potentialReturn) + ' pot.</span>') + '</td>' +
        '<td>' + statusPill(s.status) + '</td>' +
        '<td>' + (s.losers.length ? s.losers.map(esc).join(', ') : '<span class="muted">–</span>') + '</td></tr>';
    }).join('');

    const list = '<section class="card"><h3>All gameweeks</h3>' + (rows
      ? '<div class="table-wrap"><table class="table"><thead><tr><th>Gameweek</th><th>Date</th><th>Placer</th><th>Picks</th><th>Odds</th><th>Return</th><th>Status</th><th>Busted by</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      : '<p class="empty">No gameweeks yet for this season. Start one from the <a href="#/admin">Admin</a> tab.</p>') + '</section>';

    return '<div class="page-head"><h2>Gameweeks</h2>' + seasonSelect() + '</div>' + list;
  }

  function viewAdmin() {
    const data = store.get();
    const season = data.settings.currentSeason;
    const active = activeGameweek();

    const live = active
      ? '<section class="card notice"><strong>' + esc(gwTitle(active)) + ' is live.</strong> ' +
        '<a href="#/gameweek/' + esc(active.id) + '">Open it</a> to collect picks and settle results. You can still start another gameweek below if you need to.</section>'
      : '';

    const form = '<section class="card" id="new-gw"><h3>Start a new gameweek</h3>' +
      '<p class="muted small">Once you create it, the gameweek goes live for everyone who opens the site' +
      (store.isShared() ? '.' : ' on <strong>this device</strong> only – connect Firebase to share it (see Settings).') + '</p>' +
      '<form data-form="new-gameweek" class="grid-form">' +
      '<label>Season<input name="season" value="' + esc(season) + '" required></label>' +
      '<label>Gameweek #<input name="number" type="number" min="1" value="' + store.nextNumber(season) + '" required></label>' +
      '<label>Type<select name="type"><option value="weekend">Weekend</option><option value="midweek">Midweek</option></select></label>' +
      '<label>Date<input name="date" type="date" value="' + esc(store.todayISO()) + '" required></label>' +
      '<label>Placing the bet<select name="placer">' + placerOptions(store.nextPlacer(), false) + '</select></label>' +
      '<label>Stake (£)<input name="stake" type="number" min="0" step="0.01" value="' + esc(data.settings.stake) + '" required></label>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Start gameweek</button></div>' +
      '</form></section>';

    return '<div class="page-head"><h2>Admin</h2></div>' + live + form +
      '<section class="card"><h3>Other admin tasks</h3><ul class="plain-list">' +
      '<li>Edit or delete a gameweek from the bottom of its page (via <a href="#/gameweeks">Gameweeks</a>).</li>' +
      '<li>Change the stake, minimum odds and season, and back up the data, in <a href="#/settings">Settings</a>.</li></ul></section>';
  }

  function fmtKickoff(v) {
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d)) return v;
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' +
      d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }

  function pickRow(gw, player) {
    const pick = gw.picks[player];
    const key = gw.id + ':' + player;
    const editing = !pick || ui.editing.has(key);
    if (editing) {
      const ids = 'pk-' + esc(gw.id) + '-' + esc(player);
      return '<div class="pick-row editing">' +
        '<div class="pick-who">' + playerTag(player) + '</div>' +
        '<form data-form="pick" data-gw="' + esc(gw.id) + '" data-player="' + esc(player) + '" class="pick-form">' +
        '<label for="' + ids + '-sel">Selection<input id="' + ids + '-sel" name="selection" placeholder="e.g. Arsenal to win" value="' + esc(pick ? pick.selection : '') + '" required></label>' +
        '<label for="' + ids + '-match">Match / event<input id="' + ids + '-match" name="match" placeholder="e.g. Arsenal v Spurs (optional)" value="' + esc(pick ? pick.match : '') + '"></label>' +
        '<label for="' + ids + '-ko">Kick-off date &amp; time<input id="' + ids + '-ko" name="kickoff" type="datetime-local" value="' + esc(pick ? pick.kickoff : (gw.date ? gw.date + 'T15:00' : '')) + '" required></label>' +
        '<label for="' + ids + '-odds" class="odds-field">Odds<input id="' + ids + '-odds" name="odds" placeholder="e.g. 1.67 or 4/6" value="' + esc(pick ? pick.oddsText : '') + '" required data-input="odds" autocomplete="off">' +
        '<span class="odds-hint" aria-live="polite"></span></label>' +
        '<label for="' + ids + '-why" class="full">Justification<textarea id="' + ids + '-why" name="justification" rows="2" placeholder="Why this pick? Form, injuries, gut feeling…">' + esc(pick ? pick.justification : '') + '</textarea></label>' +
        '<div class="pick-form-actions"><button class="btn primary" type="submit">Save pick</button>' +
        (pick ? '<button class="btn ghost" type="button" data-action="cancel-edit" data-gw="' + esc(gw.id) + '" data-player="' + esc(player) + '">Cancel</button>' : '') +
        '</div></form></div>';
    }
    const resultButtons = store.RESULTS.map((r) =>
      '<button type="button" class="seg seg-' + r + (pick.result === r ? ' active' : '') + '" data-action="result" data-gw="' + esc(gw.id) +
      '" data-player="' + esc(player) + '" data-result="' + r + '" aria-pressed="' + (pick.result === r) + '">' + RESULT_LABEL[r] + '</button>').join('');
    const saved = ui.justSaved === key;
    return '<div class="pick-row res-bg-' + pick.result + (saved ? ' just-saved' : '') + '" data-pick="' + esc(key) + '">' +
      '<div class="pick-who">' + playerTag(player) + (saved ? '<span class="saved-badge" role="status">✓ Saved</span>' : '') + '</div>' +
      '<div class="pick-detail"><strong>' + esc(pick.selection) + '</strong>' + (pick.match ? '<span class="muted"> · ' + esc(pick.match) + '</span>' : '') +
      (pick.kickoff ? '<div class="muted small">🕒 ' + esc(fmtKickoff(pick.kickoff)) + '</div>' : '') +
      (pick.justification ? '<div class="justification">“' + esc(pick.justification) + '”</div>' : '') + '</div>' +
      '<div class="pick-odds">' + oddsCell(pick) + '</div>' +
      '<div class="segmented" role="group" aria-label="Result for ' + esc(player) + '">' + resultButtons + '</div>' +
      '<div class="pick-actions"><button class="icon-btn" title="Edit pick" data-action="edit-pick" data-gw="' + esc(gw.id) + '" data-player="' + esc(player) + '">✎</button>' +
      '<button class="icon-btn" title="Remove pick" data-action="remove-pick" data-gw="' + esc(gw.id) + '" data-player="' + esc(player) + '">✕</button></div>' +
      '</div>';
  }

  function viewGameweek(id) {
    const data = store.get();
    const gw = store.findGameweek(id);
    if (!gw) return '<section class="card"><p class="empty">Gameweek not found.</p><a class="btn" href="#/gameweeks">Back to gameweeks</a></section>';
    const s = stats.accaSummary(gw, data.settings.players);

    const head = '<div class="page-head"><div><a class="back" href="#/gameweeks">← Gameweeks</a><h2>' + esc(gwTitle(gw)) +
      ' <span class="muted">' + esc(gw.season) + '</span></h2><p class="muted">' + esc(fmtDate(gw.date)) + '</p></div>' + statusPill(s.status) + '</div>';

    const summary = '<section class="tiles">' +
      tile('Placing the bet', placerTag(gw.placer)) +
      tile('Stake', odds.formatMoney(gw.stake)) +
      tile('Acca odds', odds.formatDecimal(s.combined), s.tally.void ? s.tally.void + ' void leg(s) removed' : 'decimal') +
      tile(s.status === 'won' || s.status === 'void' ? 'Returned' : s.status === 'lost' ? 'Would have returned' : 'Potential return',
        '<span class="' + (s.status === 'won' ? 'pos' : '') + '">' + odds.formatMoney(s.status === 'won' || s.status === 'void' ? s.returns : s.potentialReturn) + '</span>',
        s.status === 'lost' ? 'Busted by ' + s.losers.map(esc).join(', ') + (s.losers.length === 1 ? ' 😬' : '') : s.tally.won + ' won · ' + s.tally.pending + ' pending') +
      '</section>';

    const picks = '<section class="card"><div class="card-head"><h3>Picks</h3><span class="muted small">Each pick must be ' +
      data.settings.minDecimal.toFixed(2) + ' or above (decimal)</span></div>' +
      '<div class="picks">' + data.settings.players.map((p) => pickRow(gw, p, data.settings)).join('') + '</div>' +
      '<div class="actions"><button class="btn" data-action="copy-gw" data-gw="' + esc(gw.id) + '">📋 Copy for the group chat</button>' +
      (s.legs.length ? '<button class="btn ghost" data-action="settle-all" data-gw="' + esc(gw.id) + '">Mark remaining as won</button>' : '') + '</div>' +
      '</section>';

    const details = '<section class="card"><h3>Gameweek details</h3>' +
      '<form data-form="edit-gameweek" data-gw="' + esc(gw.id) + '" class="grid-form">' +
      '<label>Season<input name="season" value="' + esc(gw.season) + '" required></label>' +
      '<label>Gameweek #<input name="number" type="number" min="1" value="' + esc(gw.number) + '" required></label>' +
      '<label>Type<select name="type"><option value="weekend"' + (gw.type === 'weekend' ? ' selected' : '') + '>Weekend</option><option value="midweek"' + (gw.type === 'midweek' ? ' selected' : '') + '>Midweek</option></select></label>' +
      '<label>Date<input name="date" type="date" value="' + esc(gw.date) + '" required></label>' +
      '<label>Placing the bet<select name="placer">' + placerOptions(gw.placer, true) + '</select></label>' +
      '<label>Stake (£)<input name="stake" type="number" min="0" step="0.01" value="' + esc(gw.stake) + '" required></label>' +
      '<label class="full">Notes / banter<textarea name="notes" rows="2" placeholder="e.g. Tom\'s 90th-minute own goal cost us £2k">' + esc(gw.notes) + '</textarea></label>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Save details</button>' +
      '<button class="btn danger" type="button" data-action="delete-gw" data-gw="' + esc(gw.id) + '">Delete gameweek</button></div>' +
      '</form></section>';

    return head + summary + picks + details;
  }

  function viewLeaderboard() {
    const res = stats.compute(store.get(), ui.season);
    const ranked = stats.sortLeaderboard(res.table);
    ranked.forEach((r, i) => { r.rank = i + 1; });
    const { key, dir } = ui.sort;
    const rows = ranked.slice().sort((a, b) => {
      const av = a[key]; const bv = b[key];
      if (key === 'name') return dir * a.name.localeCompare(b.name);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      return dir * (av - bv);
    });

    const cols = [
      ['rank', '#'], ['name', 'Player'], [null, 'Form'], ['picks', 'Picks'], ['won', 'W'], ['lost', 'L'], ['void', 'V'],
      ['winPct', 'Win %'], ['avgOdds', 'Avg odds'], ['avgWinningOdds', 'Avg winning odds'], ['bestWinnerOdds', 'Best winner'],
      ['longestWinStreak', 'Best streak'], ['soloBusts', 'Solo busts'], ['singlesPL', '£1 singles P/L'], ['placed', 'Placed']
    ];
    rows.forEach((r) => { r.bestWinnerOdds = r.bestWinner ? r.bestWinner.leg.decimal : null; });
    const th = cols.map(([k, label]) => k
      ? '<th><button class="sort' + (k === key ? ' active' : '') + '" data-action="sort" data-key="' + k + '">' + esc(label) + (k === key ? (dir === 1 ? ' ▲' : ' ▼') : '') + '</button></th>'
      : '<th>' + esc(label) + '</th>').join('');

    const body = rows.map((r) => '<tr>' +
      '<td>' + r.rank + (r.rank === 1 && r.settled ? ' 👑' : '') + '</td>' +
      '<td>' + playerTag(r.name) + '</td>' +
      '<td>' + formDots(r.form) + '</td>' +
      '<td>' + r.picks + '</td><td>' + r.won + '</td><td>' + r.lost + '</td><td>' + r.void + '</td>' +
      '<td><strong>' + pct(r.winPct) + '</strong></td>' +
      '<td>' + odds.formatDecimal(r.avgOdds) + '</td>' +
      '<td>' + odds.formatDecimal(r.avgWinningOdds) + '</td>' +
      '<td>' + (r.bestWinner ? esc(r.bestWinner.leg.oddsText) + ' <span class="muted small">' + esc(r.bestWinner.leg.selection) + '</span>' : '–') + '</td>' +
      '<td>' + r.longestWinStreak + '</td>' +
      '<td>' + r.soloBusts + '</td>' +
      '<td class="' + (r.singlesPL >= 0 ? 'pos' : 'neg') + '">' + odds.formatMoney(r.singlesPL) + '</td>' +
      '<td>' + r.placed + '</td></tr>').join('');

    const a = res.awards;
    const awardsHtml = '<section class="awards">' +
      award('🎯', 'Sharpshooter', 'Best win %', a.sharpshooter, (v) => pct(v)) +
      award('🥇', 'Golden Boot', 'Most winners', a.goldenBoot, (v) => v + ' wins') +
      award('💰', 'Bookie Basher', 'Best £1 singles P/L', a.bookieBasher, (v) => odds.formatMoney(v)) +
      award('🚀', 'Big Odds Merchant', 'Highest average odds', a.bigOdds, (v) => odds.formatDecimal(v)) +
      award('🔥', 'On Fire', 'Longest winning streak', a.streak, (v) => v + ' in a row') +
      award('🍾', 'The Bottler', 'Sole loser in a busted acca', a.bottler, (v) => v + ' time' + (v === 1 ? '' : 's')) +
      '</section>';

    return '<div class="page-head"><h2>Leaderboard</h2>' + seasonSelect() + '</div>' + awardsHtml +
      '<section class="card"><div class="table-wrap"><table class="table leaderboard"><thead><tr>' + th + '</tr></thead><tbody>' + body + '</tbody></table></div>' +
      '<p class="muted small">Win % = won ÷ (won + lost); voids excluded. "£1 singles P/L" shows how each player would be doing with a £1 single on every pick – the fairest measure of tipping skill. "Solo busts" = times you were the only leg that lost.</p></section>';
  }

  function award(icon, title, desc, l, fmt) {
    return '<div class="award"><div class="award-icon">' + icon + '</div><div><div class="award-title">' + esc(title) + '</div>' +
      '<div class="award-winner">' + namesList(l) + '</div><div class="muted small">' + esc(desc) + (l ? ' · ' + fmt(l.value) : '') + '</div></div></div>';
  }

  function barChart(rows) {
    const h = 30; const gap = 10; const width = 600; const labelW = 70; const valueW = 50;
    const barMax = width - labelW - valueW;
    const height = rows.length * (h + gap);
    return '<svg class="chart" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Win percentage by player">' +
      rows.map((r, i) => {
        const y = i * (h + gap);
        const w = r.value == null ? 0 : Math.max(2, (r.value / 100) * barMax);
        return '<text x="0" y="' + (y + h / 2 + 5) + '" class="chart-label">' + esc(r.label) + '</text>' +
          '<rect x="' + labelW + '" y="' + y + '" width="' + barMax + '" height="' + h + '" rx="6" class="chart-track"/>' +
          '<rect x="' + labelW + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="6" fill="' + color(r.label) + '"/>' +
          '<text x="' + (width - valueW + 8) + '" y="' + (y + h / 2 + 5) + '" class="chart-value">' + pct(r.value) + '</text>';
      }).join('') + '</svg>';
  }

  function lineChart(series, players) {
    const n = series.labels.length;
    if (n === 0) return '<p class="empty">Charts appear once results are in.</p>';
    const W = 640; const H = 280; const pad = { l: 36, r: 12, t: 12, b: 30 };
    const max = Math.max(1, ...players.map((p) => Math.max(0, ...series.wins[p])));
    const x = (i) => pad.l + (n === 1 ? (W - pad.l - pad.r) / 2 : (i / (n - 1)) * (W - pad.l - pad.r));
    const y = (v) => H - pad.b - (v / max) * (H - pad.t - pad.b);
    let grid = '';
    const step = Math.max(1, Math.ceil(max / 5));
    for (let v = 0; v <= max; v += step) {
      grid += '<line x1="' + pad.l + '" x2="' + (W - pad.r) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="chart-grid"/>' +
        '<text x="' + (pad.l - 8) + '" y="' + (y(v) + 4) + '" class="chart-axis" text-anchor="end">' + v + '</text>';
    }
    const labelEvery = Math.max(1, Math.ceil(n / 10));
    const xLabels = series.labels.map((gw, i) => (i % labelEvery === 0 || i === n - 1)
      ? '<text x="' + x(i) + '" y="' + (H - 8) + '" class="chart-axis" text-anchor="middle">GW' + gw.number + '</text>' : '').join('');
    const lines = players.map((p) => {
      const pts = series.wins[p].map((v, i) => x(i) + ',' + y(v)).join(' ');
      return '<polyline points="' + pts + '" fill="none" stroke="' + color(p) + '" stroke-width="2.5" stroke-linejoin="round"/>' +
        series.wins[p].map((v, i) => '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="3" fill="' + color(p) + '"><title>' + esc(p) + ': ' + v + ' wins</title></circle>').join('');
    }).join('');
    const legend = '<div class="legend">' + players.map((p) => '<span><i style="background:' + color(p) + '"></i>' + esc(p) + '</span>').join('') + '</div>';
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Cumulative winners by gameweek">' + grid + xLabels + lines + '</svg>' + legend;
  }

  function viewStats() {
    const data = store.get();
    const res = stats.compute(data, ui.season);
    const g = res.group;
    const players = data.settings.players;

    const tiles = '<section class="tiles">' +
      tile('Gameweeks', String(g.gameweeks), g.accasPending ? g.accasPending + ' still live' : '') +
      tile('Accas landed', g.accasWon + ' / ' + (g.accasWon + g.accasLost), pct(g.accaWinPct) + ' hit rate') +
      tile('Total staked', odds.formatMoney(g.staked)) +
      tile('Total returned', odds.formatMoney(g.returned)) +
      tile('Group P/L', '<span class="' + (g.net >= 0 ? 'pos' : 'neg') + '">' + odds.formatMoney(g.net) + '</span>') +
      tile('Leg win rate', pct(g.legWinPct), g.legsWon + ' won · ' + g.legsLost + ' lost') +
      tile('Near misses', String(g.nearMisses), 'Lost by one leg') +
      tile('Biggest acca odds', g.biggestOdds ? odds.formatDecimal(g.biggestOdds.combined) : '–', g.biggestOdds ? esc(gwTitle(g.biggestOdds.gw) + ' ' + g.biggestOdds.gw.season) : '') +
      '</section>';

    const bars = stats.sortLeaderboard(res.table).map((r) => ({ label: r.name, value: r.winPct }));
    const charts = '<div class="two-col"><section class="card"><h3>Win % by player</h3>' + barChart(bars) + '</section>' +
      '<section class="card"><h3>Winners over the season</h3>' + lineChart(res.series, players) + '</section></div>';

    const gridRows = res.gameweeks.slice().reverse().map((gw) => {
      const s = res.summaries[gw.id];
      return '<tr><td><a href="#/gameweek/' + esc(gw.id) + '">' + esc(gwTitle(gw)) + '</a><div class="muted small">' + esc(gw.season) + '</div></td>' +
        players.map((p) => {
          const pick = gw.picks[p];
          if (!pick) return '<td class="cell cell-empty">–</td>';
          return '<td class="cell cell-' + pick.result + '" title="' + esc(p + ': ' + pick.selection + ' @ ' + pick.oddsText + ' – ' + RESULT_LABEL[pick.result]) + '">' + esc(pick.oddsText) + '</td>';
        }).join('') + '<td>' + statusPill(s.status) + '</td></tr>';
    }).join('');
    const grid = '<section class="card"><h3>Results grid</h3>' + (gridRows
      ? '<div class="table-wrap"><table class="table grid"><thead><tr><th>GW</th>' + players.map((p) => '<th>' + playerTag(p) + '</th>').join('') + '<th>Acca</th></tr></thead><tbody>' + gridRows + '</tbody></table></div>'
      : '<p class="empty">No gameweeks yet.</p>') + '</section>';

    // Records
    const allLegs = [];
    res.table.forEach((r) => r.history.forEach((h) => allLegs.push(Object.assign({ player: r.name }, h))));
    const wonLegs = allLegs.filter((h) => h.leg.result === 'won').sort((a, b) => b.leg.decimal - a.leg.decimal).slice(0, 5);
    const shortLosers = allLegs.filter((h) => h.leg.result === 'lost').sort((a, b) => a.leg.decimal - b.leg.decimal).slice(0, 5);
    const legList = (list, empty) => list.length ? '<ol class="records">' + list.map((h) =>
      '<li>' + playerTag(h.player) + ' <strong>' + esc(h.leg.selection) + '</strong> @ ' + esc(h.leg.oddsText) +
      ' <span class="muted small">' + esc(gwTitle(h.gw) + ' ' + h.gw.season) + '</span></li>').join('') + '</ol>' : '<p class="empty">' + empty + '</p>';

    const placerRows = players.map((p) => {
      const placed = res.gameweeks.filter((gw) => gw.placer === p);
      const won = placed.filter((gw) => res.summaries[gw.id].status === 'won').length;
      const returned = placed.reduce((acc, gw) => acc + (res.summaries[gw.id].returns || 0), 0);
      return '<tr><td>' + playerTag(p) + '</td><td>' + placed.length + '</td><td>' + won + '</td><td>' + odds.formatMoney(returned) + '</td></tr>';
    }).join('');

    const records = '<div class="three-col">' +
      '<section class="card"><h3>🏆 Biggest priced winners</h3>' + legList(wonLegs, 'No winners yet.') + '</section>' +
      '<section class="card"><h3>🤦 Shortest-priced losers</h3>' + legList(shortLosers, 'No losers yet. Enjoy it while it lasts.') + '</section>' +
      '<section class="card"><h3>🍀 Lucky hands (placer record)</h3><table class="table compact"><thead><tr><th>Placer</th><th>Placed</th><th>Landed</th><th>Returned</th></tr></thead><tbody>' + placerRows + '</tbody></table></section>' +
      '</div>';

    return '<div class="page-head"><h2>Season stats</h2>' + seasonSelect() + '</div>' + tiles + charts + grid + records;
  }

  function viewSettings() {
    const s = store.get().settings;
    return '<div class="page-head"><h2>Settings</h2></div>' +
      '<section class="card"><h3>Rules</h3><form data-form="settings" class="grid-form">' +
      '<label>Current season<input name="currentSeason" value="' + esc(s.currentSeason) + '" required pattern="\\d{4}/\\d{2}" title="e.g. 2026/27"></label>' +
      '<label>Default stake (£)<input name="stake" type="number" min="0" step="0.01" value="' + esc(s.stake) + '" required></label>' +
      '<label>Minimum odds (decimal, this or above)<input name="minDecimal" type="number" min="1" step="0.01" value="' + esc(s.minDecimal) + '" required></label>' +
      '<label>First placer (used only when there are no gameweeks)<select name="firstPlacer">' + s.players.map((p) => '<option' + (p === s.firstPlacer ? ' selected' : '') + '>' + esc(p) + '</option>').join('') + '</select></label>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Save settings</button></div></form>' +
      '<p class="muted small">Players: ' + s.players.map(esc).join(', ') + '. The placer rotates alphabetically after each gameweek.</p></section>' +
      '<section class="card"><h3>Your data</h3>' +
      (store.isShared()
        ? '<p class="muted">Connected to the shared Firebase database: gameweeks and picks sync live to everyone who opens the site. Exporting a backup now and then is still a good idea.</p>'
        : '<p class="muted"><strong>Not shared yet:</strong> data is only saved in this browser, so other people and devices can\'t see it. Paste your Firebase config into <code>js/firebase-config.js</code> to share it (see the README).</p>') +
      '<div class="actions"><button class="btn" data-action="export">⬇ Export backup (JSON)</button>' +
      '<label class="btn">⬆ Import backup<input type="file" accept="application/json,.json" data-change="import" hidden></label>' +
      '<button class="btn danger" data-action="reset">Reset all data</button></div></section>';
  }

  function renderSyncStatus() {
    const el = document.getElementById('sync-status');
    if (!el) return;
    const s = store.syncStatus();
    const label = {
      live: 'Live – synced', connecting: 'Connecting…', offline: 'Offline – will sync',
      error: 'Sync problem', local: 'This device only'
    }[s];
    el.className = 'sync-status sync-' + s;
    el.textContent = label;
    el.title = s === 'local' ? 'Data is only saved in this browser. Set up Firebase to share it.' : '';
  }

  // ---------- routing ----------
  function render() {
    renderSyncStatus();
    const hash = location.hash || '#/dashboard';
    const path = hash.slice(1).split('?')[0];
    const parts = path.split('/').filter(Boolean);
    const route = parts[0] || 'dashboard';
    let html;
    if (!store.isReady()) {
      html = '<section class="card"><p class="empty">Loading the latest Clacca data…</p></section>';
    } else {
      switch (route) {
        case 'gameweeks': html = viewGameweeks(); break;
        case 'gameweek': html = viewGameweek(parts[1]); break;
        case 'leaderboard': html = viewLeaderboard(); break;
        case 'stats': html = viewStats(); break;
        case 'admin': html = viewAdmin(); break;
        case 'settings': html = viewSettings(); break;
        default: html = viewDashboard();
      }
    }
    app.innerHTML = html;
    document.querySelectorAll('.tabs a').forEach((a) => {
      const r = a.dataset.route;
      a.classList.toggle('active', r === route || (r === 'gameweeks' && route === 'gameweek'));
    });
    app.querySelectorAll('[data-input="odds"]').forEach(updateOddsHint);
  }

  function formKey(form) {
    return [form.dataset.form, form.dataset.gw || '', form.dataset.player || ''].join('|');
  }

  // Keeps half-typed forms intact when someone else's change arrives and the page redraws.
  function captureForms() {
    const saved = {};
    app.querySelectorAll('form[data-form]').forEach((form) => {
      const fields = {};
      let dirty = false;
      Array.from(form.elements).forEach((el) => {
        if (!el.name || el.type === 'file') return;
        fields[el.name] = el.value;
        const original = el.tagName === 'SELECT'
          ? Array.from(el.options).find((o) => o.defaultSelected)
          : null;
        if (el.tagName === 'SELECT' ? (original ? original.value : el.options[0] && el.options[0].value) !== el.value : el.value !== el.defaultValue) dirty = true;
      });
      if (dirty) saved[formKey(form)] = fields;
    });
    const active = document.activeElement;
    let focus = null;
    if (active && active.form && active.form.dataset.form && active.name) {
      focus = { key: formKey(active.form), name: active.name, start: active.selectionStart, end: active.selectionEnd };
    }
    return { saved, focus };
  }

  function restoreForms(state) {
    app.querySelectorAll('form[data-form]').forEach((form) => {
      const key = formKey(form);
      const fields = state.saved[key];
      if (fields) {
        Object.keys(fields).forEach((name) => {
          const el = form.elements[name];
          if (el && el.value !== fields[name]) el.value = fields[name];
        });
        const oddsInput = form.querySelector('[data-input="odds"]');
        if (oddsInput) updateOddsHint(oddsInput);
      }
      if (state.focus && state.focus.key === key) {
        const el = form.elements[state.focus.name];
        if (el) {
          el.focus({ preventScroll: true });
          try { if (state.focus.start != null) el.setSelectionRange(state.focus.start, state.focus.end); } catch (e) { /* not a text field */ }
        }
      }
    });
  }

  function rerender() {
    const scroll = window.scrollY;
    const state = captureForms();
    render();
    restoreForms(state);
    window.scrollTo(0, scroll);
  }

  function updateOddsHint(input) {
    const hint = input.parentElement.querySelector('.odds-hint');
    const min = store.get().settings.minDecimal;
    const v = input.value.trim();
    if (!v) { hint.textContent = ''; hint.className = 'odds-hint'; input.setCustomValidity(''); return; }
    const parsed = odds.parseOdds(v);
    if (!parsed) {
      hint.textContent = 'Try 4/6, evens or 1.67';
      hint.className = 'odds-hint bad';
      input.setCustomValidity('Odds not recognised');
    } else if (!odds.meetsMinimum(parsed.decimal, min)) {
      hint.textContent = parsed.text + ' = ' + odds.formatDecimal(parsed.decimal) + ' – too short (must be ' + min.toFixed(2) + ' or above)';
      hint.className = 'odds-hint bad';
      input.setCustomValidity('Odds must be ' + min + ' or above');
    } else {
      hint.textContent = parsed.text + ' = ' + odds.formatDecimal(parsed.decimal) + ' ✓';
      hint.className = 'odds-hint good';
      input.setCustomValidity('');
    }
  }

  function gameweekFields(fd) {
    return {
      season: String(fd.get('season')).trim(),
      number: Number(fd.get('number')),
      type: fd.get('type'),
      date: fd.get('date'),
      placer: fd.get('placer'),
      stake: Number(fd.get('stake'))
    };
  }

  function chatText(gw) {
    const data = store.get();
    const s = stats.accaSummary(gw, data.settings.players);
    const lines = ['⚽ CLACCA ' + gwTitle(gw) + ' – ' + fmtDate(gw.date),
      'Placer: ' + (gw.placer || 'not recorded') + ' | Stake: ' + odds.formatMoney(gw.stake), ''];
    data.settings.players.forEach((p) => {
      const pick = gw.picks[p];
      const icon = !pick ? '⏳' : { won: '✅', lost: '❌', void: '➖', pending: '•' }[pick.result];
      lines.push(icon + ' ' + p + ': ' + (pick ? pick.selection + (pick.match ? ' (' + pick.match + ')' : '') + ' @ ' + pick.oddsText +
        (pick.kickoff ? ' – ' + fmtKickoff(pick.kickoff) : '') : 'no pick yet'));
    });
    lines.push('', 'Acca odds: ' + odds.formatDecimal(s.combined) + ' | Potential return: ' + odds.formatMoney(s.potentialReturn));
    if (s.status === 'won') lines.push('🎉 LANDED! ' + odds.formatMoney(s.returns));
    if (s.status === 'lost') lines.push('💀 Busted by ' + s.losers.join(', '));
    return lines.join('\n');
  }

  // ---------- events ----------
  app.addEventListener('submit', (e) => {
    const form = e.target;
    const type = form.dataset.form;
    if (!type) return;
    e.preventDefault();
    const fd = new FormData(form);

    if (type === 'new-gameweek') {
      const fields = gameweekFields(fd);
      const clash = store.get().gameweeks.find((g) => g.season === fields.season && g.number === fields.number);
      if (clash && !confirm(gwTitle(clash) + ' already exists for ' + fields.season + '. Create another anyway?')) return;
      const { gw } = store.createGameweek(fields);
      toast(gwTitle(gw) + ' is live – ' + gw.placer + ' is placing it');
      location.hash = '#/gameweek/' + gw.id;
    } else if (type === 'edit-gameweek') {
      store.updateGameweek(form.dataset.gw, Object.assign(gameweekFields(fd), { notes: String(fd.get('notes') || '') }));
      toast('Gameweek saved');
    } else if (type === 'pick') {
      const parsed = odds.parseOdds(fd.get('odds'));
      const min = store.get().settings.minDecimal;
      if (!parsed || !odds.meetsMinimum(parsed.decimal, min)) {
        toast('Odds must be ' + min.toFixed(2) + ' or above (decimal)');
        return;
      }
      const player = form.dataset.player;
      const key = form.dataset.gw + ':' + player;
      ui.editing.delete(key);
      ui.justSaved = key;
      const selection = String(fd.get('selection')).trim();
      store.setPick(form.dataset.gw, player, {
        selection,
        match: String(fd.get('match') || '').trim(),
        kickoff: String(fd.get('kickoff') || ''),
        justification: String(fd.get('justification') || '').trim(),
        oddsText: parsed.text,
        decimal: parsed.decimal
      }).then(() => {
        toast('✓ ' + player + "'s pick saved – " + selection + ' @ ' + parsed.text);
      }).catch(() => {
        if (ui.justSaved === key) ui.justSaved = null;
        rerender();
      });
      const row = app.querySelector('[data-pick="' + CSS.escape(key) + '"]');
      if (row) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      clearTimeout(ui.savedTimer);
      ui.savedTimer = setTimeout(() => {
        ui.justSaved = null;
        const r = app.querySelector('[data-pick="' + CSS.escape(key) + '"]');
        if (r) {
          r.classList.remove('just-saved');
          const badge = r.querySelector('.saved-badge');
          if (badge) badge.remove();
        }
      }, 4000);
    } else if (type === 'settings') {
      store.updateSettings({
        currentSeason: String(fd.get('currentSeason')).trim(),
        stake: Number(fd.get('stake')),
        minDecimal: Number(fd.get('minDecimal')),
        firstPlacer: fd.get('firstPlacer')
      });
      ui.season = store.get().settings.currentSeason;
      toast('Settings saved');
    }
  });

  app.addEventListener('input', (e) => {
    if (e.target.dataset.input === 'odds') updateOddsHint(e.target);
  });

  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.change === 'season') {
      ui.season = t.value;
      render();
    } else if (t.dataset.change === 'import' && t.files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          if (!confirm('Importing replaces all data' + (store.isShared() ? ' for everyone' : ' in this browser') + '. Continue?')) return;
          store.importJSON(reader.result).then(() => toast('Backup imported'));
          ui.season = store.get().settings.currentSeason;
        } catch (err) {
          alert('Import failed: ' + err.message);
        }
      };
      reader.readAsText(t.files[0]);
      t.value = '';
    }
  });

  app.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) {
      const row = e.target.closest('tr[data-href]');
      if (row && !e.target.closest('a')) location.hash = row.dataset.href;
      return;
    }
    const { action, gw, player } = btn.dataset;
    switch (action) {
      case 'result':
        store.setResult(gw, player, btn.dataset.result);
        break;
      case 'edit-pick':
        ui.editing.add(gw + ':' + player);
        rerender();
        break;
      case 'cancel-edit':
        ui.editing.delete(gw + ':' + player);
        rerender();
        break;
      case 'remove-pick':
        if (confirm('Remove ' + player + "'s pick?")) store.removePick(gw, player);
        break;
      case 'settle-all': {
        const g = store.findGameweek(gw);
        Object.keys(g.picks).forEach((p) => { if (g.picks[p].result === 'pending') store.setResult(gw, p, 'won'); });
        break;
      }
      case 'copy-gw':
        copyText(chatText(store.findGameweek(gw))).then(() => toast('Copied – paste it in the group chat'));
        break;
      case 'delete-gw':
        if (confirm('Delete this gameweek and all its picks? This cannot be undone.')) {
          store.deleteGameweek(gw);
          location.hash = '#/gameweeks';
          toast('Gameweek deleted');
        }
        break;
      case 'sort': {
        const key = btn.dataset.key;
        const ascByDefault = key === 'rank' || key === 'name' || key === 'lost' || key === 'soloBusts';
        ui.sort = ui.sort.key === key ? { key, dir: -ui.sort.dir } : { key, dir: ascByDefault ? 1 : -1 };
        rerender();
        break;
      }
      case 'export': {
        const blob = new Blob([store.exportJSON()], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'clacca-backup-' + store.todayISO() + '.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        break;
      }
      case 'reset':
        if (confirm('Delete ALL Clacca data' + (store.isShared() ? ' for everyone' : ' in this browser') + '? Export a backup first!') && confirm('Really sure?')) {
          store.reset();
          ui.season = store.get().settings.currentSeason;
          toast('All data cleared');
        }
        break;
    }
  });

  store.onChange(rerender);
  store.onError(() => toast("⚠ Couldn't save to the shared database – check your connection and try again"));
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  render();
})(window.Clacca);
