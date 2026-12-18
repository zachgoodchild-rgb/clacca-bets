window.Clacca = window.Clacca || {};

(function (C) {
  'use strict';

  const STORAGE_KEY = 'clacca.data.v1';
  const PLAYERS = ['Alex', 'James', 'Oli', 'Sam', 'Tom', 'Will', 'Zach'];
  const RESULTS = ['pending', 'won', 'lost', 'void'];

  function seasonFor(date) {
    const d = date ? new Date(date) : new Date();
    const y = d.getFullYear();
    const start = d.getMonth() >= 6 ? y : y - 1; // seasons roll over in July
    return start + '/' + String((start + 1) % 100).padStart(2, '0');
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function todayISO() {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  function defaultData() {
    return {
      version: 1,
      settings: {
        stake: 15,
        minDecimal: 1.4,
        firstPlacer: 'Will',
        players: PLAYERS.slice(),
        currentSeason: seasonFor(),
        seeded: false
      },
      gameweeks: []
    };
  }

  function normalise(raw) {
    const base = defaultData();
    if (!raw || typeof raw !== 'object') return base;
    const settings = Object.assign({}, base.settings, raw.settings || {});
    if (!Array.isArray(settings.players) || settings.players.length === 0) settings.players = PLAYERS.slice();
    settings.players = settings.players.slice().sort((a, b) => a.localeCompare(b));
    const gameweeks = Array.isArray(raw.gameweeks) ? raw.gameweeks.map(normaliseGameweek) : [];
    return { version: 1, settings, gameweeks };
  }

  function normaliseGameweek(gw) {
    const picks = {};
    Object.keys(gw.picks || {}).forEach((name) => {
      const p = gw.picks[name] || {};
      picks[name] = {
        selection: String(p.selection || ''),
        match: String(p.match || ''),
        kickoff: String(p.kickoff || ''),
        justification: String(p.justification || ''),
        oddsText: String(p.oddsText || ''),
        decimal: Number(p.decimal) || null,
        result: RESULTS.includes(p.result) ? p.result : 'pending'
      };
    });
    return {
      id: gw.id || uid(),
      season: gw.season || seasonFor(gw.date),
      number: Number(gw.number) || 1,
      type: gw.type === 'midweek' ? 'midweek' : 'weekend',
      date: gw.date || todayISO(),
      placer: gw.placer || '',
      stake: Number(gw.stake) || 15,
      notes: String(gw.notes || ''),
      createdAt: gw.createdAt || Date.now(),
      picks
    };
  }

  let data = load();
  const listeners = [];

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? normalise(JSON.parse(raw)) : defaultData();
    } catch (e) {
      console.error('Could not load Clacca data', e);
      return defaultData();
    }
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    listeners.forEach((fn) => fn(data));
  }

  function get() {
    return data;
  }

  function onChange(fn) {
    listeners.push(fn);
  }

  function orderedGameweeks() {
    return data.gameweeks.slice().sort((a, b) =>
      (a.date || '').localeCompare(b.date || '') || a.createdAt - b.createdAt);
  }

  // Placers rotate alphabetically, starting from settings.firstPlacer.
  function nextPlacer() {
    const players = data.settings.players;
    const gws = orderedGameweeks();
    if (gws.length === 0) return data.settings.firstPlacer || players[0];
    const last = gws[gws.length - 1].placer;
    const idx = players.indexOf(last);
    return idx === -1 ? (data.settings.firstPlacer || players[0]) : players[(idx + 1) % players.length];
  }

  function nextNumber(season) {
    const nums = data.gameweeks.filter((g) => g.season === season).map((g) => g.number);
    return nums.length ? Math.max.apply(null, nums) + 1 : 1;
  }

  function createGameweek(fields) {
    const gw = normaliseGameweek(Object.assign({
      id: uid(),
      season: data.settings.currentSeason,
      stake: data.settings.stake,
      createdAt: Date.now()
    }, fields));
    data.gameweeks.push(gw);
    save();
    return gw;
  }

  function updateGameweek(id, fields) {
    const gw = findGameweek(id);
    if (!gw) return null;
    Object.assign(gw, fields);
    save();
    return gw;
  }

  function deleteGameweek(id) {
    data.gameweeks = data.gameweeks.filter((g) => g.id !== id);
    save();
  }

  function findGameweek(id) {
    return data.gameweeks.find((g) => g.id === id) || null;
  }

  function setPick(id, player, pick) {
    const gw = findGameweek(id);
    if (!gw) return;
    const existing = gw.picks[player] || { result: 'pending' };
    gw.picks[player] = Object.assign({}, existing, pick);
    save();
  }

  function removePick(id, player) {
    const gw = findGameweek(id);
    if (!gw) return;
    delete gw.picks[player];
    save();
  }

  function setResult(id, player, result) {
    const gw = findGameweek(id);
    if (!gw || !gw.picks[player] || !RESULTS.includes(result)) return;
    gw.picks[player].result = result;
    save();
  }

  function updateSettings(fields) {
    Object.assign(data.settings, fields);
    save();
  }

  function exportJSON() {
    return JSON.stringify(data, null, 2);
  }

  function importJSON(text) {
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.gameweeks)) throw new Error('That file does not look like a Clacca backup.');
    data = normalise(parsed);
    save();
  }

  function reset() {
    data = defaultData();
    data.settings.seeded = true;
    save();
  }

  // Loads the pre-recorded results once, into an empty browser only.
  function applySeed(seed) {
    if (data.settings.seeded) return;
    data.settings.seeded = true;
    if (data.gameweeks.length === 0) {
      data.settings.currentSeason = seed.season;
      data.gameweeks = seed.gameweeks.map((gw, i) =>
        normaliseGameweek(Object.assign({ season: seed.season, stake: 15, createdAt: i + 1 }, gw)));
    }
    save();
  }

  function seasons() {
    const set = new Set(data.gameweeks.map((g) => g.season));
    set.add(data.settings.currentSeason);
    return Array.from(set).sort().reverse();
  }

  C.store = {
    PLAYERS, RESULTS, get, onChange, orderedGameweeks, nextPlacer, nextNumber,
    createGameweek, updateGameweek, deleteGameweek, findGameweek, setPick, removePick,
    setResult, updateSettings, exportJSON, importJSON, reset, applySeed, seasons, seasonFor, todayISO
  };
})(window.Clacca);
