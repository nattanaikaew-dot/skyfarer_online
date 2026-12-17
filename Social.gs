// ทำเควสตามลำดับ เควสสุดท้ายทำซ้ำได้
const QUESTS = [
  { target: 'Puffball',  goal: 10, gold: 50,  potion: 1 },
  { target: 'Mushcap',   goal: 10, gold: 120, potion: 2 },
  { target: 'Rockling',  goal: 15, gold: 300, potion: 3 },
  { target: 'Thornback', goal: 20, gold: 600, potion: 5 },
  { target: 'Sky Golem', goal: 15, gold: 1500, potion: 8 }
];

function findQuestRow_(userId) {
  return readRows_('Quests').findIndex(function (r) { return String(r.userId || r.user_id || '').trim() === String(userId).trim(); });
}

function readQuest_(userId) {
  const row = readRows_('Quests').find(function (r) { return String(r.userId || r.user_id || '').trim() === String(userId).trim(); });
  if (!row) return { index: 0, progress: 0 };
  const idx = Math.max(0, Math.min(QUESTS.length - 1, Number(row.questIndex) || 0));
  return { index: idx, progress: Math.max(0, Number(row.progress) || 0) };
}

function writeQuest_(userId, quest) {
  const sheet = getSheet_('Quests');
  const index = findQuestRow_(userId);
  const row = index < 0 ? sheet.getLastRow() + 1 : index + 2;
  sheet.getRange(row, 1, 1, 3).setValues([[userId, quest.index, quest.progress]]);
}

function claimQuest(token) {
  const userId = requireUser_(token);
  return withLock_(function () {
    const quest = readQuest_(userId);
    const def = QUESTS[quest.index];
    if (quest.progress < def.goal) throw new Error('ยังทำเควสไม่ครบ');
    const index = readRows_('Characters').findIndex(function (c) { return String(c.userId || c.user_id || '').trim() === String(userId).trim(); });
    if (index < 0) throw new Error('ไม่พบตัวละคร');
    const goldCell = getSheet_('Characters')
      .getRange(index + 2, SHEETS.Characters.indexOf('gold') + 1);
    const newGold = (Number(goldCell.getValue()) || 0) + def.gold;
    goldCell.setValue(newGold);
    const inv = readInventory_(userId);
    inv.items.potion = (inv.items.potion || 0) + def.potion;
    writeInventory_(userId, inv);
    const next = { index: Math.min(quest.index + 1, QUESTS.length - 1), progress: 0 };
    writeQuest_(userId, next);
    return { gold: def.gold, totalGold: newGold, potion: def.potion, quest: next };
  });
}

function getChat() {
  try {
    const cached = CacheService.getScriptCache().get('chat');
    return cached ? JSON.parse(cached) : loadChat_();
  } catch (e) {
    return [];
  }
}

function loadChat_() {
  const list = readRows_('Chat').slice(-30).map(function (r) {
    const rawMsg = String(r.message || '').replace(/^\x27/, '');
    const t = r.time ? Utilities.formatDate(new Date(r.time), Session.getScriptTimeZone() || 'Asia/Bangkok', 'HH:mm') : '';
    return { time: t, name: String(r.name || 'Player'), message: rawMsg };
  });
  CacheService.getScriptCache().put('chat', JSON.stringify(list), 300);
  return list;
}

function sendChat(token, message) {
  const userId = requireUser_(token);
  message = String(message || '').trim().slice(0, 120);
  if (!message) throw new Error('พิมพ์ข้อความก่อน');
  const character = findCharacter_(userId);
  if (!character) throw new Error('ไม่พบตัวละคร');
  const cache = CacheService.getScriptCache();
  return withLock_(function () {
    if (cache.get('chatwait_' + userId)) throw new Error('ส่งเร็วเกินไป รอ 3 วินาที');
    cache.put('chatwait_' + userId, '1', 3);
    const sheet = getSheet_('Chat');
    sheet.appendRow([new Date(), character.name, "'" + message]);
    if (sheet.getLastRow() > 501) sheet.deleteRows(2, 100);
    SpreadsheetApp.flush();
    return loadChat_();
  });
}

function getRanking() {
  try {
    const cache = CacheService.getScriptCache();
    const cached = cache.get('ranking');
    if (cached) return JSON.parse(cached);
    const top = readRows_('Characters')
      .filter(function (c) { return c && c.name; })
      .sort(function (a, b) { return (Number(b.level) - Number(a.level)) || (Number(b.exp) - Number(a.exp)); })
      .slice(0, 15)
      .map(function (c) {
        return {
          name: String(c.name),
          job: String(c.job || 'Novice'),
          level: Number(c.level) || 1,
          map: String(c.map || 'town')
        };
      });
    cache.put('ranking', JSON.stringify(top), 45);
    return top;
  } catch (e) {
    return [];
  }
}
