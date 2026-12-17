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
      .addItem('🔑 รีเซ็ตรหัสผ่านผู้ใช้ (adminResetUserPassword)', 'adminResetUserPasswordPrompt')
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


/**
 * รีเซ็ตรหัสผ่านของผู้ใช้ตาม username (รองรับทั้งแบบเก็บ password ตรงๆ และ passwordHash/password_hash)
 * สามารถเรียกจาก Apps Script Editor โดยตรง เช่น:
 *   adminResetUserPassword('copter3', '123456')
 */
function adminResetUserPassword(username, newPassword) {
  const cleanU = String(username || '').trim().toLowerCase();
  if (!/^[a-z][a-z0-9_]{2,15}$/.test(cleanU)) {
    throw new Error('ชื่อผู้ใช้ไม่ถูกต้อง (ต้องยาว 3-16 ตัว ขึ้นต้นด้วย a-z ใช้ได้ a-z 0-9 _)');
  }
  if (typeof newPassword !== 'string' || newPassword.length < 6 || newPassword.length > 64) {
    throw new Error('รหัสผ่านใหม่ต้องยาว 6-64 ตัวอักษร');
  }

  return withLock_(function () {
    if (typeof setup === 'function') setup();
    const sheet = getSheet_('Users');
    const lastRow = sheet.getLastRow();
    const lastCol = Math.max(1, sheet.getLastColumn());
    if (lastRow < 2) throw new Error('ไม่พบข้อมูลผู้ใช้ในชีต Users');

    const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
    const userColIdx = headers.indexOf('username');
    if (userColIdx < 0) throw new Error('ไม่พบคอลัมน์ username ในชีต Users');

    let targetRow = -1;
    for (let r = 2; r <= lastRow; r++) {
      const val = String(sheet.getRange(r, userColIdx + 1).getValue() || '').trim().toLowerCase();
      if (val === cleanU) {
        targetRow = r;
        break;
      }
    }
    if (targetRow < 0) throw new Error('ไม่พบชื่อผู้ใช้: ' + cleanU);

    // อัปเดตคอลัมน์ที่เก็บรหัสผ่านทุกคอลัมน์ที่มีอยู่ (password, passwordHash, password_hash) ให้ตรงกัน
    const passCols = ['password', 'passwordHash', 'password_hash']
      .map(function (colName) { return headers.indexOf(colName); })
      .filter(function (idx) { return idx >= 0; });

    if (passCols.length === 0) {
      const appendCol = lastCol + 1;
      sheet.getRange(1, appendCol).setValue('password');
      sheet.getRange(targetRow, appendCol).setValue(newPassword);
    } else {
      passCols.forEach(function (idx) {
        sheet.getRange(targetRow, idx + 1).setValue(newPassword);
      });
    }

    // เคลียร์ค่า salt เก่าหากมีคอลัมน์ salt เพื่อป้องกันความสับสน
    const saltIdx = headers.indexOf('salt');
    if (saltIdx >= 0) {
      sheet.getRange(targetRow, saltIdx + 1).setValue('');
    }

    // ล้างแคชกันล็อกอินผิดพลาดของบัญชีนี้
    CacheService.getScriptCache().remove('fail_' + cleanU);
    appendAdminLog_('RESET_PASSWORD', cleanU, 'Reset password for user ' + cleanU);
    Logger.log('Reset password OK for user: %s', cleanU);
    return { ok: true, username: cleanU, updatedColumns: passCols.length || 1 };
  });
}

/** เปิดกล่องโต้ตอบจากเมนูชีตให้แอดมินกรอก username และรหัสผ่านใหม่ */
function adminResetUserPasswordPrompt() {
  try {
    const ui = SpreadsheetApp.getUi();
    const uResp = ui.prompt('รีเซ็ตรหัสผ่านผู้ใช้', 'กรอก username ที่ต้องการรีเซ็ต (เช่น copter3):', ui.ButtonSet.OK_CANCEL);
    if (uResp.getSelectedButton() !== ui.Button.OK) return;
    const uname = String(uResp.getResponseText() || '').trim();
    if (!uname) return;

    const pResp = ui.prompt('ตั้งรหัสผ่านใหม่', 'กรอกรหัสผ่านใหม่สำหรับ ' + uname + ' (6-64 ตัวอักษร):', ui.ButtonSet.OK_CANCEL);
    if (pResp.getSelectedButton() !== ui.Button.OK) return;
    const newPass = String(pResp.getResponseText() || '');

    const res = adminResetUserPassword(uname, newPass);
    ui.alert('สำเร็จ', 'รีเซ็ตรหัสผ่านให้บัญชี "' + res.username + '" เรียบร้อยแล้ว', ui.ButtonSet.OK);
  } catch (err) {
    try {
      SpreadsheetApp.getUi().alert('เกิดข้อผิดพลาด', err && err.message ? err.message : String(err), SpreadsheetApp.getUi().ButtonSet.OK);
    } catch (e) {
      throw err;
    }
  }
}
