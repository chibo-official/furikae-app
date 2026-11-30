/**
 * 振替人件費 入力・照合システム（GitHub Pages ＋ GAS API版）
 * 画面は GitHub Pages、データはこのスプレッドシート（_subs / _hd / _months / _chk / _snap / _master）。
 * 最初に setup() を1回実行してください（管理者キーがログに出ます）。
 */
var COLLS = ['subs', 'hd', 'months', 'chk', 'snap', 'master'];
var ADMIN_COLLS = ['months', 'chk', 'snap', 'master'];   // 管理者キーが必要
var HEADER = ['id', 'data(JSON)', '更新日時', '更新者'];

/* ---------------- 公開エンドポイント ---------------- */
function doGet() { return json_({ ok: true, app: 'furikae-api' }); }

function doPost(e) {
  try {
    var p = JSON.parse(e.postData.contents), k = String(p.k || ''), a = p.a || [], out;
    switch (p.fn) {
      case 'api_load':   out = api_load(k); break;
      case 'api_sync':   out = api_sync(a[0], k); break;
      case 'api_save':   out = api_save(a[0], a[1], a[2], k); break;
      case 'api_delete': out = api_delete(a[0], a[1], k); break;
      default: throw new Error('不明な操作です');
    }
    return json_({ ok: true, r: out });
  } catch (err) {
    return json_({ ok: false, e: String(err && err.message || err) });
  }
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** 初回のみ実行：シート作成・管理者キー発行・初期データ投入 */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  COLLS.forEach(function (n) { sheet_(n); });
  var adm = ss.getSheetByName('管理者') || ss.insertSheet('管理者');
  if (!adm.getRange(2, 1).getValue()) {
    adm.getRange(1, 1, 1, 2).setValues([['管理者キー（A2。変更も可。経理部だけに伝えてください）', '備考']]);
    var key = Utilities.getUuid().replace(/-/g, '').slice(0, 10);
    adm.getRange(2, 1, 1, 2).setValues([[key, 'アプリの「管理者ログイン」に入力します']]);
    adm.setColumnWidth(1, 420); adm.setColumnWidth(2, 320);
  }
  seedIfEmpty_();
  Logger.log('setup完了。管理者キー：' + adminKey_());
}

/* ---------------- API ---------------- */
function api_load(k) { return { admin: isAdmin_(k), rev: getRev_(), data: readAll_() }; }
function api_sync(clientRev, k) {
  var r = getRev_();
  if (String(r) === String(clientRev)) return { rev: r, same: true, admin: isAdmin_(k) };
  return { rev: r, data: readAll_(), admin: isAdmin_(k) };
}
function api_save(coll, id, json, k) {
  check_(coll, id, k);
  var doc = JSON.parse(json);
  if (String(json).length > 40000) throw new Error('データが大きすぎます');
  return withLock_(function () {
    guard_(coll, doc, readDoc_(coll, id), k);
    upsert_(coll, id, json);
    return { rev: bumpRev_() };
  });
}
function api_delete(coll, id, k) {
  check_(coll, id, k);
  return withLock_(function () {
    guard_(coll, null, readDoc_(coll, id), k);
    var sh = sheet_(coll), row = findRow_(sh, id);
    if (row > 0) sh.deleteRow(row);
    return { rev: bumpRev_() };
  });
}

/* ---------------- 内部処理 ---------------- */
function check_(coll, id, k) {
  if (COLLS.indexOf(coll) < 0) throw new Error('不正なコレクション');
  if (!/^[A-Za-z0-9_\-]{1,60}$/.test(String(id))) throw new Error('不正なID');
  if (ADMIN_COLLS.indexOf(coll) >= 0 && !isAdmin_(k)) throw new Error('管理者のみ操作できます（管理者ログインが必要です）');
}
/** 入力・明細は「入力受付中」の月だけ（管理者は常に可） */
function guard_(coll, newDoc, oldDoc, k) {
  if (coll !== 'subs' && coll !== 'hd') return;
  if (isAdmin_(k)) return;
  var d = newDoc || oldDoc;
  if (!d || !d.m) throw new Error('月が指定されていません');
  var mdoc = readDoc_('months', String(d.m).replace('-', ''));
  if (!mdoc || mdoc.status !== 'open') throw new Error(d.m + ' は入力を受け付けていません');
}
function adminKey_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('管理者');
  return sh ? String(sh.getRange(2, 1).getValue()).trim() : '';
}
function isAdmin_(k) { var a = adminKey_(); return !!a && !!k && String(k) === a; }
function sheet_(coll) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), name = '_' + coll, sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, 4).setValues([HEADER]).setFontWeight('bold');
    sh.setColumnWidth(1, 160); sh.setColumnWidth(2, 520); sh.setColumnWidth(3, 150); sh.setColumnWidth(4, 200);
    sh.setFrozenRows(1);
  }
  return sh;
}
function findRow_(sh, id) {
  var n = sh.getLastRow(); if (n < 2) return -1;
  var ids = sh.getRange(2, 1, n - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return -1;
}
function readDoc_(coll, id) {
  var sh = sheet_(coll), r = findRow_(sh, id); if (r < 0) return null;
  try { return JSON.parse(sh.getRange(r, 2).getValue()); } catch (e) { return null; }
}
function upsert_(coll, id, json) {
  var sh = sheet_(coll), r = findRow_(sh, id), row = [id, json, new Date(), 'web'];
  if (r < 0) sh.appendRow(row); else sh.getRange(r, 1, 1, 4).setValues([row]);
}
function readAll_() {
  var out = {};
  COLLS.forEach(function (n) {
    var sh = sheet_(n), last = sh.getLastRow(), o = {};
    if (last >= 2) sh.getRange(2, 1, last - 1, 2).getValues().forEach(function (r) {
      if (r[0] === '' || r[1] === '') return;
      try { o[String(r[0])] = JSON.parse(r[1]); } catch (e) {}
    });
    out[n] = o;
  });
  return out;
}
function getRev_() { return Number(PropertiesService.getScriptProperties().getProperty('rev') || 0); }
function bumpRev_() { var r = getRev_() + 1; PropertiesService.getScriptProperties().setProperty('rev', String(r)); return r; }
function withLock_(fn) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}
