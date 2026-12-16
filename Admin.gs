/**
 * Skyfarer Online — Google Sheets & Apps Script Admin Tools
 * ใช้สำหรับผู้ดูแลระบบ (Admin) ในการจัดการฐานข้อมูลบน Google Sheets อย่างปลอดภัย
 */

const ADMIN_LOG_SHEET = 'AdminLogs';

function ensureAdminLogSheet_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName(ADMIN_LOG_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(ADMIN_LOG_SHEET);
    sheet.appendRow(['timestamp', 'adminEmail', 'action', 'target', 'detail']);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function appendAdminLog_(action, target, detail) {
  try {
    const sheet = ensureAdminLogSheet_();
    let actor = 'apps-script-admin';
    try {
      const em = Session.getActiveUser().getEmail();
      if (em) actor = em;
    } catch (e) {}
    sheet.appendRow([new Date(), actor, String(action || ''), String(target || ''), String(detail || '')]);
  } catch (e) {}
}

/** สร้างเมนูผู้ดูแลระบบบนแถบเมนูของ Google Sheet อัตโนมัติเมื่อเปิดชีต */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('🛡️ Skyfarer Admin')
      .addItem('🔧 ตรวจและซ่อมโครงสร้างชีต (setup)', 'adminSyncSheetsAndAudit')
      .addItem('🧹 ล้างแคชอันดับและแชท (Cache)', 'adminClearChatCache')
      .addItem('📋 แสดงสรุปรายชื่อผู้เล่นใน Log', 'adminListCharactersSummary')
      .addToUi();
  } catch (e) {
    // กรณีรันในบริบทที่ไม่มี UI (เช่น Web App / trigger) ให้ข้ามได้โดยไม่ error
  }
}

/** ตรวจสอบและสร้างหัวคอลัมน์ทุกชีตให้ครบถ้วนโดยไม่ลบข้อมูลผู้เล่น */
function adminSyncSheetsAndAudit() {
  return withLock_(function () {
    setup();
    ensureAdminLogSheet_();
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const counts = {};
    Object.keys(SHEETS).forEach(function (name) {
      const sh = ss.getSheetByName(name);
      counts[name] = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
    });
    appendAdminLog_('SYNC_SHEETS', SPREADSHEET_ID, JSON.stringify(counts));
    Logger.log('adminSyncSheetsAndAudit OK: ' + JSON.stringify(counts));
    return counts;
  });
}

function findCharacterIndexByName_(rows, characterName) {
  const target = String(characterName || '').trim().toLowerCase();
  if (!target) throw new Error('กรุณาระบุชื่อตัวละคร (characterName)');
  const idx = rows.findIndex(function (r) {
    return String(r.name || '').trim().toLowerCase() === target;
  });
  if (idx < 0) throw new Error('ไม่พบตัวละครชื่อ: ' + characterName);
  return idx;
}

/** ปรับยอด Gold ของผู้เล่นตามชื่อตัวละคร */
function adminSetCharacterGold(characterName, newGold) {
  const goldVal = Math.max(0, Math.min(999999999, Math.floor(Number(newGold))));
  if (isNaN(goldVal)) throw new Error('ค่า newGold ไม่ถูกต้อง');
  return withLock_(function () {
    setup();
    const rows = readRows_('Characters');
    const idx = findCharacterIndexByName_(rows, characterName);
    const sheet = getSheet_('Characters');
    const goldCol = SHEETS.Characters.indexOf('gold') + 1;
    sheet.getRange(idx + 2, goldCol).setValue(goldVal);
    CacheService.getScriptCache().remove('ranking');
    appendAdminLog_('SET_GOLD', rows[idx].name, 'gold=' + goldVal);
    Logger.log('Updated gold for %s -> %s', rows[idx].name, goldVal);
    return { name: rows[idx].name, gold: goldVal };
  });
}

