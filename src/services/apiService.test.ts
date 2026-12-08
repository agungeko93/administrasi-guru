import { afterEach, describe, expect, it } from 'vitest';
import { createEmptyDatabase } from '../data/defaults';
import { apiService, isConnectionFailure } from './apiService';

type Call = { url: string; init: any };
let calls: Call[] = [];
const realFetch = (globalThis as any).fetch;

const respond = (obj: unknown, status = 200) => ({ ok: status < 400, status, text: async () => JSON.stringify(obj) });
const mockFetch = (handler: (url: string, init: any, n: number) => any) => {
  calls = [];
  (globalThis as any).fetch = async (url: string, init: any) => {
    calls.push({ url, init });
    return handler(url, init, calls.length);
  };
};
afterEach(() => {
  (globalThis as any).fetch = realFetch;
});

const URL_EXEC = 'https://script.google.com/macros/s/abc/exec';

describe('login dan kode respons', () => {
  it('login berhasil membawa token sesi; kata sandi dikirim di isi permintaan POST, bukan di URL', async () => {
    mockFetch(() => respond({ success: true, code: 'OK', token: 't'.repeat(40), expiresAt: 123, email: 'guru@smk.sch.id' }));
    const res = await apiService.login(URL_EXEC, 'guru@smk.sch.id', 'rahasia-123');
    expect(res.success).toBe(true);
    expect(res.token).toBe('t'.repeat(40));
    expect(res.expiresAt).toBe(123);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(URL_EXEC);
    expect(calls[0].init.method).toBe('POST');
    const body = JSON.parse(calls[0].init.body);
    expect(body.action).toBe('login');
    expect(body.password).toBe('rahasia-123');
    expect(calls[0].url).not.toContain('rahasia');
  });

  it('jawaban server (kata sandi salah) bukan kegagalan koneksi', async () => {
    mockFetch(() => respond({ success: false, code: 'LOGIN_FAILED', message: 'Email atau kata sandi salah.' }));
    const res = await apiService.login(URL_EXEC, 'a@b.c', 'x');
    expect(res.success).toBe(false);
    expect(res.code).toBe('LOGIN_FAILED');
    expect(isConnectionFailure(res.code)).toBe(false);
  });

  it('respons bukan JSON menjadi INVALID_RESPONSE (layak dicoba ulang dengan URL bawaan)', async () => {
    mockFetch(() => ({ ok: true, status: 200, text: async () => '<html>404</html>' }));
    const res = await apiService.login(URL_EXEC, 'a@b.c', 'x');
    expect(res.code).toBe('INVALID_RESPONSE');
    expect(isConnectionFailure(res.code)).toBe(true);
  });

  it('gagal jaringan menjadi NETWORK, dan timeout menjadi TIMEOUT', async () => {
    mockFetch(() => {
      throw new TypeError('Failed to fetch');
    });
    expect((await apiService.login(URL_EXEC, 'a@b.c', 'x')).code).toBe('NETWORK');
    mockFetch(() => {
      const e = new Error('aborted');
      e.name = 'AbortError';
      throw e;
    });
    expect((await apiService.login(URL_EXEC, 'a@b.c', 'x')).code).toBe('TIMEOUT');
  });

  it('URL kosong: NOT_CONFIGURED tanpa memanggil jaringan', async () => {
    mockFetch(() => respond({ success: true }));
    const res = await apiService.login('  ', 'a@b.c', 'x');
    expect(res.code).toBe('NOT_CONFIGURED');
    expect(calls).toHaveLength(0);
  });

  it('kompatibel dengan backend lama yang belum mengirim "code"', async () => {
    mockFetch(() => respond({ success: false, message: 'Autentikasi gagal: token salah' }));
    expect((await apiService.login(URL_EXEC, 'a', 'b')).code).toBe('AUTH_FAILED');
    mockFetch(() => respond({ success: true }));
    expect((await apiService.login(URL_EXEC, 'a', 'b')).code).toBe('OK');
    mockFetch(() => respond({ success: false, message: 'Database masih kosong' }));
    expect((await apiService.login(URL_EXEC, 'a', 'b')).code).toBe('EMPTY');
  });

  it('versi hanya diterima bila berupa angka', async () => {
    mockFetch(() => respond({ success: true, code: 'OK', version: '3' }));
    expect((await apiService.login(URL_EXEC, 'a', 'b')).version).toBeUndefined();
    mockFetch(() => respond({ success: true, code: 'OK', version: 3 }));
    expect((await apiService.login(URL_EXEC, 'a', 'b')).version).toBe(3);
  });
});

