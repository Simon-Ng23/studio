(function (global) {
  'use strict';

  var STUDIO_IDS = ['jianghu', 'werewolf', 'hearthstone', 'fragrance', 'astrology'];
  var ALL_NAMESPACES = ['hub'].concat(STUDIO_IDS);
  var BACKUP_SCHEMA_VERSION = 1;
  var BACKUP_APP_ID = 'personal-studio-hub';
  var DB_NAME = 'personal_studio_hub_db';
  var DB_VERSION = 1;
  var KEY_PREFIX = 'studio:';

  var dbPromise = null;

  function nowIso() {
    return new Date().toISOString();
  }

  function assertNamespace(studioId) {
    if (ALL_NAMESPACES.indexOf(studioId) === -1) {
      throw new Error('Unknown studio namespace: ' + String(studioId));
    }
  }

  function makeStorageKey(studioId, key) {
    assertNamespace(studioId);
    return KEY_PREFIX + studioId + ':' + String(key);
  }

  function makeRecordId(studioId, collection, key) {
    assertNamespace(studioId);
    return studioId + '::' + String(collection) + '::' + String(key);
  }

  function makeMediaId(studioId, mediaKey) {
    assertNamespace(studioId);
    return studioId + '::' + String(mediaKey);
  }

  function getLocalStorage() {
    try {
      return global.localStorage || null;
    } catch (_err) {
      return null;
    }
  }

  function safeJsonParse(raw, fallback) {
    try {
      return JSON.parse(raw);
    } catch (_err) {
      return fallback;
    }
  }

  function utf8ByteLength(str) {
    if (typeof str !== 'string') {
      str = JSON.stringify(str) || '';
    }
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str).length;
    }
    return unescape(encodeURIComponent(str)).length;
  }

  function parseTimestamp(ts) {
    if (!ts) return 0;
    var ms = Date.parse(ts);
    return Number.isFinite(ms) ? ms : 0;
  }

  function isNewerOrEqual(incomingTs, existingTs) {
    return parseTimestamp(incomingTs) >= parseTimestamp(existingTs);
  }

  // ---- Namespaced localStorage API ----

  function getRawEntry(studioId, key) {
    var ls = getLocalStorage();
    if (!ls) return null;
    var raw = ls.getItem(makeStorageKey(studioId, key));
    if (raw === null || raw === undefined) return null;
    var parsed = safeJsonParse(raw, null);
    if (parsed && typeof parsed === 'object' && Object.prototype.hasOwnProperty.call(parsed, 'value')) {
      return parsed;
    }
    return { value: parsed !== null ? parsed : raw, updatedAt: '' };
  }

  function getItem(studioId, key, defaultValue) {
    if (defaultValue === undefined) defaultValue = null;
    var entry = getRawEntry(studioId, key);
    return entry ? entry.value : defaultValue;
  }

  function setItem(studioId, key, value, updatedAt) {
    var ls = getLocalStorage();
    if (!ls) throw new Error('localStorage is unavailable');
    var entry = {
      value: value,
      updatedAt: updatedAt || nowIso()
    };
    ls.setItem(makeStorageKey(studioId, key), JSON.stringify(entry));
    return entry;
  }

  function removeItem(studioId, key) {
    var ls = getLocalStorage();
    if (!ls) return;
    ls.removeItem(makeStorageKey(studioId, key));
  }

  function listKeys(studioId) {
    assertNamespace(studioId);
    var ls = getLocalStorage();
    if (!ls) return [];
    var prefix = KEY_PREFIX + studioId + ':';
    var keys = [];
    for (var i = 0; i < ls.length; i++) {
      var fullKey = ls.key(i);
      if (fullKey && fullKey.indexOf(prefix) === 0) {
        keys.push(fullKey.slice(prefix.length));
      }
    }
    keys.sort();
    return keys;
  }

  function getStudioKV(studioId) {
    var keys = listKeys(studioId);
    var map = {};
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var entry = getRawEntry(studioId, k);
      if (entry !== null) {
        map[k] = entry;
      }
    }
    return map;
  }

  function clearStudioKV(studioId) {
    var keys = listKeys(studioId);
    for (var i = 0; i < keys.length; i++) {
      removeItem(studioId, keys[i]);
    }
  }

  // ---- IndexedDB API ----

  function hasIndexedDB() {
    try {
      return typeof global.indexedDB !== 'undefined' && global.indexedDB !== null;
    } catch (_err) {
      return false;
    }
  }

  function openDB() {
    if (!hasIndexedDB()) {
      return Promise.resolve(null);
    }
    if (dbPromise) return dbPromise;

    dbPromise = new Promise(function (resolve, reject) {
      var req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (event) {
        var db = event.target.result;
        if (!db.objectStoreNames.contains('records')) {
          var recStore = db.createObjectStore('records', { keyPath: 'id' });
          recStore.createIndex('by_studio', 'studioId', { unique: false });
        }
        if (!db.objectStoreNames.contains('media')) {
          var mediaStore = db.createObjectStore('media', { keyPath: 'id' });
          mediaStore.createIndex('by_studio', 'studioId', { unique: false });
        }
      };
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        dbPromise = null;
        reject(req.error || new Error('Failed to open IndexedDB'));
      };
    });
    return dbPromise;
  }

  function withStore(storeName, mode, fn) {
    return openDB().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(storeName, mode);
        var store = tx.objectStore(storeName);
        var result;
        try {
          result = fn(store, tx);
        } catch (err) {
          reject(err);
          return;
        }
        tx.oncomplete = function () {
          resolve(result && result._value !== undefined ? result._value : result);
        };
        tx.onerror = function () {
          reject(tx.error || new Error('IndexedDB transaction failed'));
        };
      });
    });
  }

  function reqToBox(req) {
    var box = { _value: undefined };
    req.onsuccess = function () {
      box._value = req.result;
    };
    return box;
  }

  function putRecord(studioId, collection, key, data, updatedAt) {
    var id = makeRecordId(studioId, collection, key);
    var row = {
      id: id,
      studioId: studioId,
      collection: String(collection),
      key: String(key),
      data: data,
      updatedAt: updatedAt || nowIso()
    };
    return withStore('records', 'readwrite', function (store) {
      store.put(row);
      return row;
    }).then(function (res) {
      return res || row;
    });
  }

  function getRecord(studioId, collection, key) {
    var id = makeRecordId(studioId, collection, key);
    return withStore('records', 'readonly', function (store) {
      return reqToBox(store.get(id));
    }).then(function (row) {
      return row || null;
    });
  }

  function deleteRecord(studioId, collection, key) {
    var id = makeRecordId(studioId, collection, key);
    return withStore('records', 'readwrite', function (store) {
      store.delete(id);
      return true;
    }).then(function () {
      return true;
    });
  }

  function listRecords(studioId, collection) {
    assertNamespace(studioId);
    return withStore('records', 'readonly', function (store) {
      var idx = store.index('by_studio');
      return reqToBox(idx.getAll(studioId));
    }).then(function (rows) {
      var list = Array.isArray(rows) ? rows : [];
      if (collection !== undefined && collection !== null) {
        var col = String(collection);
        list = list.filter(function (r) { return r.collection === col; });
      }
      return list;
    });
  }

  function putMedia(studioId, mediaKey, mediaPayload, updatedAt) {
    var id = makeMediaId(studioId, mediaKey);
    var ts = updatedAt || (mediaPayload && mediaPayload.updatedAt) || nowIso();
    var row = {
      id: id,
      studioId: studioId,
      mediaKey: String(mediaKey),
      payload: mediaPayload,
      updatedAt: ts
    };
    return withStore('media', 'readwrite', function (store) {
      store.put(row);
      return row;
    }).then(function (res) {
      return res || row;
    });
  }

  function getMedia(studioId, mediaKey) {
    var id = makeMediaId(studioId, mediaKey);
    return withStore('media', 'readonly', function (store) {
      return reqToBox(store.get(id));
    }).then(function (row) {
      return row || null;
    });
  }

  function deleteMedia(studioId, mediaKey) {
    var id = makeMediaId(studioId, mediaKey);
    return withStore('media', 'readwrite', function (store) {
      store.delete(id);
      return true;
    }).then(function () {
      return true;
    });
  }

  function listMedia(studioId) {
    assertNamespace(studioId);
    return withStore('media', 'readonly', function (store) {
      var idx = store.index('by_studio');
      return reqToBox(idx.getAll(studioId));
    }).then(function (rows) {
      return Array.isArray(rows) ? rows : [];
    });
  }

  function clearStudioIDB(studioId) {
    assertNamespace(studioId);
    return Promise.all([
      listRecords(studioId),
      listMedia(studioId)
    ]).then(function (pair) {
      var records = pair[0];
      var media = pair[1];
      return Promise.all([
        withStore('records', 'readwrite', function (store) {
          for (var i = 0; i < records.length; i++) store.delete(records[i].id);
          return true;
        }),
        withStore('media', 'readwrite', function (store) {
          for (var j = 0; j < media.length; j++) store.delete(media[j].id);
          return true;
        })
      ]);
    }).then(function () {
      return true;
    });
  }

  // ---- Frontend Image Auto-Compression ----

  var cachedMimeType = null;

  function detectPreferredImageMime() {
    if (cachedMimeType) return cachedMimeType;
    if (typeof document === 'undefined') return 'image/jpeg';
    try {
      var testCanvas = document.createElement('canvas');
      testCanvas.width = 2;
      testCanvas.height = 2;
      var out = testCanvas.toDataURL('image/webp', 0.8);
      cachedMimeType = out.indexOf('data:image/webp') === 0 ? 'image/webp' : 'image/jpeg';
    } catch (_err) {
      cachedMimeType = 'image/jpeg';
    }
    return cachedMimeType;
  }

  function loadImageSource(fileOrBlob) {
    if (typeof createImageBitmap === 'function') {
      return createImageBitmap(fileOrBlob).then(function (bitmap) {
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: function () {
            if (typeof bitmap.close === 'function') bitmap.close();
          }
        };
      }).catch(function () {
        return loadViaHtmlImage(fileOrBlob);
      });
    }
    return loadViaHtmlImage(fileOrBlob);
  }

  function loadViaHtmlImage(fileOrBlob) {
    return new Promise(function (resolve, reject) {
      if (typeof Image === 'undefined' || typeof URL === 'undefined') {
        reject(new Error('Image decoding is unavailable in this environment'));
        return;
      }
      var url = URL.createObjectURL(fileOrBlob);
      var img = new Image();
      img.onload = function () {
        resolve({
          source: img,
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
          cleanup: function () { URL.revokeObjectURL(url); }
        });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to decode image'));
      };
      img.src = url;
    });
  }

  function renderScaledDataUrl(source, srcW, srcH, maxEdge, mimeType, quality) {
    var scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
    var targetW = Math.max(1, Math.round(srcW * scale));
    var targetH = Math.max(1, Math.round(srcH * scale));
    var canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    var ctx = canvas.getContext('2d');
    if (mimeType === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
    }
    ctx.drawImage(source, 0, 0, targetW, targetH);
    return {
      dataUrl: canvas.toDataURL(mimeType, quality),
      width: targetW,
      height: targetH
    };
  }

  function estimateDataUrlBytes(dataUrl) {
    var comma = dataUrl.indexOf(',');
    if (comma === -1) return utf8ByteLength(dataUrl);
    var b64 = dataUrl.slice(comma + 1);
    var padding = b64.endsWith('==') ? 2 : (b64.endsWith('=') ? 1 : 0);
    return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
  }

  function encodeWithinBudget(source, srcW, srcH, startMaxEdge, mimeType, startQuality, maxBytes) {
    var qualities = [startQuality, 0.68, 0.58, 0.48, 0.38, 0.30];
    var best = null;
    for (var qi = 0; qi < qualities.length; qi++) {
      var q = qualities[qi];
      if (q > startQuality + 0.01) continue;
      var attempt = renderScaledDataUrl(source, srcW, srcH, startMaxEdge, mimeType, q);
      attempt.byteSize = estimateDataUrlBytes(attempt.dataUrl);
      if (!best || attempt.byteSize < best.byteSize) best = attempt;
      if (!maxBytes || attempt.byteSize <= maxBytes) return attempt;
    }
    var edgeScales = [0.8, 0.65, 0.5, 0.38];
    var downQualities = [0.65, 0.50, 0.36];
    for (var si = 0; si < edgeScales.length; si++) {
      var edge = Math.max(240, Math.round(startMaxEdge * edgeScales[si]));
      for (var dqi = 0; dqi < downQualities.length; dqi++) {
        var scaled = renderScaledDataUrl(source, srcW, srcH, edge, mimeType, downQualities[dqi]);
        scaled.byteSize = estimateDataUrlBytes(scaled.dataUrl);
        if (scaled.byteSize < best.byteSize) best = scaled;
        if (scaled.byteSize <= maxBytes) return scaled;
      }
    }
    return best;
  }

  function compressImage(fileOrBlob, options) {
    var opts = Object.assign({
      maxEdge: 800,
      quality: 0.78,
      maxBytes: 100 * 1024,
      thumbMaxEdge: 280,
      thumbQuality: 0.68,
      thumbMaxBytes: 35 * 1024
    }, options || {});

    var mimeType = detectPreferredImageMime();
    var originalSize = fileOrBlob && typeof fileOrBlob.size === 'number' ? fileOrBlob.size : 0;

    return loadImageSource(fileOrBlob).then(function (decoded) {
      try {
        var preview = encodeWithinBudget(
          decoded.source,
          decoded.width,
          decoded.height,
          opts.maxEdge,
          mimeType,
          opts.quality,
          opts.maxBytes
        );
        var thumb = encodeWithinBudget(
          decoded.source,
          decoded.width,
          decoded.height,
          opts.thumbMaxEdge,
          mimeType,
          opts.thumbQuality,
          opts.thumbMaxBytes
        );
        return {
          previewDataUrl: preview.dataUrl,
          thumbDataUrl: thumb.dataUrl,
          mimeType: mimeType,
          width: preview.width,
          height: preview.height,
          byteSize: preview.byteSize,
          thumbByteSize: thumb.byteSize,
          originalSize: originalSize,
          updatedAt: nowIso()
        };
      } finally {
        decoded.cleanup();
      }
    });
  }

  // ---- Backup & Restore API ----

  function normalizeStudioList(studios) {
    if (!Array.isArray(studios) || studios.length === 0) {
      return ALL_NAMESPACES.slice();
    }
    return studios.filter(function (id) {
      return ALL_NAMESPACES.indexOf(id) !== -1;
    });
  }

  function exportBackup(options) {
    var targetStudios = normalizeStudioList(options && options.studios);
    var payload = {
      app: BACKUP_APP_ID,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: nowIso(),
      studios: {}
    };

    return Promise.all(targetStudios.map(function (studioId) {
      var kv = getStudioKV(studioId);
      return Promise.all([
        listRecords(studioId),
        listMedia(studioId)
      ]).then(function (pair) {
        payload.studios[studioId] = {
          kv: kv,
          records: pair[0],
          media: pair[1]
        };
      });
    })).then(function () {
      return payload;
    });
  }

  function formatBackupTimestamp(date) {
    function pad(n) { return n < 10 ? '0' + n : String(n); }
    return (
      date.getFullYear() +
      pad(date.getMonth() + 1) +
      pad(date.getDate()) + '-' +
      pad(date.getHours()) +
      pad(date.getMinutes()) +
      pad(date.getSeconds())
    );
  }

  function downloadBackup(options) {
    return exportBackup(options).then(function (backup) {
      if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
        return backup;
      }
      var json = JSON.stringify(backup, null, 2);
      var blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'personal-studio-hub-backup-' + formatBackupTimestamp(new Date()) + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return backup;
    });
  }

  function inspectBackup(rawJsonOrObj) {
    var obj = rawJsonOrObj;
    if (typeof rawJsonOrObj === 'string') {
      obj = safeJsonParse(rawJsonOrObj, null);
    }
    if (!obj || typeof obj !== 'object') {
      return Promise.resolve({ valid: false, error: '无法解析为有效的 JSON 对象' });
    }
    if (obj.app !== BACKUP_APP_ID) {
      return Promise.resolve({ valid: false, error: '备份来源不匹配（非 personal-studio-hub 备份文件）' });
    }
    if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion > BACKUP_SCHEMA_VERSION) {
      return Promise.resolve({ valid: false, error: '不支持的备份版本号：' + String(obj.schemaVersion) });
    }
    if (!obj.studios || typeof obj.studios !== 'object') {
      return Promise.resolve({ valid: false, error: '备份缺少 studios 数据节点' });
    }

    var studioIds = Object.keys(obj.studios).filter(function (id) {
      return ALL_NAMESPACES.indexOf(id) !== -1;
    });

    var summary = {
      valid: true,
      exportedAt: obj.exportedAt || '',
      schemaVersion: obj.schemaVersion,
      studios: {},
      totalItems: 0,
      totalBytes: 0,
      raw: obj
    };

    return Promise.all(studioIds.map(function (studioId) {
      var section = obj.studios[studioId] || {};
      var kv = section.kv && typeof section.kv === 'object' ? section.kv : {};
      var records = Array.isArray(section.records) ? section.records : [];
      var media = Array.isArray(section.media) ? section.media : [];
      var kvKeys = Object.keys(kv);

      var existingKv = getStudioKV(studioId);
      return Promise.all([
        listRecords(studioId),
        listMedia(studioId)
      ]).then(function (pair) {
        var existingRecordIds = {};
        for (var r = 0; r < pair[0].length; r++) existingRecordIds[pair[0][r].id] = true;
        var existingMediaIds = {};
        for (var m = 0; m < pair[1].length; m++) existingMediaIds[pair[1][m].id] = true;

        var conflicts = 0;
        for (var k = 0; k < kvKeys.length; k++) {
          if (Object.prototype.hasOwnProperty.call(existingKv, kvKeys[k])) conflicts++;
        }
        for (var ri = 0; ri < records.length; ri++) {
          var rid = records[ri].id || makeRecordId(studioId, records[ri].collection, records[ri].key);
          if (existingRecordIds[rid]) conflicts++;
        }
        for (var mi = 0; mi < media.length; mi++) {
          var mid = media[mi].id || makeMediaId(studioId, media[mi].mediaKey);
          if (existingMediaIds[mid]) conflicts++;
        }

        var bytes = utf8ByteLength(JSON.stringify(section));
        summary.studios[studioId] = {
          kvCount: kvKeys.length,
          recordCount: records.length,
          mediaCount: media.length,
          estimatedBytes: bytes,
          conflicts: conflicts
        };
        summary.totalItems += kvKeys.length + records.length + media.length;
        summary.totalBytes += bytes;
      });
    })).then(function () {
      return summary;
    });
  }

  function importBackup(backupObj, options) {
    var obj = backupObj && backupObj.raw ? backupObj.raw : backupObj;
    if (typeof obj === 'string') obj = safeJsonParse(obj, null);
    if (!obj || obj.app !== BACKUP_APP_ID || !obj.studios) {
      return Promise.reject(new Error('Invalid backup object'));
    }

    var opts = options || {};
    var mode = opts.mode === 'overwrite' ? 'overwrite' : 'merge';
    var available = Object.keys(obj.studios).filter(function (id) {
      return ALL_NAMESPACES.indexOf(id) !== -1;
    });
    var selected = Array.isArray(opts.studios) && opts.studios.length > 0
      ? available.filter(function (id) { return opts.studios.indexOf(id) !== -1; })
      : available;

    var report = {
      restoredStudios: [],
      kvWritten: 0,
      recordsWritten: 0,
      mediaWritten: 0
    };

    return Promise.all(selected.map(function (studioId) {
      var section = obj.studios[studioId] || {};
      var kv = section.kv && typeof section.kv === 'object' ? section.kv : {};
      var records = Array.isArray(section.records) ? section.records : [];
      var media = Array.isArray(section.media) ? section.media : [];

      var prep = mode === 'overwrite'
        ? Promise.resolve(clearStudioKV(studioId)).then(function () { return clearStudioIDB(studioId); })
        : Promise.resolve();

      return prep.then(function () {
        // Restore KV
        var kvKeys = Object.keys(kv);
        for (var i = 0; i < kvKeys.length; i++) {
          var k = kvKeys[i];
          var incoming = kv[k];
          var val = incoming && typeof incoming === 'object' && Object.prototype.hasOwnProperty.call(incoming, 'value')
            ? incoming.value
            : incoming;
          var incomingTs = incoming && incoming.updatedAt ? incoming.updatedAt : obj.exportedAt || nowIso();

          if (mode === 'merge') {
            var existing = getRawEntry(studioId, k);
            if (existing && !isNewerOrEqual(incomingTs, existing.updatedAt)) {
              continue;
            }
          }
          setItem(studioId, k, val, incomingTs);
          report.kvWritten++;
        }

        // Restore IDB records & media
        return Promise.all([
          listRecords(studioId),
          listMedia(studioId)
        ]).then(function (pair) {
          var existingRecMap = {};
          for (var r = 0; r < pair[0].length; r++) existingRecMap[pair[0][r].id] = pair[0][r];
          var existingMediaMap = {};
          for (var m = 0; m < pair[1].length; m++) existingMediaMap[pair[1][m].id] = pair[1][m];

          var tasks = [];
          for (var ri = 0; ri < records.length; ri++) {
            var rec = records[ri];
            if (!rec || rec.collection === undefined || rec.key === undefined) continue;
            var rid = makeRecordId(studioId, rec.collection, rec.key);
            var recTs = rec.updatedAt || obj.exportedAt || nowIso();
            if (mode === 'merge' && existingRecMap[rid] && !isNewerOrEqual(recTs, existingRecMap[rid].updatedAt)) {
              continue;
            }
            tasks.push(putRecord(studioId, rec.collection, rec.key, rec.data, recTs).then(function () {
              report.recordsWritten++;
            }));
          }

          for (var mi = 0; mi < media.length; mi++) {
            var med = media[mi];
            if (!med || med.mediaKey === undefined) continue;
            var mid = makeMediaId(studioId, med.mediaKey);
            var medTs = med.updatedAt || obj.exportedAt || nowIso();
            if (mode === 'merge' && existingMediaMap[mid] && !isNewerOrEqual(medTs, existingMediaMap[mid].updatedAt)) {
              continue;
            }
            tasks.push(putMedia(studioId, med.mediaKey, med.payload, medTs).then(function () {
              report.mediaWritten++;
            }));
          }

          return Promise.all(tasks);
        });
      }).then(function () {
        report.restoredStudios.push(studioId);
      });
    })).then(function () {
      return report;
    });
  }

  function getStorageStats() {
    var stats = {
      totalItems: 0,
      totalMedia: 0,
      totalBytes: 0,
      studios: {}
    };

    return Promise.all(ALL_NAMESPACES.map(function (studioId) {
      var kv = getStudioKV(studioId);
      var kvCount = Object.keys(kv).length;
      var kvBytes = utf8ByteLength(JSON.stringify(kv));

      return Promise.all([
        listRecords(studioId),
        listMedia(studioId)
      ]).then(function (pair) {
        var records = pair[0];
        var media = pair[1];
        var idbBytes = utf8ByteLength(JSON.stringify(records)) + utf8ByteLength(JSON.stringify(media));
        var totalStudioItems = kvCount + records.length + media.length;
        var totalStudioBytes = kvBytes + idbBytes;

        stats.studios[studioId] = {
          kvCount: kvCount,
          recordCount: records.length,
          mediaCount: media.length,
          totalItems: totalStudioItems,
          estimatedBytes: totalStudioBytes
        };
        stats.totalItems += totalStudioItems;
        stats.totalMedia += media.length;
        stats.totalBytes += totalStudioBytes;
      });
    })).then(function () {
      return stats;
    });
  }

  global.StudioStorage = {
    STUDIO_IDS: STUDIO_IDS,
    ALL_NAMESPACES: ALL_NAMESPACES,
    BACKUP_SCHEMA_VERSION: BACKUP_SCHEMA_VERSION,
    DB_NAME: DB_NAME,
    DB_VERSION: DB_VERSION,
    getItem: getItem,
    setItem: setItem,
    removeItem: removeItem,
    listKeys: listKeys,
    getStudioKV: getStudioKV,
    clearStudioKV: clearStudioKV,
    putRecord: putRecord,
    getRecord: getRecord,
    deleteRecord: deleteRecord,
    listRecords: listRecords,
    putMedia: putMedia,
    getMedia: getMedia,
    deleteMedia: deleteMedia,
    listMedia: listMedia,
    clearStudioIDB: clearStudioIDB,
    compressImage: compressImage,
    exportBackup: exportBackup,
    downloadBackup: downloadBackup,
    inspectBackup: inspectBackup,
    importBackup: importBackup,
    getStorageStats: getStorageStats
  };
})(typeof window !== 'undefined' ? window : globalThis);
