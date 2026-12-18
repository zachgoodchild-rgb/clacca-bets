window.Clacca = window.Clacca || {};

(function (C) {
  'use strict';

  const STORAGE_KEY = 'clacca.data.v1';
  const GW_COLLECTION = 'clacca_gameweeks';
  const META_COLLECTION = 'clacca_meta';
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

  function defaultSettings() {
    return {
      stake: 15,
      minDecimal: 1.4,
      firstPlacer: 'Will',
      players: PLAYERS.slice(),
      currentSeason: seasonFor(),
      seeded: false
    };
  }

  function defaultData() {
    return { version: 1, settings: defaultSettings(), gameweeks: [] };
  }

  function normaliseSettings(raw) {
    const settings = Object.assign(defaultSettings(), raw || {});
    if (!Array.isArray(settings.players) || settings.players.length === 0) settings.players = PLAYERS.slice();
    settings.players = settings.players.slice().sort((a, b) => a.localeCompare(b));
    settings.stake = Number(settings.stake) || 0;
    settings.minDecimal = Number(settings.minDecimal) || 1.4;
    return settings;
  }

  function normalise(raw) {
    if (!raw || typeof raw !== 'object') return defaultData();
    return {
      version: 1,
      settings: normaliseSettings(raw.settings),
      gameweeks: Array.isArray(raw.gameweeks) ? raw.gameweeks.map(normaliseGameweek) : []
    };
  }

  function normalisePick(p) {
    p = p || {};
    return {
      selection: String(p.selection || ''),
      match: String(p.match || ''),
      kickoff: String(p.kickoff || ''),
      justification: String(p.justification || ''),
      oddsText: String(p.oddsText || ''),
      decimal: Number(p.decimal) || null,
      result: RESULTS.includes(p.result) ? p.result : 'pending'
    };
  }

  function normaliseGameweek(gw) {
    const picks = {};
    Object.keys(gw.picks || {}).forEach((name) => { picks[name] = normalisePick(gw.picks[name]); });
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

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? normalise(JSON.parse(raw)) : defaultData();
    } catch (e) {
      console.error('Could not load Clacca data', e);
      return defaultData();
    }
  }

  // ---------- backend selection ----------
  const config = window.CLACCA_FIREBASE_CONFIG;
  const remote = !!(config && config.projectId && window.firebase && window.firebase.firestore);
  let db = null;
  let FieldPath = null;
  let FieldValue = null;

  let data = remote ? defaultData() : loadLocal();
  let ready = !remote;
  let status = remote ? 'connecting' : 'local';
  let seed = null;
  const listeners = [];
  const errorListeners = [];

  function notify() {
    listeners.forEach((fn) => fn(data));
  }

  function reportError(err) {
    console.error('Clacca sync error', err);
    status = 'error';
    errorListeners.forEach((fn) => fn(err));
    notify();
  }

  function gwDoc(id) { return db.collection(GW_COLLECTION).doc(id); }
  function metaDoc() { return db.collection(META_COLLECTION).doc('settings'); }
  function withoutId(gw) {
    const copy = Object.assign({}, gw);
    delete copy.id;
    return copy;
  }

  // Applies a change locally straight away, then writes it to the shared database (or this browser).
  function persist(remoteWrite) {
    if (!remote) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      notify();
      return Promise.resolve();
    }
    notify();
    return remoteWrite().catch((err) => {
      reportError(err);
      throw err;
    });
  }

  if (remote) {
    if (!window.firebase.apps.length) window.firebase.initializeApp(config);
    db = window.firebase.firestore();
    FieldPath = window.firebase.firestore.FieldPath;
    FieldValue = window.firebase.firestore.FieldValue;

    let gwReady = false;
    let metaReady = false;
    let metaExists = false;

    const afterSnapshot = () => {
      if (!ready && gwReady && metaReady) {
        ready = true;
        seedRemoteIfEmpty(metaExists);
      }
      if (ready) notify();
    };

    db.collection(GW_COLLECTION).onSnapshot({ includeMetadataChanges: true }, (snap) => {
      data.gameweeks = snap.docs.map((d) => normaliseGameweek(Object.assign({}, d.data(), { id: d.id })));
      status = snap.metadata.fromCache ? 'offline' : 'live';
      gwReady = true;
      afterSnapshot();
    }, reportError);

    metaDoc().onSnapshot((doc) => {
      metaExists = doc.exists;
      if (doc.exists) data.settings = normaliseSettings(doc.data());
      metaReady = true;
      afterSnapshot();
    }, reportError);
  }

  // First connection to an empty database: upload this browser's existing data, or the GW1-20 results.
  let awaitingSeed = false;
  function seedRemoteIfEmpty(metaExists) {
    if (metaExists && data.settings.seeded) return;
    if (data.gameweeks.length > 0) {
      metaDoc().set(Object.assign({}, data.settings, { seeded: true }), { merge: true }).catch(reportError);
      return;
    }
    const local = loadLocal();
    const source = local.gameweeks.length ? local : seedData();
    if (!source) {
      awaitingSeed = true; // seed.js hasn't loaded yet; registerSeed will retry
      return;
    }
    const batch = db.batch();
    source.gameweeks.forEach((gw) => batch.set(gwDoc(gw.id), withoutId(gw)));
    batch.set(metaDoc(), Object.assign({}, source.settings, { seeded: true }));
    data.gameweeks = source.gameweeks;
    data.settings = Object.assign({}, source.settings, { seeded: true });
    batch.commit().catch(reportError);
    notify();
  }

  function seedData() {
    if (!seed) return null;
    const settings = Object.assign(defaultSettings(), { currentSeason: seed.season, seeded: true });
    const gameweeks = seed.gameweeks.map((gw, i) =>
      normaliseGameweek(Object.assign({ season: seed.season, stake: settings.stake, createdAt: i + 1 }, gw)));
    return { settings, gameweeks };
  }

  function registerSeed(s) {
    seed = s;
    if (remote) {
      if (awaitingSeed) {
        awaitingSeed = false;
        seedRemoteIfEmpty(false);
      }
      return;
    }
    if (data.settings.seeded) return;
    data.settings.seeded = true;
    if (data.gameweeks.length === 0) {
      const sd = seedData();
      data.settings.currentSeason = sd.settings.currentSeason;
      data.gameweeks = sd.gameweeks;
    }
    persist();
  }

  // ---------- reads ----------
  function get() { return data; }
  function isReady() { return ready; }
  function syncStatus() { return status; }
  function isShared() { return remote; }
  function onChange(fn) { listeners.push(fn); }
  function onError(fn) { errorListeners.push(fn); }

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

  function findGameweek(id) {
    return data.gameweeks.find((g) => g.id === id) || null;
  }

  function seasons() {
    const set = new Set(data.gameweeks.map((g) => g.season));
    set.add(data.settings.currentSeason);
    return Array.from(set).sort().reverse();
  }

  // ---------- writes ----------
  function createGameweek(fields) {
    const gw = normaliseGameweek(Object.assign({
      id: uid(),
      season: data.settings.currentSeason,
      stake: data.settings.stake,
      createdAt: Date.now()
    }, fields));
    data.gameweeks.push(gw);
    const saved = persist(() => gwDoc(gw.id).set(withoutId(gw)));
    return { gw, saved };
  }

  function updateGameweek(id, fields) {
    const gw = findGameweek(id);
    if (!gw) return Promise.resolve();
    Object.assign(gw, fields);
    return persist(() => gwDoc(id).update(fields));
  }

  function deleteGameweek(id) {
    data.gameweeks = data.gameweeks.filter((g) => g.id !== id);
    return persist(() => gwDoc(id).delete());
  }

  function setPick(id, player, pick) {
    const gw = findGameweek(id);
    if (!gw) return Promise.reject(new Error('Gameweek not found'));
    const merged = normalisePick(Object.assign({}, gw.picks[player] || { result: 'pending' }, pick));
    gw.picks[player] = merged;
    return persist(() => gwDoc(id).update(new FieldPath('picks', player), merged));
  }

  function removePick(id, player) {
    const gw = findGameweek(id);
    if (!gw) return Promise.resolve();
    delete gw.picks[player];
    return persist(() => gwDoc(id).update(new FieldPath('picks', player), FieldValue.delete()));
  }

  function setResult(id, player, result) {
    const gw = findGameweek(id);
    if (!gw || !gw.picks[player] || !RESULTS.includes(result)) return Promise.resolve();
    gw.picks[player].result = result;
    return persist(() => gwDoc(id).update(new FieldPath('picks', player, 'result'), result));
  }

  function updateSettings(fields) {
    Object.assign(data.settings, fields);
    return persist(() => metaDoc().set(fields, { merge: true }));
  }

  function replaceAll(next) {
    const previousIds = data.gameweeks.map((g) => g.id);
    data = next;
    return persist(() => {
      const batch = db.batch();
      previousIds.forEach((id) => batch.delete(gwDoc(id)));
      next.gameweeks.forEach((gw) => batch.set(gwDoc(gw.id), withoutId(gw)));
      batch.set(metaDoc(), next.settings);
      return batch.commit();
    });
  }

  function exportJSON() {
    return JSON.stringify(data, null, 2);
  }

  function importJSON(text) {
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.gameweeks)) throw new Error('That file does not look like a Clacca backup.');
    const next = normalise(parsed);
    next.settings.seeded = true;
    return replaceAll(next);
  }

  function reset() {
    const next = defaultData();
    next.settings.seeded = true;
    return replaceAll(next);
  }

  C.store = {
    PLAYERS, RESULTS, get, isReady, syncStatus, isShared, onChange, onError, orderedGameweeks, nextPlacer,
    nextNumber, createGameweek, updateGameweek, deleteGameweek, findGameweek, setPick, removePick,
    setResult, updateSettings, exportJSON, importJSON, reset, registerSeed, seasons, seasonFor, todayISO
  };
})(window.Clacca);
