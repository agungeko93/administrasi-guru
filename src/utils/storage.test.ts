import { beforeEach, describe, expect, it } from 'vitest';
import { APP_CONFIG } from '../config/appConfig';
import { createDemoDatabase } from '../data/demoData';
import {
  CORRUPT_BACKUP_KEY, loadLocalDatabase, readStoredFlag, readStoredNumber, readUrlOverride, writeStored,
} from './storage';
import { hasUserData } from './workspace';

let store: Map<string, string>;
let failKeys: Set<string>;

beforeEach(() => {
  store = new Map();
  failKeys = new Set();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (store.has(k) ? (store.get(k) as string) : null),
    setItem: (k: string, v: string) => {
      if (failKeys.has(k)) throw new Error('QuotaExceededError');
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };
});

describe('loadLocalDatabase', () => {
  it('belum ada data: database kosong, bukan pemulihan', () => {
    const r = loadLocalDatabase();
    expect(r.recovered).toBe(false);
    expect(hasUserData(r.db)).toBe(false);
  });

  it('data valid dimuat apa adanya', () => {
    store.set(APP_CONFIG.storageKey, JSON.stringify(createDemoDatabase()));
    const r = loadLocalDatabase();
    expect(r.recovered).toBe(false);
    expect(r.db.students).toHaveLength(8);
  });

  it('JSON rusak: salinan mentah diamankan sebelum database kosong dipakai', () => {
    store.set(APP_CONFIG.storageKey, '{rusak');
    const r = loadLocalDatabase();
    expect(r.recovered).toBe(true);
    expect(r.backedUp).toBe(true);
    expect(store.get(CORRUPT_BACKUP_KEY)).toBe('{rusak');
    expect(hasUserData(r.db)).toBe(false);
  });

  it('JSON valid tetapi bukan struktur database juga diperlakukan sebagai rusak', () => {
    store.set(APP_CONFIG.storageKey, JSON.stringify({ foo: 1 }));
    const r = loadLocalDatabase();
    expect(r.recovered).toBe(true);
    expect(store.get(CORRUPT_BACKUP_KEY)).toBe('{"foo":1}');
  });

  it('penyimpanan penuh saat mengamankan salinan: tetap dilaporkan (backedUp=false)', () => {
    store.set(APP_CONFIG.storageKey, '{rusak');
    failKeys.add(CORRUPT_BACKUP_KEY);
    const r = loadLocalDatabase();
    expect(r.recovered).toBe(true);
    expect(r.backedUp).toBe(false);
  });
});

describe('pembaca metadata lokal', () => {
  it('readUrlOverride hanya menerima URL https', () => {
    store.set(APP_CONFIG.urlOverrideKey, 'http://contoh.test/exec');
    expect(readUrlOverride()).toBe('');
    store.set(APP_CONFIG.urlOverrideKey, '  https://script.google.com/macros/s/abc/exec  ');
    expect(readUrlOverride()).toBe('https://script.google.com/macros/s/abc/exec');
    store.delete(APP_CONFIG.urlOverrideKey);
    expect(readUrlOverride()).toBe('');
  });

  it('readStoredNumber dan readStoredFlag', () => {
    store.set('n', '12');
    expect(readStoredNumber('n')).toBe(12);
    store.set('n', '');
    expect(readStoredNumber('n')).toBeNull();
    store.set('n', 'abc');
    expect(readStoredNumber('n')).toBeNull();
    expect(readStoredNumber('tidak-ada')).toBeNull();
    store.set('f', '1');
    expect(readStoredFlag('f')).toBe(true);
    store.set('f', '0');
    expect(readStoredFlag('f')).toBe(false);
  });

  it('writeStored menulis, menghapus (null), dan tidak melempar saat penyimpanan penuh', () => {
    writeStored('k', 'v');
    expect(store.get('k')).toBe('v');
    writeStored('k', null);
    expect(store.has('k')).toBe(false);
    failKeys.add('k2');
    expect(() => writeStored('k2', 'v')).not.toThrow();
  });
});