describe('pushDatabase', () => {
  it('mengirim token, versi dasar, dan penanda force/allowEmpty di isi permintaan (bukan di URL)', async () => {
    mockFetch(() => respond({ success: true, code: 'OK', version: 6 }));
    const res = await apiService.pushDatabase(URL_EXEC, createEmptyDatabase(), 'token-rahasia', 5, { force: true });
    expect(res.version).toBe(6);
    expect(calls[0].url).toBe(URL_EXEC);
    const body = JSON.parse(calls[0].init.body);
    expect(body.action).toBe('syncAll');
    expect(body.token).toBe('token-rahasia');
    expect(body.baseVersion).toBe(5);
    expect(body.force).toBe(true);
    expect(body.allowEmpty).toBe(false);
    expect(body.payload.teacher).toBeDefined();
  });

  it('tanpa URL: tidak memanggil jaringan dan menyatakan data tersimpan lokal', async () => {
    mockFetch(() => respond({ success: true }));
    const res = await apiService.pushDatabase('', createEmptyDatabase(), 'x', null);
    expect(res.code).toBe('NOT_CONFIGURED');
    expect(res.message).toContain('Tersimpan lokal');
    expect(calls).toHaveLength(0);
  });

  it('konflik versi dari server diteruskan apa adanya (tidak dianggap berhasil)', async () => {
    mockFetch(() => respond({ success: false, code: 'CONFLICT', currentVersion: 9, message: 'Data cloud sudah berubah' }));
    const res = await apiService.pushDatabase(URL_EXEC, createEmptyDatabase(), 't', 5);
    expect(res.success).toBe(false);
    expect(res.code).toBe('CONFLICT');
    expect(res.currentVersion).toBe(9);
  });
});

describe('pullDatabase', () => {
  it('mencoba ulang sekali bila jaringan gagal, lalu menerima jawaban "cloud kosong"', async () => {
    mockFetch((_u, _i, n) => {
      if (n === 1) throw new TypeError('Failed to fetch');
      return respond({ success: true, code: 'EMPTY', version: 0 });
    });
    const res = await apiService.pullDatabase(URL_EXEC, 'tok');
    expect(res.code).toBe('EMPTY');
    expect(calls).toHaveLength(2);
  });

  it('kegagalan jaringan tidak pernah dianggap "cloud kosong"', async () => {
    mockFetch(() => {
      throw new TypeError('Failed to fetch');
    });
    const res = await apiService.pullDatabase(URL_EXEC, 'tok');
    expect(res.success).toBe(false);
    expect(res.code).toBe('NETWORK');
    expect(calls).toHaveLength(2);
  });

  it('jawaban OK tanpa data dianggap respons tidak valid', async () => {
    mockFetch(() => respond({ success: true, code: 'OK' }));
    const res = await apiService.pullDatabase(URL_EXEC, 'tok');
    expect(res.success).toBe(false);
    expect(res.code).toBe('INVALID_RESPONSE');
  });

  it('data dan versi dari server dibaca dengan benar', async () => {
    mockFetch(() => respond({ success: true, code: 'OK', data: { teacher: {} }, version: 4, updatedAt: '2026-12-07T10:00:00+07:00' }));
    const res = await apiService.pullDatabase(URL_EXEC, 'tok');
    expect(res.success).toBe(true);
    expect(res.version).toBe(4);
    expect(res.data).toEqual({ teacher: {} });
    expect(JSON.parse(calls[0].init.body).action).toBe('pullAll');
  });
});

describe('testConnection', () => {
  it('URL kosong ditolak dengan pesan jelas', async () => {
    const r = await apiService.testConnection('');
    expect(r.ok).toBe(false);
    expect(r.message).toContain('belum diisi');
  });

  it('server terjangkau tetapi tanpa sesi login: dinyatakan belum valid', async () => {
    mockFetch(() => respond({ success: true, code: 'OK' }));
    const r = await apiService.testConnection(URL_EXEC);
    expect(r.ok).toBe(false);
    expect(r.message).toContain('belum memiliki sesi');
    expect(calls[0].url).toContain('action=health');
  });

  it('dengan token valid: terhubung dan sesi diverifikasi lewat POST', async () => {
    mockFetch((url) => (url.includes('action=health') ? respond({ success: true }) : respond({ success: true, code: 'OK', message: 'Sesi login valid.' })));
    const r = await apiService.testConnection(URL_EXEC, 'tok');
    expect(r.ok).toBe(true);
    expect(JSON.parse(calls[1].init.body).action).toBe('verify');
    expect(calls[1].url).not.toContain('tok');
  });
});
