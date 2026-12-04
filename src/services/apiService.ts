/** Layanan komunikasi dengan Google Apps Script. */
import type { CloudCode, CloudResponse, WorkspaceDatabase } from '../types';

// Kegagalan menghubungi server (belum ada jawaban dari skrip): layak dicoba ulang dengan URL bawaan.
// Jawaban JSON dari server (mis. kata sandi salah, terkunci) TIDAK termasuk.
export const isConnectionFailure = (code: string): boolean =>
  code === 'NETWORK' || code === 'TIMEOUT' || code === 'INVALID_RESPONSE' || code === 'NOT_CONFIGURED';

export class MotoTeachApiService {
  // Semua operasi data memakai POST (token berada di isi permintaan, bukan di URL).
  private async post(url: string, body: Record<string, unknown>, timeoutMs: number): Promise<CloudResponse> {
    if (!url || !url.trim()) {
      return { success: false, code: 'NOT_CONFIGURED', message: 'URL Google Apps Script belum diisi.' };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url.trim(), {
        method: 'POST',
        mode: 'cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await res.text();
      let json: any;
      try {
        json = JSON.parse(text);
      } catch {
        return {
          success: false,
          code: 'INVALID_RESPONSE',
          message: `Respons server bukan JSON (HTTP ${res.status}). Pastikan deployment Web App diatur "Siapa saja (Anyone)" dan sudah dideploy sebagai versi baru.`,
        };
      }
      return this.normalize(json);
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return {
          success: false,
          code: 'TIMEOUT',
          message: `Koneksi ke Google Apps Script timeout (>${Math.round(timeoutMs / 1000)} detik).`,
        };
      }
      return {
        success: false,
        code: 'NETWORK',
        message: 'Tidak dapat menghubungi Google Apps Script. Periksa koneksi internet dan URL Web App (akses harus "Siapa saja").',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  private normalize(json: any): CloudResponse {
    const message = String(json?.message || '');
    let code: CloudCode | undefined = json?.code;
    if (!code) {
      // Kompatibilitas dengan backend versi lama yang belum mengirim "code"
      if (json?.success) code = 'OK';
      else if (/autentikasi gagal|token/i.test(message)) code = 'AUTH_FAILED';
      else if (/masih kosong/i.test(message)) code = 'EMPTY';
      else code = 'SERVER_ERROR';
    }
    return {
      success: !!json?.success,
      code,
      message,
      data: json?.data,
      version: typeof json?.version === 'number' ? json.version : undefined,
      updatedAt: json?.updatedAt,
      currentVersion: typeof json?.currentVersion === 'number' ? json.currentVersion : undefined,
      token: typeof json?.token === 'string' ? json.token : undefined,
      expiresAt: typeof json?.expiresAt === 'number' ? json.expiresAt : undefined,
      email: typeof json?.email === 'string' ? json.email : undefined,
    };
  }

  async login(url: string, email: string, password: string): Promise<CloudResponse> {
    return this.post(url, { action: 'login', email, password }, 30000);
  }

  async logout(url: string, token: string): Promise<CloudResponse> {
    return this.post(url, { action: 'logout', token }, 10000);
  }

  async changePassword(url: string, token: string, oldPassword: string, newPassword: string): Promise<CloudResponse> {
    return this.post(url, { action: 'changePassword', token, oldPassword, newPassword }, 30000);
  }

  async testConnection(url: string, token?: string): Promise<{ ok: boolean; message: string; latencyMs: number }> {
    if (!url || !url.trim()) {
      return { ok: false, message: 'URL Google Apps Script belum diisi.', latencyMs: 0 };
    }
    const start = performance.now();
    const elapsed = () => Math.round(performance.now() - start);
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      const target = `${url.trim()}${url.includes('?') ? '&' : '?'}action=health&_ts=${Date.now()}`;
      const res = await fetch(target, { method: 'GET', mode: 'cors', signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) {
        return { ok: false, message: `Server merespons status HTTP ${res.status}`, latencyMs: elapsed() };
      }
      let json: any;
      try {
        json = JSON.parse(await res.text());
      } catch {
        return {
          ok: false,
          message: 'Respons bukan JSON. Pastikan deployment Web App diatur "Siapa saja (Anyone)" dan sudah dideploy sebagai versi baru.',
          latencyMs: elapsed(),
        };
      }
      if (!json?.success) {
        return { ok: false, message: json?.message || 'Respons API tidak valid', latencyMs: elapsed() };
      }
    } catch (err: any) {
      return {
        ok: false,
        message:
          err?.name === 'AbortError'
            ? 'Koneksi timeout (>10 detik). Periksa jaringan atau deployment Apps Script.'
            : 'Gagal menghubungi Apps Script (Pastikan akses deployment diatur ke "Anyone" / "Siapa saja").',
        latencyMs: elapsed(),
      };
    }
    if (!token || !token.trim()) {
      return {
        ok: false,
        message: 'Server terjangkau, tetapi Anda belum memiliki sesi login yang valid. Silakan login ulang.',
        latencyMs: elapsed(),
      };
    }
    const verify = await this.post(url, { action: 'verify', token: token.trim() }, 15000);
    if (verify.success) {
      return { ok: true, message: verify.message || 'Terhubung dan sesi login valid', latencyMs: elapsed() };
    }
    return { ok: false, message: verify.message || 'Verifikasi sesi gagal', latencyMs: elapsed() };
  }

  async pullDatabase(url: string, token?: string): Promise<CloudResponse> {
    const body = { action: 'pullAll', token: token || '' };
    let res = await this.post(url, body, 20000);
    if (!res.success && (res.code === 'NETWORK' || res.code === 'TIMEOUT')) {
      await new Promise((r) => setTimeout(r, 1000));
      res = await this.post(url, body, 20000);
    }
    if (res.success && res.code === 'OK' && !res.data) {
      return { success: false, code: 'INVALID_RESPONSE', message: 'Server tidak mengirim data database.' };
    }
    return res;
  }

  async pushDatabase(
    url: string,
    db: WorkspaceDatabase,
    token: string | undefined,
    baseVersion: number | null,
    opts: { force?: boolean; allowEmpty?: boolean } = {}
  ): Promise<CloudResponse> {
    if (!url) {
      return { success: false, code: 'NOT_CONFIGURED', message: 'Tersimpan lokal (Cloud belum dikonfigurasi)' };
    }
    return this.post(
      url,
      {
        action: 'syncAll',
        token: token || '',
        payload: db,
        baseVersion,
        force: opts.force === true,
        allowEmpty: opts.allowEmpty === true,
        timestamp: new Date().toISOString(),
      },
      30000
    );
  }
}

export const apiService = new MotoTeachApiService();
