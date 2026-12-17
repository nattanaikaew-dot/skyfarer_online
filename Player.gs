const STARTER = { job: 'Novice', level: 1, exp: 0, str: 5, sta: 5, dex: 5, int: 5,
                  statPoint: 0, gold: 100, map: 'town' };

const JOB_TREE = {
  Novice:       { level: 15, next: ['Fighter', 'Scout', 'Acolyte', 'Mage'] },
  Fighter:      { level: 60, next: ['Guardian', 'Duelist'] },
  Scout:        { level: 60, next: ['Hunter', 'Trickster'] },
  Acolyte:      { level: 60, next: ['Bishop', 'Monk'] },
  Mage:         { level: 60, next: ['Elementalist', 'Mystic'] },
  Guardian:     { level: 85, next: ['Aegis Knight'] },
  Duelist:      { level: 85, next: ['Blade Sovereign'] },
  Hunter:       { level: 85, next: ['Wind Ranger'] },
  Trickster:    { level: 85, next: ['Phantom Rogue'] },
  Bishop:       { level: 85, next: ['High Archon'] },
  Monk:         { level: 85, next: ['Thunder Saint'] },
  Elementalist: { level: 85, next: ['Arch Mage'] },
  Mystic:       { level: 85, next: ['Astral Warlock'] }
};

// เพดานการนำเข้าความคืบหน้าจากโหมดออฟไลน์ (ตัวเลขที่ผู้เล่นส่งมาเชื่อถือไม่ได้)
const IMPORT_LIMIT = {
  level: 10, gold: 500, questIndex: 1,
  items: { potion: 10, jelly: 50, spore: 50, stone: 50, wood: 50, ore: 50, herb: 50, fish: 50, wsword: 1, larmor: 1 }
};

const ALL_JOBS = [
  'Novice',
  'Fighter', 'Scout', 'Acolyte', 'Mage',
  'Guardian', 'Duelist', 'Hunter', 'Trickster', 'Bishop', 'Monk', 'Elementalist', 'Mystic',
  'Aegis Knight', 'Blade Sovereign', 'Wind Ranger', 'Phantom Rogue', 'High Archon', 'Thunder Saint', 'Arch Mage', 'Astral Warlock'
];

function validateCharacterName_(name) {
  name = String(name || '').trim();
  if (!/^[A-Za-zก-ฮเ-ไ][A-Za-z0-9ก-๙_]{2,15}$/.test(name)) {
    throw new Error('ชื่อตัวละครต้องยาว 3-16 ตัว ขึ้นต้นด้วยตัวอักษร ห้ามเว้นวรรค');
  }
  return name;
}

