import { describe, expect, it } from 'vitest';
import { calendarDateISO, currentMonthISO, formatTanggalID, todayISO } from './date';

describe('calendarDateISO (zona waktu Asia/Jakarta)', () => {
  it('memakai tanggal WIB, bukan UTC: 18.30 UTC sudah hari berikutnya di Jakarta', () => {
    const d = new Date('2026-12-06T18:30:00Z'); // 01.30 WIB tanggal 7 Desember
    expect(calendarDateISO(d)).toBe('2026-12-07');
    // perilaku lama (salah) yang diperbaiki di Fase 3a:
    expect(d.toISOString().split('T')[0]).toBe('2026-12-06');
  });

  it('batas hari: 16.59.59 UTC masih hari yang sama, 17.00.00 UTC sudah hari berikutnya', () => {
    expect(calendarDateISO(new Date('2026-12-07T16:59:59Z'))).toBe('2026-12-07');
    expect(calendarDateISO(new Date('2026-12-07T17:00:00Z'))).toBe('2026-12-08');
  });

  it('siang hari WIB tetap tanggal yang sama', () => {
    expect(calendarDateISO(new Date('2026-07-13T05:00:00Z'))).toBe('2026-07-13');
  });

  it('pergantian tahun dihitung menurut WIB', () => {
    expect(calendarDateISO(new Date('2026-12-31T17:00:00Z'))).toBe('2027-01-01');
  });

  it('selalu berformat YYYY-MM-DD', () => {
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('currentMonthISO dan formatTanggalID', () => {
  it('bulan berjalan = awalan tanggal hari ini', () => {
    expect(currentMonthISO()).toBe(todayISO().slice(0, 7));
    expect(currentMonthISO()).toMatch(/^\d{4}-\d{2}$/);
  });

  it('tanggal cetak berbahasa Indonesia menurut WIB', () => {
    expect(formatTanggalID(new Date('2026-12-03T05:00:00Z'))).toBe('3 Desember 2026');
    // 18.00 UTC tanggal 2 Desember = 01.00 WIB tanggal 3 Desember
    expect(formatTanggalID(new Date('2026-12-02T18:00:00Z'))).toBe('3 Desember 2026');
  });
});
