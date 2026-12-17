// buy = ราคาซื้อ (0 ไม่ขายในร้าน), sell = ราคารับซื้อ (0 ขายไม่ได้), loot = ดรอป/เก็บเกี่ยวได้
const ITEMS = {
  potion:      { id: 'potion',      name: 'ยาฟื้นพลัง',             type: 'use', buy: 20,  sell: 0,    heal: 60,              desc: 'ฟื้นฟู HP +60 ทันที' },
  sppotion:    { id: 'sppotion',    name: 'ยาฟื้นฟู SP',            type: 'use', buy: 35,  sell: 14,   sp: 70, mpRestore: 70, desc: 'ฟื้นฟูค่า SP/MP +70 ทันที [คีย์ลัด E]' },
  wsword:      { id: 'wsword',      name: 'ดาบไม้',                 slot: 'weapon', req: 1,  atk: 5,   buy: 100, sell: 30,   loot: true, desc: 'อาวุธฝึกหัดสำหรับนักผจญภัยเริ่มต้น' },
  isword:      { id: 'isword',      name: 'ดาบเหล็ก',               slot: 'weapon', req: 5,  atk: 12,  buy: 500, sell: 150,  loot: true, desc: 'ดาบเหล็กกล้ามาตรฐานคมกริบ' },
  larmor:      { id: 'larmor',      name: 'เกราะหนัง',              slot: 'armor',  req: 1,  def: 3,   buy: 150, sell: 45,   loot: true, desc: 'เกราะหนังเบาคล่องตัวสำหรับผู้เริ่มต้น' },
  iarmor:      { id: 'iarmor',      name: 'เกราะเหล็ก',             slot: 'armor',  req: 8,  def: 8,   buy: 700, sell: 210,  loot: true, desc: 'เกราะเหล็กแผ่นป้องกันการโจมตีได้ดี' },
  jelly:       { id: 'jelly',       name: 'เจลนุ่ม',                type: 'mat', buy: 0,   sell: 2,    loot: true, desc: 'วัตถุดิบพื้นฐานดรอปจากมอนสเตอร์ ใช้ตีบวกและคราฟ' },
  spore:       { id: 'spore',       name: 'สปอร์เห็ด',              type: 'mat', buy: 0,   sell: 5,    loot: true, desc: 'สปอร์เรืองแสงจากเห็ด ใช้ตีบวกและคราฟอุปกรณ์' },
  stone:       { id: 'stone',       name: 'แกนหิน',                 type: 'mat', buy: 0,   sell: 12,   loot: true, desc: 'แกนหินเวทมนตร์เนื้อแกร่ง ใช้ตีบวกและหลอมอาวุธ' },
  wood:        { id: 'wood',        name: 'ไม้เนื้อแข็ง',           type: 'mat', buy: 0,   sell: 3,    loot: true, desc: 'ได้จากการเก็บเกี่ยวต้นไม้ ใช้คราฟอาวุธและชุดเกราะ' },
  ore:         { id: 'ore',         name: 'แร่เหล็ก',                type: 'mat', buy: 0,   sell: 10,   loot: true, desc: 'ได้จากการขุดแร่ ใช้หลอมอาวุธระดับสูงและอาวุธ Class 2' },
  herb:        { id: 'herb',        name: 'สมุนไพร',               type: 'mat', buy: 0,   sell: 6,    loot: true, desc: 'ได้จากการเก็บสมุนไพร ใช้ปรุงยาและคราฟชุดเวท' },
  fish:        { id: 'fish',        name: 'ปลาสด',                  type: 'use', buy: 0,   sell: 8,    heal: 120, mpRestore: 35, loot: true, desc: 'ได้จากการตกปลา กดกินฟื้นฟู HP +120 และ SP/MP +35' },
  rk_blade:    { id: 'rk_blade',    name: 'ดาบราชาหิน',             slot: 'weapon', req: 10, atk: 20,  buy: 0, sell: 400,  loot: true, boss: true, set: 'rockking',    desc: '[ชุดราชาหิน 1/2] ดาบศิลาศักดิ์สิทธิ์' },
  rk_plate:    { id: 'rk_plate',    name: 'เกราะราชาหิน',           slot: 'armor',  req: 10, def: 12,  buy: 0, sell: 380,  loot: true, boss: true, set: 'rockking',    desc: '[ชุดราชาหิน 2/2] เกราะศิลาศักดิ์สิทธิ์' },
  ew_blade:    { id: 'ew_blade',    name: 'ดาบผู้พิทักษ์เพลิง',      slot: 'weapon', req: 18, atk: 36,  buy: 0, sell: 900,  loot: true, boss: true, set: 'emberwarden', desc: '[ชุดผู้พิทักษ์เพลิง 1/2] ดาบอัคคีผู้พิทักษ์' },
  ew_plate:    { id: 'ew_plate',    name: 'เกราะผู้พิทักษ์เพลิง',    slot: 'armor',  req: 18, def: 22,  buy: 0, sell: 850,  loot: true, boss: true, set: 'emberwarden', desc: '[ชุดผู้พิทักษ์เพลิง 2/2] เกราะอัคคีผู้พิทักษ์' },
  tw_blade:    { id: 'tw_blade',    name: 'ดาบมังกรพายุ',           slot: 'weapon', req: 45, atk: 85,  buy: 0, sell: 2400, loot: true, boss: true, set: 'tempest',     desc: '[ชุดมังกรพายุ 1/2] ดาบมังกรแห่งพายุ' },
  tw_plate:    { id: 'tw_plate',    name: 'เกราะมังกรพายุ',         slot: 'armor',  req: 45, def: 48,  buy: 0, sell: 2200, loot: true, boss: true, set: 'tempest',     desc: '[ชุดมังกรพายุ 2/2] เกราะมังกรแห่งพายุ' },
  g_lance:     { id: 'g_lance',     name: 'โล่หอกผู้พิทักษ์ปราการ',  slot: 'weapon', req: 55, atk: 112, def: 18, jobReq: 'Guardian',     buy: 0, sell: 5400, craft: true, desc: '[Class 2: Guardian] หอกศึกติดโล่ราชสีห์ทอง เสริมทั้ง ATK +112 และ DEF +18' },
  d_rapier:    { id: 'd_rapier',    name: 'ดาบเรเปียร์พายุคมวายุ',   slot: 'weapon', req: 55, atk: 128,       jobReq: 'Duelist',      buy: 0, sell: 5700, craft: true, desc: '[Class 2: Duelist] ดาบเรเปียร์อัญมณีทับทิมสายลม ฟันรัวเฉียบคมสูงสุด' },
  h_bow:       { id: 'h_bow',       name: 'ธนูเจาะเกราะวายุ',        slot: 'weapon', req: 55, atk: 124,       jobReq: 'Hunter',       buy: 0, sell: 5600, craft: true, desc: '[Class 2: Hunter] ธนูยาวมรกตติดขนเหยี่ยวทอง ยิงศรลมทะลวงเกราะ' },
  t_dagger:    { id: 't_dagger',    name: 'กริชเงาจันทรา',          slot: 'weapon', req: 55, atk: 120,       jobReq: 'Trickster',    buy: 0, sell: 5500, craft: true, desc: '[Class 2: Trickster] กริชโค้งออบซิเดียนประกายจันทร์เสี้ยว คล่องตัวสูง' },
  b_crozier:   { id: 'b_crozier',   name: 'คฑามหาวิหารศักดิ์สิทธิ์', slot: 'weapon', req: 55, atk: 108, def: 12, jobReq: 'Bishop',       buy: 0, sell: 5450, craft: true, desc: '[Class 2: Bishop] คฑาปีกทูตสวรรค์ทองคำขาว เสริมพลังศักดิ์สิทธิ์และป้องกัน' },
  m_knuckle:   { id: 'm_knuckle',   name: 'สนับมืออัสนีบาต',        slot: 'weapon', req: 55, atk: 130,       jobReq: 'Monk',         buy: 0, sell: 5750, craft: true, desc: '[Class 2: Monk] สนับมือศึกเหล็กทองประจุสายฟ้าอัสนีบาต หมัดหนักทะลวงศัตรู' },
  e_staff:     { id: 'e_staff',     name: 'คฑาธาตุมหาพิโรธ',        slot: 'weapon', req: 55, atk: 135,       jobReq: 'Elementalist', buy: 0, sell: 5900, craft: true, desc: '[Class 2: Elementalist] คฑาผลึกเพลิง-น้ำแข็ง-สายฟ้า พลังทำลายล้างสูงสุด' },
  my_grimoire: { id: 'my_grimoire', name: 'คทาผนึกอาคมลี้ลับ',      slot: 'weapon', req: 55, atk: 126,       jobReq: 'Mystic',       buy: 0, sell: 5650, craft: true, desc: '[Class 2: Mystic] คทาอเมทิสต์วงแหวนรูนพร้อมคัมภีร์อาคมลอยตัว' }
};