function createCharacter(token, name, importSnapshot) {
  const userId = requireUser_(token);
  name = validateCharacterName_(name);
  return withLock_(function () {
    const characters = readRows_('Characters');
    if (characters.some(function (c) { return String(c.userId || c.user_id || '') === String(userId); })) {
      throw new Error('บัญชีนี้มีตัวละครแล้ว');
    }
    if (characters.some(function (c) { return String(c.name || c.char_name || '').toLowerCase() === name.toLowerCase(); })) {
      throw new Error('ชื่อตัวละครนี้ถูกใช้แล้ว');
    }

    let baseData = Object.assign({}, STARTER);
    let initInv = { items: { potion: 3 }, equip: {}, upgrades: {} };
    let initQuest = { index: 0, progress: 0 };

    // นำเข้าความคืบหน้าจากโหมดออฟไลน์ได้เฉพาะช่วงเริ่มต้น (กันการสร้างตัวละครเก่งผิดปกติ)
    // ฝั่งผู้เล่นแก้ค่าที่ส่งมาได้ จึงต้องจำกัดเพดานทุกค่าที่นี่
    if (importSnapshot && typeof importSnapshot === 'object') {
      const lv = Math.max(1, Math.min(IMPORT_LIMIT.level, Math.floor(Number(importSnapshot.level) || 1)));
      const readStat = function (v) { return Math.max(5, Math.floor(Number(v) || 5)); };
      let str = readStat(importSnapshot.str), sta = readStat(importSnapshot.sta);
      let dex = readStat(importSnapshot.dex), intStat = readStat(importSnapshot.int);
      const expectedTotal = 20 + (lv - 1) * 3;
      if (str + sta + dex + intStat > expectedTotal) { str = sta = dex = intStat = 5; }
      baseData = {
        job: 'Novice',
        level: lv,
        exp: Math.max(0, Math.min(expToNext_(lv) - 1, Math.floor(Number(importSnapshot.exp) || 0))),
        str: str, sta: sta, dex: dex, int: intStat,
        statPoint: expectedTotal - (str + sta + dex + intStat),
        gold: Math.max(0, Math.min(IMPORT_LIMIT.gold, Math.floor(Number(importSnapshot.gold) || 100))),
        map: 'town'
      };

      // ไอเทม: ยา/วัตถุดิบจำนวนจำกัด และอุปกรณ์เริ่มต้นอย่างละ 1 ชิ้น ไม่นำเข้าระดับตีบวก
      const cleanItems = {};
      Object.keys(IMPORT_LIMIT.items).forEach(function (id) {
        const cnt = Math.floor(Number(importSnapshot.items && importSnapshot.items[id]) || 0);
        if (ITEMS.hasOwnProperty(id) && cnt > 0) cleanItems[id] = Math.min(cnt, IMPORT_LIMIT.items[id]);
      });
      if (Object.keys(cleanItems).length === 0) cleanItems.potion = 3;

      const cleanEquip = {};
      ['weapon', 'armor'].forEach(function (slot) {
        const eqId = importSnapshot.equip && importSnapshot.equip[slot];
        if (eqId && cleanItems[eqId] > 0 && ITEMS[eqId].slot === slot && lv >= (ITEMS[eqId].req || 1)) {
          cleanEquip[slot] = eqId;
        }
      });
      initInv = { items: cleanItems, equip: cleanEquip, upgrades: {} };

      if (importSnapshot.quest && typeof importSnapshot.quest === 'object') {
        const qi = Math.max(0, Math.min(IMPORT_LIMIT.questIndex, Math.floor(Number(importSnapshot.quest.index) || 0)));
        const qp = Math.max(0, Math.min(QUESTS[qi].goal, Math.floor(Number(importSnapshot.quest.progress) || 0)));
        initQuest = { index: qi, progress: qp };
      }
    }

    const initProg = sanitizeProgression_(importSnapshot && importSnapshot.progression, baseData.level);
    const charSheet = getSheet_('Characters');
    const progCol = ensureProgressionColumn_(charSheet);
    const newRowNum = charSheet.getLastRow() + 1;
    const data = Object.assign({
      userId: userId,
      user_id: userId,
      name: name,
      char_name: name,
      lastSave: new Date()
    }, baseData);
    const lastColC = Math.max(SHEETS.Characters.length, charSheet.getLastColumn());
    const actualHeadersC = charSheet.getRange(1, 1, 1, lastColC).getValues()[0];
    charSheet.getRange(newRowNum, 1, 1, actualHeadersC.length).setValues([
      actualHeadersC.map(function (h) {
        if (!h) return '';
        if (h === 'userId' || h === 'user_id') return userId;
        if (h === 'name' || h === 'char_name') return name;
        return data.hasOwnProperty(h) ? data[h] : '';
      })
    ]);
    writeInventory_(userId, initInv);
    if (typeof writeQuest_ === 'function') writeQuest_(userId, initQuest);
    charSheet.getRange(newRowNum, progCol).setValue(JSON.stringify(initProg));
    CacheService.getScriptCache().remove('ranking');
    const created = findCharacter_(userId);
    if (created) {
      created.items = initInv.items || {};
      created.equip = initInv.equip || {};
      created.upgrades = initInv.upgrades || {};
      created.quest = initQuest;
      created.progression = initProg;
      created.skillTree = initProg.skillTree;
      created.passives = initProg.passives;
      created.titleId = initProg.titleId;
      created.traitId = initProg.traitId;
      created.statPresets = initProg.statPresets;
    }
    return created;
  });
}

/** คืนเฉพาะข้อมูลที่ client ต้องใช้ (Date ส่งผ่าน google.script.run ไม่ได้) */
function defaultProgression_() {
  return {
    skillTree: {},
    passives: ['ps_vitality'],
    titleId: 'novice_t',
    traitId: 'balanced',
    statPresets: {},
    progStats: { kills: 0, dailyKills: 0, dailyDate: '' },
    dailyClaimed: false,
    claimedAchievements: []
  };
}

