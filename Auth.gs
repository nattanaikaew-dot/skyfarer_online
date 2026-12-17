const SESSION_SECONDS = 21600; // 6 ชั่วโมง (สูงสุดของ CacheService)
const MAX_LOGIN_FAILS = 5;

function register(username, password) {
  username = cleanUsername_(username);
  checkPassword_(password);
  return withLock_(function () {
    if (findUser_(username)) throw new Error('ชื่อผู้ใช้นี้ถูกใช้แล้ว');
    const userId = Utilities.getUuid();
    const sheet = getSheet_('Users');
    const lastCol = Math.max(1, sheet.getLastColumn());
    const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
    const now = new Date();
    const record = {
      userId: userId,
      user_id: userId,
      username: username,
      password: password,
      passwordHash: password,
      password_hash: password,
      salt: '',
      createdAt: now,
      created_at: now
    };
    const hasHeaders = headers.some(function (h) { return Boolean(h); });
    if (hasHeaders) {
      sheet.appendRow(headers.map(function (h) {
        return (h && record.hasOwnProperty(h)) ? record[h] : '';
      }));
    } else {
      sheet.appendRow([userId, username, password, password, '', now]);
    }
    return { token: createSession_(userId), username: username, character: null };
  });
}

function login(username, password) {
  username = cleanUsername_(username);
  checkPassword_(password);
  const cache = CacheService.getScriptCache();
  const failKey = 'fail_' + username;
  const fails = Number(cache.get(failKey) || 0);
  if (fails >= MAX_LOGIN_FAILS) throw new Error('ลองผิดหลายครั้งเกินไป กรุณารอ 10 นาที');

  const user = findUser_(username);
  const storedPass = user ? String(user.password || user.passwordHash || user.password_hash || '') : '';
  if (!user || storedPass !== password) {
    cache.put(failKey, String(fails + 1), 600);
    throw new Error('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
  }
  cache.remove(failKey);
  return { token: createSession_(user.userId), username: username, character: findCharacter_(user.userId) };
}

function resumeSession(token) {
  if (!token) return null;
  const cache = CacheService.getScriptCache();
  const userId = cache.get('session_' + token);
  if (!userId) return null;
  cache.put('session_' + token, userId, SESSION_SECONDS);
  const userRow = readRows_('Users').find(function (u) {
    return String(u.userId || u.user_id || '').trim() === String(userId).trim();
  });
  return {
    token: token,
    username: userRow ? String(userRow.username || '') : '',
    character: findCharacter_(userId)
  };
}

function logout(token) {
  if (token) CacheService.getScriptCache().remove('session_' + token);
  return true;
}

function cleanUsername_(username) {
  const name = String(username || '').trim().toLowerCase();
  if (!/^[a-z][a-z0-9_]{2,15}$/.test(name)) {
    throw new Error('ชื่อผู้ใช้ต้องยาว 3-16 ตัว ขึ้นต้นด้วยอักษรอังกฤษ ใช้ได้ a-z 0-9 _');
  }
  return name;
}

function checkPassword_(password) {
  if (typeof password !== 'string' || password.length < 6 || password.length > 64) {
    throw new Error('รหัสผ่านต้องยาว 6-64 ตัว');
  }
}

function findUser_(username) {
  const found = readRows_('Users').find(function (u) {
    return String(u.username || '').trim().toLowerCase() === username;
  });
  if (!found) return null;
  found.userId = found.userId || found.user_id;
  found.password = found.password || found.passwordHash || found.password_hash || '';
  return found;
}

function createSession_(userId) {
  const token = Utilities.getUuid();
  CacheService.getScriptCache().put('session_' + token, userId, SESSION_SECONDS);
  return token;
}

function requireUser_(token) {
  const userId = CacheService.getScriptCache().get('session_' + token);
  if (!userId) throw new Error('SESSION_EXPIRED');
  return userId;
}
