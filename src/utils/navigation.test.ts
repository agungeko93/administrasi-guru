import { describe, expect, it } from 'vitest';
import { DEFAULT_PAGE, hashForPage, navigateToPage, PAGE_IDS, pageFromHash, subscribeToPage } from './navigation';
import type { HashWindow } from './navigation';

// Tiruan peramban: riwayat berisi hash; mengubah hash menambah entri, back() memundurkan.
const fakeBrowser = (initialHash = '') => {
  const history: string[] = [initialHash];
  let index = 0;
  const listeners: Record<string, Array<() => void>> = {};
  const emit = (type: string) => (listeners[type] || []).slice().forEach((l) => l());
  const win: HashWindow = {
    location: {
      get hash() {
        return history[index];
      },
      set hash(v: string) {
        if (history[index] === v) return;
        history.splice(index + 1);
        history.push(v);
        index++;
        emit('hashchange');
      },
    } as { hash: string },
    addEventListener: (t, l) => {
      (listeners[t] = listeners[t] || []).push(l);
    },
    removeEventListener: (t, l) => {
      listeners[t] = (listeners[t] || []).filter((x) => x !== l);
    },
  };
  return {
    win,
    back: () => {
      if (index > 0) {
        index--;
        emit('popstate');
        emit('hashchange');
      }
    },
    forward: () => {
      if (index < history.length - 1) {
        index++;
        emit('popstate');
        emit('hashchange');
      }
    },
    entries: () => history.length,
  };
};

describe('pageFromHash', () => {
  it('membaca halaman dari hash, dengan atau tanpa garis miring', () => {
    expect(pageFromHash('#/kelas_siswa')).toBe('kelas_siswa');
    expect(pageFromHash('#cp')).toBe('cp');
    expect(pageFromHash('#/pengaturan?x=1')).toBe('pengaturan');
  });
  it('hash kosong atau tidak dikenal menjadi Dashboard', () => {
    expect(pageFromHash('')).toBe(DEFAULT_PAGE);
    expect(pageFromHash('#')).toBe(DEFAULT_PAGE);
    expect(pageFromHash('#/tidak_ada')).toBe(DEFAULT_PAGE);
    expect(pageFromHash('#/<script>')).toBe(DEFAULT_PAGE);
  });
  it('id halaman yang memuat angka (k3) dikenali', () => {
    expect(pageFromHash('#/k3')).toBe('k3');
    expect(pageFromHash('k3')).toBe('dashboard'); // tanpa # tetap dianggap tidak valid
  });
  it('setiap halaman dapat dibolak-balik antara hash dan id', () => {
    expect(PAGE_IDS).toHaveLength(21);
    PAGE_IDS.forEach((id) => expect(pageFromHash(hashForPage(id))).toBe(id));
  });
});

describe('navigasi dan tombol kembali', () => {
  it('berpindah halaman menambah riwayat, dan tombol kembali membuka halaman sebelumnya', () => {
    const b = fakeBrowser();
    let page = pageFromHash(b.win.location.hash);
    subscribeToPage(b.win, (p) => (page = p));
    expect(page).toBe('dashboard');

    navigateToPage(b.win, 'cp');
    navigateToPage(b.win, 'tp');
    expect(page).toBe('tp');

    b.back();
    expect(page).toBe('cp');
    b.back();
    expect(page).toBe('dashboard');
    b.forward();
    expect(page).toBe('cp');
  });

  it('refresh: halaman awal dibaca dari alamat, bukan selalu Dashboard', () => {
    const b = fakeBrowser();
    navigateToPage(b.win, 'asesmen');
    // "refresh" = state React dibuat ulang dari hash yang sama
    expect(pageFromHash(b.win.location.hash)).toBe('asesmen');
  });

  it('pindah ke halaman yang sedang dibuka tidak menambah riwayat', () => {
    const b = fakeBrowser();
    navigateToPage(b.win, 'jurnal');
    const n = b.entries();
    expect(navigateToPage(b.win, 'jurnal')).toBe(false);
    expect(b.entries()).toBe(n);
    // Dashboard dari hash kosong juga dianggap sudah di sana
    const c = fakeBrowser();
    expect(navigateToPage(c.win, 'dashboard')).toBe(false);
  });

  it('berhenti berlangganan: perubahan hash tidak lagi diteruskan', () => {
    const b = fakeBrowser();
    let panggilan = 0;
    const stop = subscribeToPage(b.win, () => panggilan++);
    navigateToPage(b.win, 'cp');
    expect(panggilan).toBe(1);
    stop();
    navigateToPage(b.win, 'tp');
    expect(panggilan).toBe(1);
  });
});