function sanitizeProgression_(raw, level) {
  const base = defaultProgression_();
  if (!raw || typeof raw !== 'object') return base;
  const lv = Math.max(1, Math.min(200, Math.floor(Number(level) || 1)));
  const expectedPool = 20 + (lv - 1) * 3;
  const maxTreePts = Math.floor((lv - 1) / 2) + 1;

  const cleanTree = {};
  let spentTree = 0;
  if (raw.skillTree && typeof raw.skillTree === 'object') {
    Object.keys(raw.skillTree).forEach(function (nid) {
      if (!/^[a-zA-Z0-9_]{1,32}$/.test(nid)) return;
      const pts = Math.max(0, Math.min(3, Math.floor(Number(raw.skillTree[nid]) || 0)));
      if (pts > 0 && spentTree + pts <= maxTreePts) {
        cleanTree[nid] = pts;
        spentTree += pts;
      }
    });
  }

  const cleanPassives = Array.isArray(raw.passives)
    ? raw.passives.filter(function (pid) { return typeof pid === 'string' && /^[a-zA-Z0-9_]{1,32}$/.test(pid); }).slice(0, 12)
    : base.passives;

  const titleId = (typeof raw.titleId === 'string' && /^[a-zA-Z0-9_]{1,32}$/.test(raw.titleId))
    ? raw.titleId : base.titleId;

  const traitId = (typeof raw.traitId === 'string' && /^[a-zA-Z0-9_]{1,32}$/.test(raw.traitId))
    ? raw.traitId : base.traitId;

  const cleanPresets = {};
  if (raw.statPresets && typeof raw.statPresets === 'object') {
    ['1', '2'].forEach(function (slot) {
      const pr = raw.statPresets[slot];
      if (!pr || typeof pr !== 'object') return;
      const sStr = Math.max(5, Math.floor(Number(pr.str) || 5));
      const sSta = Math.max(5, Math.floor(Number(pr.sta) || 5));
      const sDex = Math.max(5, Math.floor(Number(pr.dex) || 5));
      const sInt = Math.max(5, Math.floor(Number(pr.int) || 5));
      const sPt  = Math.max(0, Math.floor(Number(pr.statPoint) || 0));
      if (sStr + sSta + sDex + sInt + sPt === expectedPool) {
        cleanPresets[slot] = { str: sStr, sta: sSta, dex: sDex, int: sInt, statPoint: sPt };
      }
    });
  }

  const psRaw = (raw.progStats && typeof raw.progStats === 'object') ? raw.progStats : {};
  const cleanStats = {
    kills: Math.max(0, Math.min(10000000, Math.floor(Number(psRaw.kills) || 0))),
    dailyKills: Math.max(0, Math.min(100000, Math.floor(Number(psRaw.dailyKills) || 0))),
    dailyDate: typeof psRaw.dailyDate === 'string' ? psRaw.dailyDate.slice(0, 16) : ''
  };

  const cleanAch = Array.isArray(raw.claimedAchievements)
    ? raw.claimedAchievements.filter(function (aid) { return typeof aid === 'string' && /^[a-zA-Z0-9_]{1,32}$/.test(aid); }).slice(0, 30)
    : [];

  return {
    skillTree: cleanTree,
    passives: cleanPassives,
    titleId: titleId,
    traitId: traitId,
    statPresets: cleanPresets,
    progStats: cleanStats,
    dailyClaimed: Boolean(raw.dailyClaimed),
    claimedAchievements: cleanAch
  };
}

function parseProgressionCell_(rawVal, level) {
  if (!rawVal) return defaultProgression_();
  try {
    const parsed = typeof rawVal === 'string' ? JSON.parse(rawVal) : rawVal;
    return sanitizeProgression_(parsed, level);
  } catch (e) {
    return defaultProgression_();
  }
}

function ensureProgressionColumn_(sheet) {
  const lastCol = Math.max(1, sheet.getLastColumn());
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  let colIdx = headers.indexOf('progressionJson');
  if (colIdx < 0) {
    colIdx = headers.length;
    sheet.getRange(1, colIdx + 1).setValue('progressionJson');
  }
  return colIdx + 1;
}

function writeProgression_(userId, progObj, level, knownRowIndex, knownCol) {
  const index = (typeof knownRowIndex === 'number' && knownRowIndex >= 0)
    ? knownRowIndex
    : readRows_('Characters').findIndex(function (r) { return String(r.userId || r.user_id || '') === String(userId); });
  if (index < 0) return;
  const sheet = getSheet_('Characters');
  const col = (typeof knownCol === 'number' && knownCol > 0)
    ? knownCol
    : ensureProgressionColumn_(sheet);
  const clean = sanitizeProgression_(progObj, level);
  sheet.getRange(index + 2, col).setValue(JSON.stringify(clean));
}

