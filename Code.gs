const SPREADSHEET_ID = '1RXP_mPFgAYN4HvT23upCZfnQZ9x27jdtAZJKybX9Y54';

const SHEETS = {
  Users: ['userId', 'username', 'passwordHash', 'salt', 'createdAt'],
  Characters: ['userId', 'name', 'job', 'level', 'exp', 'str', 'sta', 'dex', 'int',
               'statPoint', 'gold', 'map', 'lastSave', 'progressionJson'],
  Inventory: ['userId', 'itemsJson', 'equipJson', 'upgradesJson'],
  Quests: ['userId', 'questIndex', 'progress'],
  Chat: ['time', 'name', 'message']
};

/** รันครั้งเดียวจาก editor เพื่อสร้างหรืออัปเดตคอลัมน์ชีต (รันซ้ำได้ ไม่ลบข้อมูลเดิม) */
function setup() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  Object.keys(SHEETS).forEach(function (name) {
    const sheet = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(SHEETS[name]);
      sheet.setFrozenRows(1);
    } else {
      const lastCol = Math.max(1, sheet.getLastColumn());
      const currentHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
      SHEETS[name].forEach(function (colName) {
        if (currentHeaders.indexOf(colName) < 0) {
          sheet.getRange(1, currentHeaders.length + 1).setValue(colName);
          currentHeaders.push(colName);
        }
      });
    }
  });
}

function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('Skyfarer Online')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function getSheet_(name) {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(name);
  if (!sheet) throw new Error('ยังไม่ได้รัน setup()');
  return sheet;
}

/** อ่านทุกแถวเป็น object โดยใช้หัวตารางเป็นชื่อ key */
function readRows_(name) {
  const values = getSheet_(name).getDataRange().getValues();
  const headers = values.shift() || [];
  return values.map(function (row) {
    const obj = {};
    headers.forEach(function (h, i) { if (h) obj[h] = row[i]; });
    return obj;
  });
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const result = fn();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}