// ชุดเซ็ตอุปกรณ์บอส: ใส่ครบทุกชิ้นแล้วได้โบนัส (คำนวณฝั่งเกม ตัวเลขต้องตรงกับ LOCAL_SETS ใน Index.html)
const SETS = {
  rockking:    { name: 'ชุดราชาหิน', pieces: ['rk_blade', 'rk_plate'], bonus: { atkPct: 10, defAdd: 5 }, text: 'ATK +10% · DEF +5' },
  emberwarden: { name: 'ชุดผู้พิทักษ์เพลิง', pieces: ['ew_blade', 'ew_plate'], bonus: { critAdd: 10, hpPct: 15 }, text: 'คริติคอล +10% · HP สูงสุด +15%' },
  tempest:     { name: 'ชุดมังกรพายุ', pieces: ['tw_blade', 'tw_plate'], bonus: { atkPct: 15, hastePct: 10, potionPct: 50 }, text: 'ATK +15% · ตีเร็วขึ้น 10% · ยาฟื้นพลัง +50%' }
};

// สูตรคราฟอาวุธประจำสาย Class 2 ทั้ง 8 อาชีพ (Lv.55+)
const CRAFT_RECIPES = {
  g_lance:     { id: 'g_lance',     slot: 'weapon', reqLevel: 55, jobReq: 'Guardian',     gold: 5800, mats: { stone: 25, ore: 18, wood: 10 } },
  d_rapier:    { id: 'd_rapier',    slot: 'weapon', reqLevel: 55, jobReq: 'Duelist',      gold: 6200, mats: { ore: 24, stone: 15, jelly: 15 } },
  h_bow:       { id: 'h_bow',       slot: 'weapon', reqLevel: 55, jobReq: 'Hunter',       gold: 6000, mats: { wood: 25, ore: 15, spore: 18 } },
  t_dagger:    { id: 't_dagger',    slot: 'weapon', reqLevel: 55, jobReq: 'Trickster',    gold: 5900, mats: { ore: 20, jelly: 20, spore: 15 } },
  b_crozier:   { id: 'b_crozier',   slot: 'weapon', reqLevel: 55, jobReq: 'Bishop',       gold: 5850, mats: { herb: 25, stone: 15, wood: 15 } },
  m_knuckle:   { id: 'm_knuckle',   slot: 'weapon', reqLevel: 55, jobReq: 'Monk',         gold: 6250, mats: { stone: 28, ore: 16, jelly: 12 } },
  e_staff:     { id: 'e_staff',     slot: 'weapon', reqLevel: 55, jobReq: 'Elementalist', gold: 6500, mats: { stone: 22, ore: 22, herb: 15 } },
  my_grimoire: { id: 'my_grimoire', slot: 'weapon', reqLevel: 55, jobReq: 'Mystic',       gold: 6100, mats: { herb: 20, ore: 18, stone: 15, spore: 12 } }
};