function findCharacter_(userId) {
  const c = readRows_('Characters').find(function (row) { return String(row.userId || row.user_id || '') === String(userId); });
  if (!c) return null;
  c.level = Number(c.level) || 1;
  c.exp = Number(c.exp) || 0;
  c.str = Number(c.str) || 5;
  c.sta = Number(c.sta) || 5;
  c.dex = Number(c.dex) || 5;
  c.int = Number(c.int) || 5;
  c.statPoint = Number(c.statPoint) || 0;
  c.gold = Number(c.gold) || 0;
  c.job = ALL_JOBS.indexOf(c.job) >= 0 ? String(c.job) : 'Novice';
  c.map = ['town', 'forest', 'sky', 'sea_shallows', 'sea_abyss', 'desert_dunes', 'desert_ruins', 'isle_sanctuary', 'isle_citadel'].indexOf(c.map) >= 0 ? String(c.map) : 'town';
  const prog = parseProgressionCell_(c.progressionJson, c.level);
  Object.assign(c, readInventory_(userId), { itemDefs: ITEMS, craftRecipes: CRAFT_RECIPES, upgradeRules: UPGRADE_RULES, setDefs: SETS, quests: QUESTS, quest: readQuest_(userId), progression: prog, skillTree: prog.skillTree, passives: prog.passives, titleId: prog.titleId, traitId: prog.traitId, statPresets: prog.statPresets, progStats: prog.progStats, dailyClaimed: prog.dailyClaimed, claimedAchievements: prog.claimedAchievements });
  delete c.userId;
  delete c.lastSave;
  delete c.progressionJson;
  return c;
}

function getCharacter(token) {
  return findCharacter_(requireUser_(token));
}

function changeJob(token, job) {
  const userId = requireUser_(token);
  return withLock_(function () {
    const rows = readRows_('Characters');
    const index = rows.findIndex(function (c) { return String(c.userId || c.user_id || '') === String(userId); });
    if (index < 0) throw new Error('ไม่พบตัวละคร');
    const currentJob = String(rows[index].job || 'Novice');
    const currentLv = Number(rows[index].level) || 1;
    const rule = JOB_TREE[currentJob];
    if (!rule || rule.next.indexOf(job) < 0 || currentLv < rule.level) {
      throw new Error('ยังเปลี่ยนเป็นอาชีพ ' + job + ' ไม่ได้ (ต้องเลเวล ' + (rule ? rule.level : '?') + ' ขึ้นไป)');
    }
    getSheet_('Characters').getRange(index + 2, SHEETS.Characters.indexOf('job') + 1).setValue(job);
    CacheService.getScriptCache().remove('ranking');
    return findCharacter_(userId);
  });
}

// อัตราสูงสุดต่อวินาทีที่ยอมรับ (เผื่อ Auto-Farm + สกิลหมู่ของอาชีพขั้น 2 บนเกาะลอยฟ้า)
const SAVE_LIMIT = { exp: 2600, gold: 600, maxSeconds: 600 };

