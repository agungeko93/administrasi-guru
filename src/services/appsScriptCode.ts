/** Kode Google Apps Script siap salin untuk halaman panduan. */

export const APPS_SCRIPT_CODE_BUNDLE = `/**
 * MotoTeach Workspace API v3.0.0 (Fase 1: keamanan)
 *
 * Perubahan utama dibanding v2:
 *  - Login diperiksa di SERVER (email + kata sandi). Kata sandi hanya disimpan sebagai
 *    hash bergaram di Script Properties, tidak pernah ada di kode atau repository.
 *  - Setelah login berhasil, server menerbitkan token sesi acak (berlaku 7 hari).
 *    Semua akses data wajib membawa token sesi itu. Server hanya menyimpan hash token.
 *  - Pembatasan percobaan login: 5 kali gagal = login dikunci 15 menit.
 *  - Ganti kata sandi dilakukan di server (butuh kata sandi lama; sesi lain dicabut).
 *  - API_TOKEN statis dari v2 DIHAPUS dan tidak lagi diterima.
 *  - Menu "MotoTeach" di Spreadsheet untuk mengatur email & kata sandi admin.
 *
 * Fitur sinkronisasi (versi, deteksi konflik, snapshot terpecah) dari v2 tidak berubah.
 *
 * v3.2.0: koleksi k3Sessions (checklist K3 praktik) ikut dihitung sebagai data dan dicerminkan
 *         ke sheet K3Sessions. Data tetap tersimpan utuh di RawSnapshot.
 * v3.3.0: koleksi logbookEntries (logbook praktik) diperlakukan sama, dicerminkan ke sheet LogbookEntries.
 */

const API_VERSION = '3.3.0';
const TZ = 'Asia/Jakarta';
const CHUNK_SIZE = 40000;
const SNAP_KEY = 'PRIMARY_WORKSPACE';
const META_KEY = 'META';
const MAX_LOG_ROWS = 500;
const MAX_PAYLOAD_CHARS = 4000000;

const HASH_ROUNDS = 1000;                       // putaran hash kata sandi
const SESSION_TTL_MS = 7 * 24 * 3600 * 1000;    // masa berlaku sesi: 7 hari
const MAX_SESSIONS = 10;                        // jumlah sesi aktif maksimum
const MAX_LOGIN_FAILS = 5;                      // percobaan gagal sebelum dikunci
const LOCK_MS = 15 * 60 * 1000;                 // lama penguncian login: 15 menit
const MIN_PASSWORD_LEN = 10;
const MAX_PASSWORD_LEN = 200;

const SHEET_NAMES = [
  'Settings', 'TeacherProfile', 'AcademicYears', 'Calendar',
  'Classes', 'Students', 'Subjects', 'LearningOutcomes',
  'CPAnalysis', 'LearningObjectives', 'ATP', 'PROTA',
  'PROMES', 'TeachingModules', 'Jobsheets', 'TeachingJournal',
  'Attendance', 'Assessments', 'AssessmentItems', 'Grades',
  'Remedial', 'Enrichment', 'K3Sessions', 'LogbookEntries', 'ActivityLogs', 'RawSnapshot', 'RawSnapshotPrev'
];

// [nama sheet, kunci koleksi pada payload]
const MIRRORS = [
  ['Classes', 'classes'], ['Students', 'students'], ['Subjects', 'subjects'],
  ['LearningOutcomes', 'cps'], ['ATP', 'atps'], ['TeachingModules', 'modules'],
  ['Jobsheets', 'jobsheets'], ['TeachingJournal', 'journals'],
  ['Attendance', 'attendances'], ['Assessments', 'assessments'], ['Grades', 'grades'],
  ['LearningObjectives', 'tps'], ['K3Sessions', 'k3Sessions'],
  ['LogbookEntries', 'logbookEntries']
];

// Koleksi yang dipakai untuk menentukan "payload berisi data atau kosong"
const CONTENT_KEYS = [
  'calendar', 'classes', 'students', 'subjects', 'cps', 'cpAnalyses', 'atps',
  'protas', 'promes', 'modules', 'jobsheets', 'journals', 'attendances',
  'assessments', 'grades', 'followUps', 'tps', 'k3Sessions',
  'logbookEntries'
];

/* ------------------------------------------------------------------ */
/* SETUP                                                               */
/* ------------------------------------------------------------------ */

/** Jalankan SEKALI dari editor untuk membuat semua sheet. */
function setupDatabase() {
  const ss = getSS_();
  SHEET_NAMES.forEach(function (name) {
    ensureSheet_(ss, name);
  });
  return 'Setup Database MotoTeach Workspace selesai!';
}

/** Menu di Spreadsheet (muncul setelah Spreadsheet dimuat ulang). */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('MotoTeach')
    .addItem('Atur email & kata sandi admin', 'menuSetCredentials')
    .addItem('Keluarkan semua sesi login', 'menuRevokeSessions')
    .addToUi();
}

function menuSetCredentials() {
  const ui = SpreadsheetApp.getUi();
  const r1 = ui.prompt('Email admin', 'Email yang dipakai untuk login ke aplikasi:', ui.ButtonSet.OK_CANCEL);
  if (r1.getSelectedButton() !== ui.Button.OK) return;
  const r2 = ui.prompt('Kata sandi baru',
    'Minimal ' + MIN_PASSWORD_LEN + ' karakter, memuat huruf dan angka/simbol. Gunakan kata sandi yang BARU dan belum pernah dipakai di tempat lain. (Teks terlihat saat diketik; lakukan di tempat privat.)',
    ui.ButtonSet.OK_CANCEL);
  if (r2.getSelectedButton() !== ui.Button.OK) return;
  const r3 = ui.prompt('Ulangi kata sandi', 'Ketik kata sandi yang sama sekali lagi:', ui.ButtonSet.OK_CANCEL);
  if (r3.getSelectedButton() !== ui.Button.OK) return;
  if (r2.getResponseText() !== r3.getResponseText()) {
    ui.alert('Kata sandi tidak sama. Tidak ada yang diubah.');
    return;
  }
  try {
    setAdminCredentials_(r1.getResponseText(), r2.getResponseText());
    ui.alert('Berhasil. Email dan kata sandi admin sudah diatur. Semua sesi login lama dicabut. Silakan login di aplikasi.');
  } catch (err) {
    ui.alert('Gagal: ' + (err && err.message ? err.message : String(err)));
  }
}

function menuRevokeSessions() {
  revokeAllSessions();
  SpreadsheetApp.getUi().alert('Semua sesi login dicabut. Semua perangkat harus login ulang.');
}

/** Dapat juga dijalankan dari editor: mencabut semua sesi login. */
function revokeAllSessions() {
  props_().deleteProperty('SESSIONS');
  return 'Semua sesi dicabut.';
}

/* ------------------------------------------------------------------ */
/* AUTENTIKASI                                                         */
/* ------------------------------------------------------------------ */

function props_() {
  return PropertiesService.getScriptProperties();
}

function sha256Hex_(text) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return bytes.map(function (b) {
    return ('0' + (b < 0 ? b + 256 : b).toString(16)).slice(-2);
  }).join('');
}

function hashPassword_(password, salt) {
  var h = sha256Hex_(salt + ':' + password);
  for (var i = 0; i < HASH_ROUNDS; i++) h = sha256Hex_(h + ':' + salt);
  return h;
}

function safeEquals_(a, b) {
  a = String(a);
  b = String(b);
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Mengembalikan pesan kesalahan, atau null jika kata sandi memenuhi syarat. */
function validatePassword_(password, email) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LEN) {
    return 'Kata sandi minimal ' + MIN_PASSWORD_LEN + ' karakter.';
  }
  if (password.length > MAX_PASSWORD_LEN) return 'Kata sandi terlalu panjang.';
  if (!/[A-Za-z]/.test(password) || !/[0-9\\W_]/.test(password)) {
    return 'Kata sandi harus memuat huruf dan minimal satu angka atau simbol.';
  }
  const local = String(email || '').toLowerCase().split('@')[0];
  if (local.length >= 4 && password.toLowerCase().indexOf(local) !== -1) {
    return 'Kata sandi tidak boleh memuat bagian nama email.';
  }
  return null;
}

function setAdminCredentials_(email, password) {
  const e = String(email || '').trim().toLowerCase();
  if (!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(e)) throw new Error('Format email tidak valid.');
  const err = validatePassword_(password, e);
  if (err) throw new Error(err);
  const salt = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  const p = props_();
  p.setProperty('ADMIN_EMAIL', e);
  p.setProperty('PASSWORD_SALT', salt);
  p.setProperty('PASSWORD_HASH', hashPassword_(password, salt));
  p.deleteProperty('API_TOKEN');          // token statis versi 2 dihapus
  p.deleteProperty('SESSIONS');           // cabut semua sesi lama
  p.deleteProperty('LOGIN_FAILS');
  p.deleteProperty('LOGIN_LOCK_UNTIL');
}

function readSessions_() {
  try {
    const raw = props_().getProperty('SESSIONS');
    const o = raw ? JSON.parse(raw) : {};
    return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
  } catch (err) {
    return {};
  }
}

function writeSessions_(o) {
  props_().setProperty('SESSIONS', JSON.stringify(o));
}

function pruneSessions_(sessions, now) {
  Object.keys(sessions).forEach(function (k) {
    if (!(sessions[k] > now)) delete sessions[k];
  });
  const keys = Object.keys(sessions).sort(function (x, y) { return sessions[x] - sessions[y]; });
  while (keys.length > MAX_SESSIONS) delete sessions[keys.shift()];
  return sessions;
}

function createSession_() {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  const now = Date.now();
  const sessions = pruneSessions_(readSessions_(), now);
  sessions[sha256Hex_(token)] = now + SESSION_TTL_MS;
  writeSessions_(pruneSessions_(sessions, now));
  return { token: token, expiresAt: now + SESSION_TTL_MS };
}

/** Memeriksa token sesi. Hanya hash token yang disimpan di server. */
function checkSession_(token) {
  if (typeof token !== 'string' || token.length < 32 || token.length > 200) return { ok: false };
  const hash = sha256Hex_(token);
  const exp = readSessions_()[hash];
  if (!exp || !(exp > Date.now())) return { ok: false };
  return { ok: true, hash: hash };
}

function loginLockResponse_() {
  const until = Number(props_().getProperty('LOGIN_LOCK_UNTIL') || 0);
  const now = Date.now();
  if (until > now) {
    return fail_('LOCKED', 'Terlalu banyak percobaan gagal. Coba lagi dalam ' + Math.ceil((until - now) / 60000) + ' menit.');
  }
  return null;
}

/** Mencatat satu kegagalan; mengembalikan sisa percobaan, atau 0 jika kini terkunci. */
function registerLoginFailure_() {
  const p = props_();
  const fails = (Number(p.getProperty('LOGIN_FAILS')) || 0) + 1;
  if (fails >= MAX_LOGIN_FAILS) {
    p.setProperty('LOGIN_LOCK_UNTIL', String(Date.now() + LOCK_MS));
    p.setProperty('LOGIN_FAILS', '0');
    return 0;
  }
  p.setProperty('LOGIN_FAILS', String(fails));
  return MAX_LOGIN_FAILS - fails;
}

function clearLoginFailures_() {
  props_().deleteProperty('LOGIN_FAILS');
  props_().deleteProperty('LOGIN_LOCK_UNTIL');
}

function failedLoginResponse_(message) {
  const left = registerLoginFailure_();
  if (left === 0) return fail_('LOCKED', 'Terlalu banyak percobaan gagal. Login dikunci selama 15 menit.');
  return fail_('LOGIN_FAILED', message + ' (sisa percobaan: ' + left + ')');
}

function handleLogin_(ss, body) {
  const p = props_();
  const adminEmail = p.getProperty('ADMIN_EMAIL');
  const hash = p.getProperty('PASSWORD_HASH');
  const salt = p.getProperty('PASSWORD_SALT');
  if (!adminEmail || !hash || !salt) {
    return fail_('CREDENTIALS_NOT_CONFIGURED',
      'Akun admin belum diatur di server. Di Spreadsheet, buka menu MotoTeach > Atur email & kata sandi admin.');
  }
  const locked = loginLockResponse_();
  if (locked) return locked;

  const email = String(body.email || '').trim().toLowerCase();
  const password = typeof body.password === 'string' ? body.password.slice(0, MAX_PASSWORD_LEN) : '';
  // Hash selalu dihitung agar waktu respons tidak membocorkan apakah email benar.
  const computed = hashPassword_(password, salt);
  const emailOk = safeEquals_(email, adminEmail);
  const passOk = safeEquals_(computed, hash);

  if (emailOk && passOk) {
    clearLoginFailures_();
    const s = createSession_();
    appendLog_(ss, 'login', 'berhasil', 'OK');
    return ok_({ code: 'OK', message: 'Login berhasil', token: s.token, expiresAt: s.expiresAt, email: adminEmail });
  }
  appendLog_(ss, 'login', 'gagal', 'FAILED');
  return failedLoginResponse_('Email atau kata sandi salah.');
}

function handleLogout_(ss, session) {
  const sessions = readSessions_();
  delete sessions[session.hash];
  writeSessions_(sessions);
  return ok_({ code: 'OK', message: 'Logout berhasil' });
}

function handleChangePassword_(ss, body, session) {
  const p = props_();
  const adminEmail = p.getProperty('ADMIN_EMAIL');
  const salt = p.getProperty('PASSWORD_SALT');
  const hash = p.getProperty('PASSWORD_HASH');
  if (!adminEmail || !salt || !hash) return fail_('CREDENTIALS_NOT_CONFIGURED', 'Akun admin belum diatur di server.');

  const locked = loginLockResponse_();
  if (locked) return locked;

  const oldPw = typeof body.oldPassword === 'string' ? body.oldPassword.slice(0, MAX_PASSWORD_LEN) : '';
  const newPw = typeof body.newPassword === 'string' ? body.newPassword : '';
  if (!safeEquals_(hashPassword_(oldPw, salt), hash)) {
    appendLog_(ss, 'changePassword', 'kata sandi lama salah', 'FAILED');
    return failedLoginResponse_('Kata sandi lama salah.');
  }
  const err = validatePassword_(newPw, adminEmail);
  if (err) return fail_('WEAK_PASSWORD', err);
  if (newPw === oldPw) return fail_('WEAK_PASSWORD', 'Kata sandi baru harus berbeda dari kata sandi lama.');

  const newSalt = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  p.setProperty('PASSWORD_SALT', newSalt);
  p.setProperty('PASSWORD_HASH', hashPassword_(newPw, newSalt));
  clearLoginFailures_();

  // Cabut semua sesi lain; pertahankan sesi yang sedang dipakai.
  const sessions = readSessions_();
  const keep = {};
  if (sessions[session.hash]) keep[session.hash] = sessions[session.hash];
  writeSessions_(keep);

  appendLog_(ss, 'changePassword', 'berhasil; sesi lain dicabut', 'OK');
  return ok_({ code: 'OK', message: 'Kata sandi berhasil diperbarui. Sesi di perangkat lain dikeluarkan.' });
}

/* ------------------------------------------------------------------ */
/* ENDPOINT                                                            */
/* ------------------------------------------------------------------ */

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'health';
  if (action === 'health') {
    return respond_({
      success: true, code: 'OK', message: 'MotoTeach Google Apps Script API aktif',
      apiVersion: API_VERSION, credentialsConfigured: !!props_().getProperty('PASSWORD_HASH')
    });
  }
  return fail_('METHOD_NOT_ALLOWED', 'Gunakan permintaan POST untuk operasi ini.');
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return fail_('INVALID_REQUEST', 'Permintaan tidak valid (bukan JSON).');
  }
  if (!body || typeof body !== 'object') return fail_('INVALID_REQUEST', 'Permintaan tidak valid.');

  var session = null;
  if (body.action === 'login') {
    const pre = loginLockResponse_();    // tolak cepat saat terkunci, tanpa menahan kunci skrip
    if (pre) return pre;
  } else {
    session = checkSession_(body.token);
    if (!session.ok) return fail_('AUTH_FAILED', 'Sesi login tidak valid atau sudah berakhir. Silakan login ulang.');
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return fail_('BUSY', 'Server sedang memproses permintaan lain. Coba lagi sebentar.');
  }

  try {
    const ss = getSS_();
    if (body.action === 'login') return handleLogin_(ss, body);
    if (body.action === 'logout') return handleLogout_(ss, session);
    if (body.action === 'changePassword') return handleChangePassword_(ss, body, session);
    if (body.action === 'verify') return handleVerify_(ss);
    if (body.action === 'pullAll') return handlePull_(ss);
    if (body.action === 'syncAll') return handleSync_(ss, body);
    return fail_('INVALID_REQUEST', 'Aksi tidak dikenali.');
  } catch (err) {
    return fail_('SERVER_ERROR', 'Kesalahan server: ' + String(err));
  } finally {
    lock.releaseLock();
  }
}

function handleVerify_(ss) {
  const snap = readSnapshot_(ss);
  return ok_({ code: 'OK', message: 'Sesi login valid. Terhubung ke Spreadsheet "' + ss.getName() + '".',
    version: snap.state === 'OK' ? snap.version : 0, apiVersion: API_VERSION });
}

function handlePull_(ss) {
  const snap = readSnapshot_(ss);
  if (snap.state === 'EMPTY') {
    return ok_({ code: 'EMPTY', message: 'Database cloud belum berisi data.', version: 0 });
  }
  if (snap.state === 'CORRUPT') {
    return fail_('SERVER_CORRUPT', snap.message);
  }
  return ok_({ code: 'OK', message: 'Data berhasil dimuat', data: snap.data, version: snap.version, updatedAt: snap.updatedAt });
}

function handleSync_(ss, body) {
  const payload = body.payload;
  const check = validatePayload_(payload);
  if (!check.ok) return fail_('INVALID_REQUEST', check.message);

  const force = body.force === true;
  const baseVersion = (body.baseVersion === undefined || body.baseVersion === null) ? null : Number(body.baseVersion);
  const current = readSnapshot_(ss);
  const curVersion = current.state === 'OK' ? current.version : 0;

  if (!force) {
    if (current.state === 'CORRUPT') {
      return fail_('SERVER_CORRUPT', current.message);
    }
    if (baseVersion !== curVersion) {
      return respond_({ success: false, code: 'CONFLICT', currentVersion: curVersion,
        updatedAt: current.state === 'OK' ? current.updatedAt : null,
        message: 'Data cloud sudah berubah sejak sinkronisasi terakhir perangkat ini.' });
    }
    if (current.state === 'OK' && hasContent_(current.data) && !hasContent_(payload) && body.allowEmpty !== true) {
      return fail_('EMPTY_PAYLOAD', 'Ditolak: data yang dikirim kosong, sedangkan cloud berisi data. Gunakan Pull, atau timpa paksa secara sadar dari Pengaturan.');
    }
  }

  if (force && current.state !== 'EMPTY') backupToPrev_(ss);

  const now = nowStamp_();
  const newVersion = curVersion + 1;
  writeSnapshot_(ss, JSON.stringify(payload), newVersion, now);

  const mirrorErrors = [];
  MIRRORS.forEach(function (m) {
    try {
      mirrorSheet_(ss, m[0], Array.isArray(payload[m[1]]) ? payload[m[1]] : [], now);
    } catch (err) {
      mirrorErrors.push(m[0] + ': ' + String(err));
    }
  });

  appendLog_(ss, force ? 'syncAll(force)' : 'syncAll', 'versi ' + newVersion,
    mirrorErrors.length ? 'MIRROR_ERROR' : 'OK');

  return ok_({ code: 'OK', version: newVersion, updatedAt: now, mirrorErrors: mirrorErrors,
    message: 'Tersinkronisasi ke Google Sheets pada ' + now });
}

/* ------------------------------------------------------------------ */
/* SNAPSHOT                                                            */
/* ------------------------------------------------------------------ */

function readSnapshot_(ss) {
  const sheet = ss.getSheetByName('RawSnapshot');
  if (!sheet || sheet.getLastRow() < 2) return { state: 'EMPTY' };

  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues();
  var meta = null;
  const chunks = [];
  values.forEach(function (r) {
    const key = String(r[0]);
    if (key === META_KEY) {
      try { meta = JSON.parse(String(r[1])); } catch (err) { meta = null; }
    } else if (key === SNAP_KEY) {
      chunks.push({ idx: 0, text: String(r[1] === null ? '' : r[1]), at: String(r[2]) });
    } else if (key.indexOf(SNAP_KEY + '#') === 0) {
      chunks.push({ idx: parseInt(key.split('#')[1], 10) || 0, text: String(r[1] === null ? '' : r[1]), at: String(r[2]) });
    }
  });

  if (!chunks.length) return { state: 'EMPTY' };
  chunks.sort(function (a, b) { return a.idx - b.idx; });

  if (meta && meta.chunks && Number(meta.chunks) !== chunks.length) {
    return { state: 'CORRUPT', message: 'Snapshot cloud tidak lengkap (jumlah potongan tidak cocok). Cek sheet RawSnapshot dan RawSnapshotPrev.' };
  }

  const json = chunks.map(function (c) { return c.text; }).join('');
  if (!json) return { state: 'EMPTY' };

  var data;
  try {
    data = JSON.parse(json);
  } catch (err) {
    return { state: 'CORRUPT', message: 'Snapshot cloud tidak dapat dibaca (JSON rusak). Cek sheet RawSnapshot dan RawSnapshotPrev.' };
  }
  return {
    state: 'OK',
    data: data,
    version: meta ? (Number(meta.version) || 0) : 0,
    updatedAt: meta ? meta.updatedAt : chunks[0].at
  };
}

function writeSnapshot_(ss, json, version, now) {
  const sheet = ensureSheet_(ss, 'RawSnapshot');
  const chunks = [];
  for (var i = 0; i < json.length; i += CHUNK_SIZE) chunks.push(json.substring(i, i + CHUNK_SIZE));

  const rows = [[META_KEY, JSON.stringify({ version: version, updatedAt: now, chunks: chunks.length, chars: json.length }), now]];
  chunks.forEach(function (c, i) {
    rows.push([SNAP_KEY + '#' + pad4_(i + 1), c, now]);
  });

  ensureRows_(sheet, rows.length + 1);
  const range = sheet.getRange(2, 1, rows.length, 3);
  range.setNumberFormat('@');          // paksa teks agar potongan JSON tidak diubah menjadi angka/tanggal
  range.setValues(rows);

  const last = sheet.getLastRow();
  if (last > rows.length + 1) {          // hapus sisa potongan lama setelah data baru tertulis
    sheet.getRange(rows.length + 2, 1, last - (rows.length + 1), 3).clearContent();
  }
}

function backupToPrev_(ss) {
  const src = ss.getSheetByName('RawSnapshot');
  if (!src || src.getLastRow() < 2) return;
  const dst = ensureSheet_(ss, 'RawSnapshotPrev');
  const vals = src.getRange(2, 1, src.getLastRow() - 1, 3).getValues();
  if (dst.getLastRow() > 1) dst.getRange(2, 1, dst.getLastRow() - 1, 3).clearContent();
  ensureRows_(dst, vals.length + 1);
  const range = dst.getRange(2, 1, vals.length, 3);
  range.setNumberFormat('@');
  range.setValues(vals);
}

/* ------------------------------------------------------------------ */
/* SHEET RELASIONAL (cermin untuk dibaca manusia)                      */
/* ------------------------------------------------------------------ */

function mirrorSheet_(ss, sheetName, records, now) {
  const sheet = ensureSheet_(ss, sheetName);
  if (sheet.getLastRow() > 1) sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).clearContent();
  if (!records.length) return;
  const rows = records.map(function (item) {
    var text = JSON.stringify(item);
    if (text.length > 49000) {
      text = JSON.stringify({ id: item && item.id, catatan: 'Data terlalu panjang untuk satu sel; lihat sheet RawSnapshot.' });
    }
    return [item && item.id ? item.id : '', text, now];
  });
  ensureRows_(sheet, rows.length + 1);
  const range = sheet.getRange(2, 1, rows.length, 3);
  range.setNumberFormat('@');
  range.setValues(rows);
}

/* ------------------------------------------------------------------ */
/* UTILITAS                                                            */
/* ------------------------------------------------------------------ */

function getSS_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Script ini tidak terikat ke Spreadsheet. Buat dari Spreadsheet: Ekstensi > Apps Script.');
  return ss;
}

function ensureSheet_(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    if (name === 'RawSnapshot' || name === 'RawSnapshotPrev') sheet.appendRow(['Key', 'JsonData', 'UpdatedAt']);
    else if (name === 'ActivityLogs') sheet.appendRow(['ID', 'Timestamp', 'Action', 'Details', 'Status']);
    else sheet.appendRow(['ID', 'PayloadJSON', 'UpdatedAt']);
    sheet.getRange(1, 1, 1, sheet.getLastColumn()).setFontWeight('bold').setBackground('#173B70').setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function ensureRows_(sheet, neededRows) {
  const max = sheet.getMaxRows();
  if (max < neededRows) sheet.insertRowsAfter(max, neededRows - max);
}

function appendLog_(ss, action, details, status) {
  try {
    const sheet = ensureSheet_(ss, 'ActivityLogs');
    sheet.appendRow([Utilities.getUuid(), nowStamp_(), action, details, status]);
    const last = sheet.getLastRow();
    if (last > MAX_LOG_ROWS + 100) sheet.deleteRows(2, last - MAX_LOG_ROWS - 1);
  } catch (err) {
    // Log bersifat pelengkap; kegagalan mencatat log tidak boleh menggagalkan sinkronisasi.
  }
}

function validatePayload_(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return { ok: false, message: 'Payload harus berupa objek.' };
  if (!p.teacher || typeof p.teacher !== 'object') return { ok: false, message: 'Payload tidak memiliki profil guru (teacher).' };
  for (var i = 0; i < CONTENT_KEYS.length; i++) {
    const k = CONTENT_KEYS[i];
    if (p[k] !== undefined && !Array.isArray(p[k])) return { ok: false, message: 'Koleksi "' + k + '" harus berupa array.' };
  }
  if (JSON.stringify(p).length > MAX_PAYLOAD_CHARS) return { ok: false, message: 'Payload terlalu besar.' };
  return { ok: true };
}

function hasContent_(p) {
  if (!p) return false;
  return CONTENT_KEYS.some(function (k) { return Array.isArray(p[k]) && p[k].length > 0; });
}

function nowStamp_() {
  return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm:ssXXX");
}

function pad4_(n) {
  return ('0000' + n).slice(-4);
}

function ok_(obj) {
  obj.success = true;
  return respond_(obj);
}

function fail_(code, message) {
  return respond_({ success: false, code: code, message: message });
}

function respond_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}`;
