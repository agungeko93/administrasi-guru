import { describe, expect, it } from 'vitest';
import { clampNumber, usageText } from './format';

describe('clampNumber', () => {
  it('membatasi nilai ke rentang', () => {
    expect(clampNumber('150', 0, 100)).toBe(100);
    expect(clampNumber(-5, 0, 100)).toBe(0);
    expect(clampNumber('87.5', 0, 100)).toBe(87.5);
  });
  it('masukan kosong atau bukan angka menjadi batas bawah', () => {
    expect(clampNumber('', 0, 100)).toBe(0);
    expect(clampNumber('abc', 10, 100)).toBe(10);
    expect(clampNumber(NaN, 0, 100)).toBe(0);
  });
});

describe('usageText', () => {
  it('hanya memuat bagian yang jumlahnya lebih dari nol', () => {
    expect(usageText([[0, 'a'], [2, 'jurnal'], [1, 'asesmen']])).toBe('2 jurnal, 1 asesmen');
  });
  it('kosong bila semua nol', () => {
    expect(usageText([[0, 'a'], [0, 'b']])).toBe('');
  });
});