function saveCharacter(token, input) {
  const userId = requireUser_(token);
  return withLock_(function () {
    const rows = readRows_('Characters');
    const index = rows.findIndex(function (c) { return String(c.userId || c.user_id || '') === String(userId); });
    if (index < 0) throw new Error('ไม่พบตัวละคร');
    const old = rows[index];
    old.level = Number(old.level) || 1;
    old.exp = Number(old.exp) || 0;
    old.gold = Number(old.gold) || 0;
    old.str = Number(old.str) || 5;
    old.sta = Number(old.sta) || 5;
    old.dex = Number(old.dex) || 5;
    old.int = Number(old.int) || 5;
    old.statPoint = Number(old.statPoint) || 0;

    const next = Object.assign({}, old);
    ['level', 'exp', 'gold', 'str', 'sta', 'dex', 'int', 'statPoint'].forEach(function (key) {
      const value = Number(input && input[key]);
      if (!Number.isInteger(value) || value < 0) throw new Error('ข้อมูลไม่ถูกต้อง: ' + key);
      next[key] = value;
    });

    if (next.level < old.level || next.level > 200 || next.exp >= expToNext_(next.level)) {
      throw new Error('เลเวลหรือ EXP ผิดปกติ');
    }

    const elapsedRaw = old.lastSave ? (new Date() - new Date(old.lastSave)) / 1000 : 60;
    const seconds = Math.max(5, Math.min(SAVE_LIMIT.maxSeconds, isNaN(elapsedRaw) ? 60 : elapsedRaw)) + 4;
    const gainedExp = totalExp_(next) - totalExp_(old);
    const gainedGold = next.gold - old.gold;
    const maxExpAllowed = seconds * Math.max(SAVE_LIMIT.exp, next.level * 160);
    const maxGoldAllowed = seconds * Math.max(SAVE_LIMIT.gold, next.level * 35);

    if (gainedExp < 0 || gainedExp > maxExpAllowed ||
        gainedGold < 0 || gainedGold > maxGoldAllowed) {
      throw new Error('อัตรา EXP หรือ Gold สูงผิดปกติ กรุณารอสักครู่แล้วบันทึกใหม่');
    }

    // รองรับการอัปเดตอาชีพผ่าน saveCharacter ด้วยหากผ่านเงื่อนไข JOB_TREE
    if (input && input.job && input.job !== old.job) {
      const rule = JOB_TREE[old.job];
      if (rule && rule.next.indexOf(input.job) >= 0 && next.level >= rule.level) {
        next.job = input.job;
      }
    }

    const stats = ['str', 'sta', 'dex', 'int'];
    const total = stats.reduce(function (sum, k) { return sum + next[k]; }, next.statPoint);
    if (total !== 20 + (next.level - 1) * 3 || stats.some(function (k) { return next[k] < old[k]; })) {
      throw new Error('แต้มสเตตัสผิดปกติ');
    }

    const inv = applyInventory_(readInventory_(userId), input, next.level, seconds, userId, next.job);

    const quest = readQuest_(userId);
    const progress = Number(input && input.questProgress);
    if (Number.isInteger(progress) && progress > quest.progress) {
      quest.progress = Math.min(progress, QUESTS[quest.index].goal);
    }

    if (input && ['town', 'forest', 'sky', 'sea_shallows', 'sea_abyss', 'desert_dunes', 'desert_ruins', 'isle_sanctuary', 'isle_citadel'].indexOf(input.map) >= 0) next.map = input.map;
    next.lastSave = new Date();
    getSheet_('Characters').getRange(index + 2, 1, 1, SHEETS.Characters.length)
      .setValues([SHEETS.Characters.map(function (h) { return next[h]; })]);
    writeInventory_(userId, inv);
    writeQuest_(userId, quest);
    let savedProg = parseProgressionCell_(old.progressionJson, next.level);
    if (input && input.progression && typeof input.progression === 'object') {
      savedProg = sanitizeProgression_(input.progression, next.level);
      writeProgression_(userId, savedProg, next.level);
    }
    if (next.level !== old.level || next.job !== old.job) {
      CacheService.getScriptCache().remove('ranking');
    }
    CacheService.getScriptCache().put('session_' + token, userId, SESSION_SECONDS);
    return {
      ok: true,
      gold: next.gold,
      items: inv.items,
      equip: inv.equip,
      upgrades: inv.upgrades,
      quest: quest,
      job: next.job,
      progression: savedProg
    };
  });
}

/** รีเซ็ตแต้มสเตตัส STR/STA/DEX/INT กลับเป็นค่าเริ่มต้น 5 แล้วคืนแต้มทั้งหมดเข้า statPoint */
function resetStats(token) {
  const userId = requireUser_(token);
  return withLock_(function () {
    const rows = readRows_('Characters');
    const index = rows.findIndex(function (c) { return String(c.userId || c.user_id || '') === String(userId); });
    if (index < 0) throw new Error('ไม่พบตัวละคร');
    const cur = rows[index];
    const level = Math.max(1, Number(cur.level) || 1);
    const totalPool = 20 + (level - 1) * 3;
    const refundedPoint = Math.max(0, totalPool - 20);
    const sheet = getSheet_('Characters');
    const rowIdx = index + 2;
    ['str', 'sta', 'dex', 'int'].forEach(function (k) {
      const col = SHEETS.Characters.indexOf(k) + 1;
      if (col > 0) sheet.getRange(rowIdx, col).setValue(5);
    });
    const spCol = SHEETS.Characters.indexOf('statPoint') + 1;
    if (spCol > 0) sheet.getRange(rowIdx, spCol).setValue(refundedPoint);
    return findCharacter_(userId);
  });
}

function expToNext_(level) {
  return Math.floor(40 * Math.pow(level, 1.6));
}

function totalExp_(c) {
  let total = Number(c.exp) || 0;
  for (let level = 1; level < Number(c.level || 1); level++) total += expToNext_(level);
  return total;
}
