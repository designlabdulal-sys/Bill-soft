/* Design Lab - Local Database (IndexedDB, offline-first) + Sync Queue + Bundle Merge
   Business rules, folder/file naming and sync rules are owned by THIS software.
   Google Drive is only a storage/transport medium — never the business database. */
(function (g) {
  'use strict';
  var DL = g.DL || {}; g.DL = DL;
  var U = DL.u;

  var DB_NAME = 'design-lab-db';
  var DB_VER = 1;
  var STORES = ['users', 'customers', 'products', 'quotations', 'invoices', 'payments', 'jobs', 'transactions',
    'inventory', 'stockMoves', 'suppliers', 'purchases', 'employees', 'logs', 'syncQueue'];
  var dbp = null;

  function openDb() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      var req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        STORES.forEach(function (s) { if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' }); });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
      };
      req.onsuccess = function () { res(req.result); };
      req.onerror = function () { rej(req.error); };
    });
    return dbp;
  }
  function tx(store, mode, fn) {
    return openDb().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(store, mode || 'readonly');
        var st = t.objectStore(store);
        var out, err;
        try { out = fn(st); } catch (e2) { err = e2; }
        t.oncomplete = function () { err ? rej(err) : res(out && out._promise ? out._promise : out); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }
  function reqToPromise(req) {
    return new Promise(function (res, rej) {
      req.onsuccess = function () { res(req.result); };
      req.onerror = function () { rej(req.error); };
    });
  }
  function get(_s, id) { return tx(_s, 'readonly', function (st) { return reqToPromise(st.get(id)); }); }
  function all(_s) { return tx(_s, 'readonly', function (st) { return reqToPromise(st.getAll()).then(function (r) { return r || []; }); }); }
  function put(_s, rec) { return tx(_s, 'readwrite', function (st) { st.put(rec); }); }
  function remove(_s, id) { return tx(_s, 'readwrite', function (st) { st.delete(id); }); }
  function clearStore(_s) { return tx(_s, 'readwrite', function (st) { st.clear(); }); }
  function metaGet(key) {
    return get('meta', key).then(function (r) { return r ? r.value : undefined; });
  }
  function metaSet(key, value) { return put('meta', { key: key, value: value }); }

  /* Device identity (for sync conflict rules) */
  function deviceId() {
    var id = null;
    try { id = localStorage.getItem('dl_device_id'); } catch (e) {}
    if (!id) {
      var ua = (navigator.userAgent || '').toLowerCase();
      var kind = ua.indexOf('android') >= 0 ? 'Android' : (ua.indexOf('win') >= 0 ? 'Windows' : (ua.indexOf('iphone') >= 0 || ua.indexOf('ipad') >= 0 ? 'iOS' : 'Web'));
      id = kind + '-' + Math.random().toString(36).slice(2, 8).toUpperCase();
      try { localStorage.setItem('dl_device_id', id); } catch (e) {}
    }
    DL.deviceId = id;
    return id;
  }

  /* ---------- Sync queue (offline-first outbox) ---------- */
  async function enqueueSync(entity, entityId, op) {
    try {
      var rec = U.stampNew({ entity: entity, entityId: entityId, op: op || 'upsert', status: 'pending', retries: 0, queuedAt: U.nowISO() });
      rec.id = 'sync-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
      await put('syncQueue', rec);
      if (DL.drive) DL.drive.maybeAutoSync();
    } catch (e) { /* queue failure must never break local save */ }
    return rec;
  }
  async function pendingSync() {
    var q = await all('syncQueue');
    return q.filter(function (r) { return r.status === 'pending' || r.status === 'failed'; })
      .sort(function (a, b) { return String(a.queuedAt).localeCompare(String(b.queuedAt)); });
  }
  async function markSyncDone(ids) {
    for (var i = 0; i < (ids || []).length; i++) { try { await remove('syncQueue', ids[i]); } catch (e) {} }
  }
  async function markSyncFailed(ids, errMsg) {
    for (var i = 0; i < (ids || []).length; i++) {
      try {
        var r = await get('syncQueue', ids[i]);
        if (r) { r.status = 'failed'; r.retries = (r.retries || 0) + 1; r.error = String(errMsg || '').slice(0, 300); r.lastTry = U.nowISO(); await put('syncQueue', r); }
      } catch (e) {}
    }
  }

  /* ---------- Document numbering (duplicate prevention) ---------- */
  async function nextNumber(kind, prefix) {
    var counters = (await metaGet('counters')) || {};
    var key = kind + '-' + new Date().getFullYear();
    counters[key] = (counters[key] || 0) + 1;
    await metaSet('counters', counters);
    return { seq: counters[key], number: U.formatNumber(prefix || kind.toUpperCase(), new Date().getFullYear(), counters[key]) };
  }
  async function numberExists(store, field, value) {
    var rows = await all(store);
    return rows.some(function (r) { return r[field] === value; });
  }
  /* Allocate a guaranteed-unique document number (tries next values until unused) */
  async function allocateNumber(kind, prefix, store, field) {
    for (var i = 0; i < 50; i++) {
      var n = await nextNumber(kind, prefix);
      if (!(await numberExists(store, field, n.number))) return n.number;
    }
    throw new Error('Could not allocate unique number');
  }

  /* ---------- Bundle export / import / merge (Drive & file backup) ----------
     Merge rule (software-owned): per record, newer updatedAt wins; tie -> higher version wins;
     if content differs with same ts+version it is counted as conflict and local copy is kept. */
  async function exportBundle() {
    var stores = {};
    for (var i = 0; i < STORES.length; i++) {
      if (STORES[i] === 'syncQueue') continue;
      stores[STORES[i]] = await all(STORES[i]);
    }
    return {
      app: 'DesignLab', schema: 1, generatedAt: U.nowISO(), deviceId: deviceId(),
      counters: (await metaGet('counters')) || {},
      stores: stores
    };
  }
  function sameRecord(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  async function mergeBundle(bundle) {
    if (!bundle || bundle.app !== 'DesignLab' || !bundle.stores) throw new Error('Invalid Design Lab bundle');
    var stats = { added: 0, updated: 0, conflicts: 0, skipped: 0 };
    var stores = Object.keys(bundle.stores);
    for (var i = 0; i < stores.length; i++) {
      var sname = stores[i];
      if (STORES.indexOf(sname) < 0) continue;
      var rows = bundle.stores[sname] || [];
      for (var j = 0; j < rows.length; j++) {
        var remote = rows[j];
        if (!remote || !remote.id) { stats.skipped++; continue; }
        var local = await get(sname, remote.id);
        if (!local) { await put(sname, remote); stats.added++; continue; }
        if (sameRecord(local, remote)) { stats.skipped++; continue; }
        var lt = String(local.updatedAt || ''), rt = String(remote.updatedAt || '');
        if (rt > lt || (rt === lt && (remote.version || 0) > (local.version || 0))) {
          await put(sname, remote); stats.updated++;
        } else if (rt === lt && (remote.version || 0) === (local.version || 0)) {
          stats.conflicts++; // divergent edits: keep local (never silently lose data)
        } else {
          stats.skipped++; // local newer
        }
      }
    }
    // counters: keep maximum per key (prevents duplicate numbers across devices, then uniqueness re-check on allocate)
    var localCounters = (await metaGet('counters')) || {};
    var rc = bundle.counters || {};
    Object.keys(rc).forEach(function (k) { localCounters[k] = Math.max(localCounters[k] || 0, rc[k] || 0); });
    await metaSet('counters', localCounters);
    return stats;
  }
  async function replaceFromBundle(bundle) {
    if (!bundle || bundle.app !== 'DesignLab' || !bundle.stores) throw new Error('Invalid Design Lab bundle');
    for (var i = 0; i < STORES.length; i++) {
      if (STORES[i] === 'syncQueue') continue;
      await clearStore(STORES[i]);
      var rows = bundle.stores[STORES[i]] || [];
      for (var j = 0; j < rows.length; j++) await put(STORES[i], rows[j]);
    }
    if (bundle.counters) await metaSet('counters', bundle.counters);
  }
  async function wipeAll() {
    for (var i = 0; i < STORES.length; i++) await clearStore(STORES[i]);
    await clearStore('meta');
    try { localStorage.removeItem('dl_session'); } catch (e) {}
  }

  DL.db = {
    init: openDb, get: get, all: all, put: put, remove: remove, clearStore: clearStore,
    metaGet: metaGet, metaSet: metaSet, deviceId: deviceId,
    enqueueSync: enqueueSync, pendingSync: pendingSync, markSyncDone: markSyncDone, markSyncFailed: markSyncFailed,
    nextNumber: nextNumber, allocateNumber: allocateNumber, numberExists: numberExists,
    exportBundle: exportBundle, mergeBundle: mergeBundle, replaceFromBundle: replaceFromBundle, wipeAll: wipeAll,
    STORES: STORES
  };
  deviceId();
})(window);