const UPGRADE_MAX = 10;

// ตารางวัตถุดิบ เงิน และโอกาสสำเร็จสำหรับการตีบวก +1 ถึง +10 (หากพลาด ของไม่แตกและระดับไม่ลด)
const UPGRADE_RULES = {
  1:  { gold: 80,   mats: { jelly: 2 },              rate: 1.00 },
  2:  { gold: 150,  mats: { jelly: 4 },              rate: 1.00 },
  3:  { gold: 260,  mats: { jelly: 5, spore: 2 },    rate: 1.00 },
  4:  { gold: 400,  mats: { spore: 4 },              rate: 0.90 },
  5:  { gold: 600,  mats: { spore: 6, stone: 2 },    rate: 0.80 },
  6:  { gold: 900,  mats: { spore: 8, stone: 4 },    rate: 0.70 },
  7:  { gold: 1300, mats: { stone: 6 },              rate: 0.60 },
  8:  { gold: 1900, mats: { stone: 9 },              rate: 0.45 },
  9:  { gold: 2700, mats: { stone: 12 },             rate: 0.35 },
  10: { gold: 3800, mats: { stone: 16, spore: 10 },  rate: 0.25 }
};

function upgradeBonusValue_(item, lv) {
  const level = Math.max(0, Math.min(UPGRADE_MAX, Math.floor(Number(lv) || 0)));
  if (!item || !item.slot || level <= 0) return 0;
  if (item.slot === 'weapon') {
    return Math.round((item.atk || 0) * level * 0.2) + level * 2 +
           (level >= 5 ? 4 : 0) + (level >= 8 ? 6 : 0) + (level >= 10 ? 10 : 0);
  }
  if (item.slot === 'armor') {
    return Math.round((item.def || 0) * level * 0.18) + level +
           (level >= 5 ? 2 : 0) + (level >= 8 ? 4 : 0) + (level >= 10 ? 6 : 0);
  }
  return 0;
}

