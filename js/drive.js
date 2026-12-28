/* Design Lab - Google Drive Integration
   OWNERSHIP RULE: The software (Design Lab) decides folder structure, file naming,
   serial/backup/sync rules. Google Drive is ONLY the storage medium.
   Structure created by the software inside the user's Drive:
     Design Lab/
       Backup/    backup-YYYYMMDD-HHmmss.json        (dated automatic backups)
       Sync/      sync-<DEVICEID>.json               (per-device sync bundle)
       Exports/   (reserved for exported documents)
   Local IndexedDB data is NEVER deleted or locked because of Drive state.
   Requires the business owner to create a Google Cloud OAuth Client ID (desktop/web)
   once — see docs/04-Backup-Recovery-Guide-BN.md. No credentials are hardcoded. */
(function (g) {
  'use strict';
  var DL = g.DL || {}; g.DL = DL;
  var U = DL.u;

  var SCOPE = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.metadata.readonly';
  var ROOT_NAME = 'Design Lab';
  var SUBFOLDERS = ['Backup', 'Sync', 'Exports'];
  var token = null; // kept in memory + sessionStorage only (never in source code)
  try { token = sessionStorage.getItem('dl_drive_token'); } catch (e) {}

  function cfg() {
    var s = (DL.state && DL.state.settings) || {};
    return s.drive || {};
  }
  function isConnected() { return !!token; }
  function onStatus() {
    var el = document.getElementById('driveStatusPill');
    if (el) {
      el.className = 'pill' + (isConnected() ? '' : ' off');
      el.innerHTML = '<span class="dot"></span>' + (isConnected() ? DL.L('Drive সংযুক্ত', 'Drive connected') : DL.L('Drive বিচ্ছিন্ন', 'Drive off'));
    }
  }
  function loadGis() {
    return new Promise(function (res, rej) {
      if (g.google && g.google.accounts && g.google.accounts.oauth2) return res();
      var sc = document.createElement('script');
      sc.src = 'https://accounts.google.com/gsi/client';
      sc.onload = res; sc.onerror = function () { rej(new Error('GIS load failed (internet required)')); };
      document.head.appendChild(sc);
    });
  }
  async function connect() {
    var clientId = String(cfg().clientId || '').trim();
    if (!clientId) throw new Error(DL.L('আগে Settings → Google Drive-এ OAuth Client ID দিন। গাইড: docs/04', 'Enter the OAuth Client ID in Settings → Google Drive first. Guide: docs/04'));
    await loadGis();
    return new Promise(function (res, rej) {
      var client = g.google.accounts.oauth2.initTokenClient({
        client_id: clientId, scope: SCOPE,
        callback: async function (resp) {
          if (resp && resp.access_token) {
            token = resp.access_token;
            try { sessionStorage.setItem('dl_drive_token', token); } catch (e) {}
            try { await ensureFolders(); } catch (e) { /* folders retried on first sync */ }
            onStatus(); res(true);
          } else { rej(new Error('OAuth token not received')); }
        },
        error_callback: function (e) { rej(new Error('OAuth error: ' + JSON.stringify(e))); }
      });
      client.requestAccessToken({ prompt: token ? '' : 'consent' });
    });
  }
  function disconnect() {
    if (token && g.google && g.google.accounts && g.google.accounts.oauth2) {
      try { g.google.accounts.oauth2.revoke(token, function () {}); } catch (e) {}
    }
    token = null;
    try { sessionStorage.removeItem('dl_drive_token'); } catch (e) {}
    onStatus();
  }
  async function api(path, opts) {
    if (!token) throw new Error(DL.L('Drive সংযুক্ত নয়। আগে Connect করুন।', 'Drive is not connected. Connect first.'));
    opts = opts || {};
    opts.headers = Object.assign({ Authorization: 'Bearer ' + token }, opts.headers || {});
    var r = await fetch('https://www.googleapis.com/drive/v3/' + path, opts);
    if (!r.ok) {
      var t = await r.text();
      if (r.status === 401) { token = null; try { sessionStorage.removeItem('dl_drive_token'); } catch (e) {} onStatus(); }
      throw new Error('Drive API ' + r.status + ': ' + t.slice(0, 220));
    }
    return r;
  }
  function qEscape(s) { return String(s).replace(/'/g, "\\'"); }
  async function findFolder(name, parentId) {
    var q = "name='" + qEscape(name) + "' and mimeType='application/vnd.google-apps.folder' and trashed=false" +
      (parentId ? " and '" + parentId + "' in parents" : " and 'root' in parents");
    var r = await api('files?q=' + encodeURIComponent(q) + '&fields=files(id,name)&pageSize=5');
    var j = await r.json();
    return (j.files && j.files[0]) || null;
  }
  async function createFolder(name, parentId) {
    var body = { name: name, mimeType: 'application/vnd.google-apps.folder' };
    if (parentId) body.parents = [parentId];
    var r = await api('files', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    var j = await r.json();
    return { id: j.id, name: name };
  }
  async function ensureFolders() {
    var folders = (await DL.db.metaGet('driveFolders')) || {};
    if (!folders.root) {
      var root = (await findFolder(ROOT_NAME, null)) || (await createFolder(ROOT_NAME, null));
      folders.root = root.id;
    }
    for (var i = 0; i < SUBFOLDERS.length; i++) {
      var key = SUBFOLDERS[i].toLowerCase();
      if (!folders[key]) {
        var f = (await findFolder(SUBFOLDERS[i], folders.root)) || (await createFolder(SUBFOLDERS[i], folders.root));
        folders[key] = f.id;
      }
    }
    await DL.db.metaSet('driveFolders', folders);
    return folders;
  }
  async function uploadTextFile(folderId, filename, text, deviceTag) {
    // 1) create-or-find file (by software-owned name), 2) upload media content
    var q = "name='" + qEscape(filename) + "' and '" + folderId + "' in parents and trashed=false";
    var lr = await api('files?q=' + encodeURIComponent(q) + '&fields=files(id,name)&pageSize=5');
    var lj = await lr.json();
    var fileId = lj.files && lj.files[0] ? lj.files[0].id : null;
    if (!fileId) {
      var cr = await api('files', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: filename, parents: [folderId], mimeType: 'application/json',
          appProperties: { app: 'DesignLab', deviceId: String(deviceTag || DL.deviceId || ''), kind: 'sync' }
        })
      });
      fileId = (await cr.json()).id;
    }
    var ur = await fetch('https://www.googleapis.com/upload/drive/v3/files/' + fileId + '?uploadType=media', {
      method: 'PATCH', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: text
    });
    if (!ur.ok) throw new Error('Drive upload failed: ' + ur.status);
    return fileId;
  }
  async function listFolder(folderId, pageSize) {
    var q = "'" + folderId + "' in parents and trashed=false";
    var r = await api('files?q=' + encodeURIComponent(q) + '&fields=files(id,name,size,modifiedTime,createdTime)&orderBy=modifiedTime%20desc&pageSize=' + (pageSize || 50));
    var j = await r.json();
    return j.files || [];
  }
  async function downloadFile(fileId) {
    var r = await api('files/' + fileId + '?alt=media');
    return await r.text();
  }
  async function stampFile(name) {
    var d = new Date();
    function p(n) { return String(n).padStart(2, '0'); }
    return name + '-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) + '.json';
  }

  /* Push: upload this device's full sync bundle, then clear queue. Local data untouched on failure. */
  async function pushSync(manual) {
    if (!isConnected()) { if (manual) throw new Error(DL.L('Drive সংযুক্ত নয়', 'Drive not connected')); return { skipped: true }; }
    var folders = await ensureFolders();
    var pending = await DL.db.pendingSync();
    var bundle = await DL.db.exportBundle();
    var fname = 'sync-' + (DL.deviceId || 'device') + '.json';
    await uploadTextFile(folders.sync, fname, JSON.stringify(bundle), DL.deviceId);
    await DL.db.markSyncDone(pending.map(function (p) { return p.id; }));
    await DL.db.metaSet('lastDriveSync', U.nowISO());
    onStatus();
    return { pushed: pending.length, file: fname };
  }
  /* Pull: merge other devices' bundles (newer updatedAt wins; conflicts counted, never silently lost) */
  async function pullSync(manual) {
    if (!isConnected()) { if (manual) throw new Error(DL.L('Drive সংযুক্ত নয়', 'Drive not connected')); return { skipped: true }; }
    var folders = await ensureFolders();
    var files = await listFolder(folders.sync, 50);
    var own = 'sync-' + (DL.deviceId || 'device') + '.json';
    var total = { added: 0, updated: 0, conflicts: 0, skipped: 0, files: 0 };
    for (var i = 0; i < files.length; i++) {
      if (files[i].name === own) continue;
      try {
        var text = await downloadFile(files[i].id);
        var bundle = JSON.parse(text);
        var st = await DL.db.mergeBundle(bundle);
        total.added += st.added; total.updated += st.updated; total.conflicts += st.conflicts; total.skipped += st.skipped; total.files++;
      } catch (e) { /* one bad file must not block others */ }
    }
    await DL.db.metaSet('lastDrivePull', U.nowISO());
    return total;
  }
  async function dailyBackup() {
    if (!isConnected()) throw new Error(DL.L('Drive সংযুক্ত নয়', 'Drive not connected'));
    var folders = await ensureFolders();
    var bundle = await DL.db.exportBundle();
    var fname = await stampFile('backup');
    await uploadTextFile(folders.backup, fname, JSON.stringify(bundle), DL.deviceId);
    await DL.db.metaSet('lastDriveBackup', U.nowISO());
    return fname;
  }
  async function listBackups() {
    var folders = await ensureFolders();
    return await listFolder(folders.backup, 100);
  }
  var autoTimer = null;
  function maybeAutoSync() {
    // Debounced auto-push when online + connected (offline changes stay queued safely)
    if (!isConnected() || !navigator.onLine) return;
    if (autoTimer) clearTimeout(autoTimer);
    autoTimer = setTimeout(function () {
      pushSync(false).catch(function () {});
    }, 2500);
  }

  DL.drive = {
    connect: connect, disconnect: disconnect, isConnected: isConnected, onStatus: onStatus,
    ensureFolders: ensureFolders, pushSync: pushSync, pullSync: pullSync,
    dailyBackup: dailyBackup, listBackups: listBackups, maybeAutoSync: maybeAutoSync,
    downloadFile: downloadFile,
    ROOT_NAME: ROOT_NAME, SUBFOLDERS: SUBFOLDERS, cfg: cfg
  };
  g.addEventListener('online', function () { onStatus(); maybeAutoSync(); });
  g.addEventListener('offline', function () { onStatus(); });
})(window);