/** ปรับเลเวลผู้เล่นตามชื่อตัวละคร พร้อมรีเซ็ตสเตตัสฐาน 5 และคืนแต้ม statPoint ตามเลเวล */
function adminSetCharacterLevel(characterName, newLevel) {
  const lv = Math.max(1, Math.min(200, Math.floor(Number(newLevel))));
  if (isNaN(lv)) throw new Error('ค่า newLevel ไม่ถูกต้อง');
  return withLock_(function () {
    setup();
    const rows = readRows_('Characters');
    const idx = findCharacterIndexByName_(rows, characterName);
    const sheet = getSheet_('Characters');
    const rowNum = idx + 2;

    const setCol = function (colName, val) {
      const cIdx = SHEETS.Characters.indexOf(colName);
      if (cIdx >= 0) sheet.getRange(rowNum, cIdx + 1).setValue(val);
    };

    const refundedStatPoint = Math.max(0, (lv - 1) * 3);
    setCol('level', lv);
    setCol('exp', 0);
    setCol('str', 5);
    setCol('sta', 5);
    setCol('dex', 5);
    setCol('int', 5);
    setCol('statPoint', refundedStatPoint);

    CacheService.getScriptCache().remove('ranking');
    appendAdminLog_('SET_LEVEL', rows[idx].name, 'level=' + lv + ', statPoint=' + refundedStatPoint);
    Logger.log('Updated level for %s -> Lv.%s (statPoint=%s)', rows[idx].name, lv, refundedStatPoint);
    return { name: rows[idx].name, level: lv, statPoint: refundedStatPoint };
  });
}

/** เพิ่มหรือลดจำนวนไอเทมในกระเป๋าของผู้เล่นตามชื่อตัวละคร (เช่น qty = 5 หรือ qty = -2) */
function adminModifyCharacterItem(characterName, itemId, qty) {
  const delta = Math.floor(Number(qty));
  if (!itemId || !ITEMS.hasOwnProperty(itemId)) {
    throw new Error('ไม่พบ itemId ใน ITEMS: ' + itemId);
  }
  if (isNaN(delta) || delta === 0) {
    throw new Error('กรุณาระบุ qty เป็นจำนวนเต็มที่ไม่ใช่ 0');
  }
  return withLock_(function () {
    setup();
    const rows = readRows_('Characters');
    const idx = findCharacterIndexByName_(rows, characterName);
    const userId = String(rows[idx].userId);
    const inv = readInventory_(userId);
    inv.items = inv.items || {};
    const nextCnt = Math.max(0, (Number(inv.items[itemId]) || 0) + delta);
    if (nextCnt <= 0) delete inv.items[itemId];
    else inv.items[itemId] = nextCnt;
    writeInventory_(userId, inv);
    appendAdminLog_('MODIFY_ITEM', rows[idx].name, itemId + ' delta=' + delta + ' -> now=' + nextCnt);
    Logger.log('Modified %s for %s: now %s', itemId, rows[idx].name, nextCnt);
    return { name: rows[idx].name, itemId: itemId, count: nextCnt };
  });
}

/** ล้างแคชอันดับผู้เล่นและห้องแชท */
function adminClearChatCache() {
  const cache = CacheService.getScriptCache();
  cache.remove('ranking');
  cache.remove('chat');
  appendAdminLog_('CLEAR_CACHE', 'ranking,chat', 'Cleared ScriptCache');
  Logger.log('Cleared ranking and chat cache.');
  return true;
}

/** พิมพ์สรุปตัวละครทั้งหมดลง Execution Log */
function adminListCharactersSummary() {
  const rows = readRows_('Characters');
  const summary = rows.map(function (r) {
    return {
      name: r.name,
      job: r.job,
      level: Number(r.level) || 1,
      gold: Number(r.gold) || 0,
      map: r.map || 'town'
    };
  });
  Logger.log('Characters (%s): %s', summary.length, JSON.stringify(summary));
  return summary;
}