function safeParseObj_(raw, fallback) {
  try {
    const parsed = typeof raw === 'string' && raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch (e) {
    return fallback;
  }
}

function sanitizeUpgrades_(raw) {
  const clean = {};
  if (!raw || typeof raw !== 'object') return clean;
  Object.keys(raw).forEach(function (id) {
    if (!ITEMS.hasOwnProperty(id) || !ITEMS[id].slot) return;
    const lv = Math.floor(Number(raw[id]) || 0);
    if (lv >= 1 && lv <= UPGRADE_MAX) clean[id] = lv;
  });
  return clean;
}

function readInventory_(userId) {
  const row = readRows_('Inventory').find(function (r) { return String(r.userId || r.user_id || '').trim() === String(userId).trim(); });
  if (!row) return { items: { potion: 3 }, equip: {}, upgrades: {} };
  return {
    items: safeParseObj_(row.itemsJson, { potion: 3 }),
    equip: safeParseObj_(row.equipJson, {}),
    upgrades: sanitizeUpgrades_(safeParseObj_(row.upgradesJson, {}))
  };
}

function ensureInventoryUpgradeHeader_(sheet) {
  const h4 = String(sheet.getRange(1, 4).getValue() || '').trim();
  if (!h4) sheet.getRange(1, 4).setValue('upgradesJson');
}

function writeInventory_(userId, inv) {
  const sheet = getSheet_('Inventory');
  ensureInventoryUpgradeHeader_(sheet);
  const index = readRows_('Inventory').findIndex(function (r) { return String(r.userId || r.user_id || '').trim() === String(userId).trim(); });
  const row = index < 0 ? sheet.getLastRow() + 1 : index + 2;
  const cleanUpgrades = sanitizeUpgrades_(inv.upgrades || {});
  sheet.getRange(row, 1, 1, 4).setValues([[
    userId,
    JSON.stringify(inv.items || {}),
    JSON.stringify(inv.equip || {}),
    JSON.stringify(cleanUpgrades)
  ]]);
}

/** รวมของที่ดรอป/ใช้ไป/สวมใส่จาก client หลังตรวจความสมเหตุสมผล (คงระดับตีบวกในฐานข้อมูลไว้เสมอ) */
function applyInventory_(inv, input, level, seconds, userId, currentJob) {
  let looted = 0, gear = 0;
  Object.keys((input && input.loot) || {}).forEach(function (id) {
    const n = Number(input.loot[id]);
    if (!ITEMS.hasOwnProperty(id) || !ITEMS[id].loot || !Number.isInteger(n) || n < 1) {
      throw new Error('ไอเทมดรอปผิดปกติ');
    }
    looted += n;
    if (ITEMS[id].boss) gear += n;
    inv.items[id] = (inv.items[id] || 0) + n;
  });
  // บอสดรอปของก้อนใหญ่ได้ แต่จำกัด 1 ครั้งต่อ 4 นาที (บอสเกิดใหม่ทุก 5 นาที) และไอเทมบอสไม่เกิน 1 ชิ้นต่อการเซฟ
  const baseCap = Math.max(20, Math.ceil(seconds * 6));
  const cache = CacheService.getScriptCache(), bossKey = 'bossdrop_' + userId;
  const bossReady = !cache.get(bossKey);
  if (gear > 1 || (gear > 0 && !bossReady) || looted > baseCap + (bossReady ? 60 : 0)) {
    throw new Error('ไอเทมดรอปเร็วผิดปกติ');
  }
  if (gear > 0 || looted > baseCap) cache.put(bossKey, '1', 240);

  const used = Number((input && input.used) || 0);
  if (!Number.isInteger(used) || used < 0) {
    throw new Error('จำนวนยาผิดปกติ');
  }
  if (used > 0) {
    inv.items.potion = Math.max(0, (inv.items.potion || 0) - used);
    if (inv.items.potion <= 0) delete inv.items.potion;
  }
  const usedItems = (input && input.usedItems && typeof input.usedItems === 'object') ? input.usedItems : {};
  Object.keys(usedItems).forEach(function (uid) {
    const cnt = Math.floor(Number(usedItems[uid]) || 0);
    if (cnt > 0 && ITEMS.hasOwnProperty(uid)) {
      const rem = Math.max(0, (Number(inv.items[uid]) || 0) - cnt);
      if (rem <= 0) delete inv.items[uid];
      else inv.items[uid] = rem;
    }
  });

  const nextEquip = {};
  ['weapon', 'armor'].forEach(function (slot) {
    const id = input && input.equip && input.equip[slot];
    if (id && ITEMS.hasOwnProperty(id) && ITEMS[id].slot === slot &&
        (inv.items[id] || 0) > 0 && level >= (ITEMS[id].req || 1) &&
        (!ITEMS[id].jobReq || !currentJob || ITEMS[id].jobReq === currentJob)) {
      nextEquip[slot] = id;
    }
  });
  inv.equip = nextEquip;
  inv.upgrades = sanitizeUpgrades_(inv.upgrades || {});
  return inv;
}

/** คราฟอาวุธประจำสาย Class 2 ที่ช่างตีเหล็กดาริน */
function craftEquipment(token, itemId) {
  const userId = requireUser_(token);
  const recipe = CRAFT_RECIPES[itemId];
  const item = ITEMS[itemId];
  if (!recipe || !item || !item.slot) {
    throw new Error('ไม่พบสูตรคราฟอุปกรณ์ชิ้นนี้');
  }
  return withLock_(function () {
    const rows = readRows_('Characters');
    const index = rows.findIndex(function (c) { return String(c.userId || c.user_id || '').trim() === String(userId).trim(); });
    if (index < 0) throw new Error('ไม่พบตัวละคร');

    const charRow = rows[index];
    const level = Number(charRow.level) || 1;
    const job = String(charRow.job || 'Novice');
    if (level < recipe.reqLevel) {
      throw new Error('ต้องเลเวล ' + recipe.reqLevel + ' ขึ้นไปจึงจะคราฟ ' + item.name + ' ได้');
    }
    if (recipe.jobReq && job !== recipe.jobReq) {
      throw new Error('ต้องเป็นอาชีพ ' + recipe.jobReq + ' จึงจะคราฟ ' + item.name + ' ได้');
    }

    const goldCol = SHEETS.Characters.indexOf('gold') + 1;
    const goldCell = getSheet_('Characters').getRange(index + 2, goldCol);
    const currentGold = Number(goldCell.getValue()) || 0;
    if (currentGold < recipe.gold) {
      throw new Error('Gold ไม่พอ (ต้องการ ' + recipe.gold + ' G)');
    }

    const inv = readInventory_(userId);
    Object.keys(recipe.mats || {}).forEach(function (matId) {
      const need = Number(recipe.mats[matId]) || 0;
      const have = Number(inv.items[matId]) || 0;
      if (have < need) {
        const matName = ITEMS[matId] ? ITEMS[matId].name : matId;
        throw new Error('วัตถุดิบ ' + matName + ' ไม่พอ (มี ' + have + '/' + need + ')');
      }
    });

    Object.keys(recipe.mats || {}).forEach(function (matId) {
      const need = Number(recipe.mats[matId]) || 0;
      const remain = (Number(inv.items[matId]) || 0) - need;
      if (remain <= 0) delete inv.items[matId];
      else inv.items[matId] = remain;
    });

    const newGold = currentGold - recipe.gold;
    inv.items[itemId] = (Number(inv.items[itemId]) || 0) + 1;
    goldCell.setValue(newGold);
    writeInventory_(userId, inv);

    return {
      itemId: itemId,
      itemName: item.name,
      gold: newGold,
      items: inv.items,
      equip: inv.equip,
      upgrades: inv.upgrades
    };
  });
}

/** action: 'buy' หรือ 'sell' รองรับระบุจำนวน qty และคืนสถานะล่าสุดพร้อมข้อมูลตีบวก */
function trade(token, action, id, qty) {
  const userId = requireUser_(token);
  const amount = Math.max(1, Math.min(999, Number.isInteger(Number(qty)) ? Number(qty) : 1));
  if (!ITEMS.hasOwnProperty(id) || (action !== 'buy' && action !== 'sell')) {
    throw new Error('รายการไม่ถูกต้อง');
  }
  return withLock_(function () {
    const rows = readRows_('Characters');
    const index = rows.findIndex(function (c) { return String(c.userId || c.user_id || '').trim() === String(userId).trim(); });
    if (index < 0) throw new Error('ไม่พบตัวละคร');
    const goldCol = SHEETS.Characters.indexOf('gold') + 1;
    const goldCell = getSheet_('Characters').getRange(index + 2, goldCol);
    const currentGold = Number(goldCell.getValue()) || 0;

    const inv = readInventory_(userId);
    const item = ITEMS[id];
    const have = Number(inv.items[id] || 0);
    const unitDelta = action === 'buy' ? -Number(item.buy || 0) : Number(item.sell || 0);
    if (unitDelta === 0) throw new Error('ไอเทมนี้ซื้อหรือขายไม่ได้');

    let finalQty = amount;
    if (action === 'sell') {
      const equipped = item.slot && inv.equip[item.slot] === id;
      const sellable = Math.max(0, have - (equipped ? 1 : 0));
      if (sellable < 1) throw new Error('ไม่มีของให้ขาย หรือกำลังสวมใส่อยู่');
      finalQty = Math.min(amount, sellable);
    }

    const totalDelta = unitDelta * finalQty;
    if (currentGold + totalDelta < 0) throw new Error('เงินไม่พอ');

    const newCount = have + (action === 'buy' ? finalQty : -finalQty);
    if (newCount <= 0) delete inv.items[id];
    else inv.items[id] = newCount;

    const newGold = currentGold + totalDelta;
    goldCell.setValue(newGold);
    writeInventory_(userId, inv);

    return {
      delta: totalDelta,
      qty: finalQty,
      gold: newGold,
      items: inv.items,
      equip: inv.equip,
      upgrades: inv.upgrades
    };
  });
}

/** ตีบวกอุปกรณ์ (+1 ถึง +10) กับ NPC ช่างตีเหล็กที่เมือง คำนวณผลและบันทึกลง Google Sheets ทันที */
function upgradeEquipment(token, id) {
  const userId = requireUser_(token);
  if (!ITEMS.hasOwnProperty(id) || !ITEMS[id].slot) {
    throw new Error('ไอเทมนี้ไม่สามารถนำมาตีบวกได้');
  }
  return withLock_(function () {
    const rows = readRows_('Characters');
    const index = rows.findIndex(function (c) { return String(c.userId || c.user_id || '').trim() === String(userId).trim(); });
    if (index < 0) throw new Error('ไม่พบตัวละคร');

    const goldCol = SHEETS.Characters.indexOf('gold') + 1;
    const goldCell = getSheet_('Characters').getRange(index + 2, goldCol);
    const currentGold = Number(goldCell.getValue()) || 0;

    const inv = readInventory_(userId);
    if ((Number(inv.items[id]) || 0) < 1) {
      throw new Error('ไม่มีอุปกรณ์ชิ้นนี้ในกระเป๋า');
    }

    const oldLevel = Math.max(0, Math.min(UPGRADE_MAX, Number(inv.upgrades[id]) || 0));
    if (oldLevel >= UPGRADE_MAX) {
      throw new Error('อุปกรณ์ชิ้นนี้ตีบวกถึงระดับสูงสุด (+10) แล้ว');
    }

    const targetLevel = oldLevel + 1;
    const rule = UPGRADE_RULES[targetLevel];
    if (!rule) throw new Error('ไม่พบข้อมูลระดับการตีบวก');

    if (currentGold < rule.gold) {
      throw new Error('Gold ไม่พอสำหรับตีบวก (ต้องการ ' + rule.gold + ' G)');
    }

    Object.keys(rule.mats || {}).forEach(function (matId) {
      const need = Number(rule.mats[matId]) || 0;
      const owned = Number(inv.items[matId]) || 0;
      if (owned < need) {
        const matName = ITEMS[matId] ? ITEMS[matId].name : matId;
        throw new Error('วัตถุดิบ ' + matName + ' ไม่พอ (มี ' + owned + '/' + need + ')');
      }
    });

    // หัก Gold และวัตถุดิบ
    const newGold = currentGold - rule.gold;
    Object.keys(rule.mats || {}).forEach(function (matId) {
      const need = Number(rule.mats[matId]) || 0;
      const remain = (Number(inv.items[matId]) || 0) - need;
      if (remain <= 0) delete inv.items[matId];
      else inv.items[matId] = remain;
    });

    const success = Math.random() < rule.rate;
    const newLevel = success ? targetLevel : oldLevel;
    if (newLevel > 0) inv.upgrades[id] = newLevel;

    goldCell.setValue(newGold);
    writeInventory_(userId, inv);

    return {
      success: success,
      itemId: id,
      oldLevel: oldLevel,
      newLevel: newLevel,
      rate: rule.rate,
      gold: newGold,
      items: inv.items,
      equip: inv.equip,
      upgrades: inv.upgrades
    };
  });
}
