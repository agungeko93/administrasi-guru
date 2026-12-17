import { describe, expect, it } from 'vitest';
import { DATA_COLLECTIONS } from '../utils/workspace';
import { APPS_SCRIPT_CODE_BUNDLE } from './appsScriptCode';

// Daftar koleksi di backend (CONTENT_KEYS) harus selalu sama dengan DATA_COLLECTIONS di aplikasi.
// Kalau tidak, data pada koleksi baru tidak dihitung sebagai "berisi data" oleh server.
describe('kode Apps Script', () => {
  const block = /const CONTENT_KEYS = \[([\s\S]*?)\];/.exec(APPS_SCRIPT_CODE_BUNDLE);

  it('CONTENT_KEYS memuat tepat semua koleksi data aplikasi', () => {
    expect(block).not.toBeNull();
    const keys = (block as RegExpExecArray)[1].match(/'([A-Za-z0-9]+)'/g)!.map((k) => k.slice(1, -1));
    expect([...keys].sort()).toEqual([...DATA_COLLECTIONS].sort());
  });

  it('sheet K3Sessions dan LogbookEntries dibuat dan dicerminkan', () => {
    expect(APPS_SCRIPT_CODE_BUNDLE).toContain("'K3Sessions'");
    expect(APPS_SCRIPT_CODE_BUNDLE).toContain("'LogbookEntries'");
    expect(APPS_SCRIPT_CODE_BUNDLE).toContain("['K3Sessions', 'k3Sessions']");
    expect(APPS_SCRIPT_CODE_BUNDLE).toContain("['LogbookEntries', 'logbookEntries']");
  });
});
