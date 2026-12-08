import { describe, expect, it } from 'vitest';
import { emptyKkForm, kktpFor, kktpPresetFor, kktpToForm, KKTP_PRESET_2026, normalizeMapelName, parseKktpForm } from './kktp';
import type { Subject } from '../types';

describe('parseKktpForm', () => {
  it('menerima KKM dan TKM yang valid dan melewati tingkat yang kosong', () => {
    const f = emptyKkForm();
    f.XI = { kkm: '78', tkm: '80' };
    const r = parseKktpForm(f);
    expect(r.error).toBe('');
    expect(r.data).toEqual({ XI: { kkm: 78, tkm: 80 } });
  });

  it('menolak TKM yang lebih rendah dari KKM', () => {
    const f = emptyKkForm();
    f.XII = { kkm: '85', tkm: '80' };
    const r = parseKktpForm(f);
    expect(r.error).toContain('Kelas XII');
    expect(r.error).toContain('tidak boleh lebih rendah');
    expect(r.data).toEqual({});
  });

  it('menolak angka di luar 0-100 dan teks bukan angka', () => {
    const a = emptyKkForm();
    a.X = { kkm: '120', tkm: '' };
    expect(parseKktpForm(a).error).toContain('0-100');
    const b = emptyKkForm();
    b.X = { kkm: 'abc', tkm: '' };
    expect(parseKktpForm(b).error).toContain('0-100');
    const c = emptyKkForm();
    c.X = { kkm: '-1', tkm: '' };
    expect(parseKktpForm(c).error).toContain('0-100');
  });

  it('boleh mengisi hanya salah satu (KKM atau TKM) dan menerima koma desimal', () => {
    const f = emptyKkForm();
    f.X = { kkm: '', tkm: '80' };
    f.XI = { kkm: '77,5', tkm: '' };
    const r = parseKktpForm(f);
    expect(r.error).toBe('');
    expect(r.data.X).toEqual({ kkm: null, tkm: 80 });
    expect(r.data.XI).toEqual({ kkm: 77.5, tkm: null });
  });
});

describe('kktpToForm', () => {
  it('menjadi isian teks dan dapat dibaca kembali tanpa berubah', () => {
    const values = { XI: { kkm: 78, tkm: 80 }, XII: { kkm: 80, tkm: 85 } };
    const form = kktpToForm(values);
    expect(form.XI).toEqual({ kkm: '78', tkm: '80' });
    expect(form.X).toEqual({ kkm: '', tkm: '' });
    expect(parseKktpForm(form).data).toEqual(values);
  });
});

describe('acuan formulir KKTP 2026', () => {
  it('nilai sesuai formulir kesepakatan 15 Juni 2026', () => {
    expect(kktpPresetFor('Dasar-Dasar Teknik Otomotif')?.values).toEqual({ X: { kkm: 75, tkm: 80 } });
    expect(kktpPresetFor('Teknik Sepeda Motor')?.values).toEqual({ XI: { kkm: 78, tkm: 80 }, XII: { kkm: 80, tkm: 85 } });
    expect(kktpPresetFor('Mata Pelajaran Pilihan')?.values).toEqual({ XI: { kkm: 78, tkm: 80 }, XII: { kkm: 80, tkm: 85 } });
  });

  it('pencocokan nama tidak peka huruf besar/kecil, tanda hubung, dan spasi ganda', () => {
    expect(kktpPresetFor('Dasar – Dasar Teknik Otomotif')).not.toBeNull();
    expect(kktpPresetFor('  dasar   dasar teknik OTOMOTIF ')).not.toBeNull();
    expect(kktpPresetFor('Perawatan dan Perbaikan Engine Sepeda Motor')).toBeNull();
  });

  it('semua kunci acuan sudah dalam bentuk ternormalisasi dan TKM tidak di bawah KKM', () => {
    KKTP_PRESET_2026.forEach((p) => {
      expect(normalizeMapelName(p.key)).toBe(p.key);
      Object.values(p.values).forEach((r) => {
        expect(r.tkm as number).toBeGreaterThan((r.kkm as number) - 1);
      });
    });
  });
});

describe('kktpFor', () => {
  const sub = { kktpTingkat: { XI: { kkm: 78, tkm: 80 } } } as unknown as Subject;
  it('mengambil acuan sesuai tingkat, atau null bila tidak ada', () => {
    expect(kktpFor(sub, 'XI')?.kkm).toBe(78);
    expect(kktpFor(sub, 'X')).toBeNull();
    expect(kktpFor(undefined, 'XI')).toBeNull();
    expect(kktpFor(sub, undefined)).toBeNull();
  });
});
