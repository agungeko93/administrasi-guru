import { describe, expect, it } from 'vitest';
import type { LogbookEntry } from '../types';
import {
  buildLogbookEntry, filterLogbook, formatDuration, isSafeHttpsLink, isValidCalendarDate, logbookParticipants,
  logbookStudentSummary, normalizeLogbookEntries, parsePhotoLinks, upsertLogbookEntry, validateLogbookInput,
} from './logbook';
import type { LogbookInput } from './logbook';

const input = (over: Partial<LogbookInput> = {}): LogbookInput => ({
  tanggal: '2026-08-10', classId: 'c1', jenis: 'Individu', namaKelompok: '', studentIds: ['a'], jobsheetId: '', materi: '',
  pekerjaan: 'Menyetel celah katup', durasiMenit: '90', hasil: 'Selesai sesuai standar', catatanGuru: '', fotoText: '', ...over,
});

const entry = (over: Partial<LogbookEntry> = {}): LogbookEntry => ({
  id: 'e1', tanggal: '2026-08-10', classId: 'c1', jenis: 'Individu', namaKelompok: '', studentIds: ['a'], jobsheetId: '', materi: '',
  pekerjaan: 'x', durasiMenit: 90, hasil: 'Selesai sesuai standar', catatanGuru: '', fotoLinks: [], updatedAt: '2026-08-10T01:00:00.000Z', ...over,
});

describe('formatDuration', () => {
  it('menulis jam dan menit dengan wajar', () => {
    expect(formatDuration(45)).toBe('45 menit');
    expect(formatDuration(60)).toBe('1 jam');
    expect(formatDuration(135)).toBe('2 jam 15 menit');
    expect(formatDuration(0)).toBe('-');
    expect(formatDuration(-5)).toBe('-');
    expect(formatDuration(NaN)).toBe('-');
  });
});

describe('isValidCalendarDate', () => {
  it('menolak tanggal yang tidak ada', () => {
    expect(isValidCalendarDate('2026-08-10')).toBe(true);
    expect(isValidCalendarDate('2028-02-29')).toBe(true);
    expect(isValidCalendarDate('2026-02-29')).toBe(false);
    expect(isValidCalendarDate('2026-02-31')).toBe(false);
    expect(isValidCalendarDate('2026-13-01')).toBe(false);
    expect(isValidCalendarDate('10-08-2026')).toBe(false);
    expect(isValidCalendarDate('')).toBe(false);
  });
});

describe('tautan dokumentasi', () => {
  it('hanya https yang sah yang diterima', () => {
    expect(isSafeHttpsLink('https://drive.google.com/file/d/abc/view')).toBe(true);
    expect(isSafeHttpsLink('http://drive.google.com/x')).toBe(false);
    expect(isSafeHttpsLink('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpsLink('data:text/html;base64,AAAA')).toBe(false);
    expect(isSafeHttpsLink('https://user:pw@example.com/x')).toBe(false);
    expect(isSafeHttpsLink('https://')).toBe(false);
    expect(isSafeHttpsLink('drive.google.com/x')).toBe(false);
    expect(isSafeHttpsLink('https://a.com/' + 'x'.repeat(600))).toBe(false);
  });

  it('parsePhotoLinks memisah per baris/koma, membuang duplikat, dan melaporkan yang ditolak', () => {
    const r = parsePhotoLinks('https://a.com/1\nhttps://a.com/1, https://b.com/2\n  \nhttp://c.com/3  javascript:x');
    expect(r.links).toEqual(['https://a.com/1', 'https://b.com/2']);
    expect(r.invalid).toEqual(['http://c.com/3', 'javascript:x']);
    expect(parsePhotoLinks('')).toEqual({ links: [], invalid: [] });
  });
});

describe('validateLogbookInput', () => {
  it('isian sah lolos', () => {
    expect(validateLogbookInput(input())).toBe('');
    expect(validateLogbookInput(input({ jenis: 'Kelompok', namaKelompok: 'K1', studentIds: ['a', 'b'] }))).toBe('');
  });

  it('menolak isian yang salah dengan pesan yang jelas', () => {
    expect(validateLogbookInput(input({ classId: '' }))).toMatch(/kelas/i);
    expect(validateLogbookInput(input({ tanggal: '2026-02-31' }))).toMatch(/Tanggal/);
    expect(validateLogbookInput(input({ studentIds: [] }))).toMatch(/satu peserta didik/);
    expect(validateLogbookInput(input({ studentIds: ['a', 'b'] }))).toMatch(/satu peserta didik/);
    expect(validateLogbookInput(input({ jenis: 'Kelompok', namaKelompok: '  ', studentIds: ['a', 'b'] }))).toMatch(/Nama kelompok/);
    expect(validateLogbookInput(input({ jenis: 'Kelompok', namaKelompok: 'K1', studentIds: ['a'] }))).toMatch(/minimal 2/);
    expect(validateLogbookInput(input({ pekerjaan: '   ' }))).toMatch(/Uraian pekerjaan/);
    expect(validateLogbookInput(input({ hasil: 'Asal' }))).toMatch(/hasil/i);
  });

  it('durasi harus bilangan bulat 1-720', () => {
    ['', '0', '-5', '1.5', 'abc', '721', '1e2'].forEach((d) => expect(validateLogbookInput(input({ durasiMenit: d }))).toMatch(/Durasi/));
    ['1', '45', '720'].forEach((d) => expect(validateLogbookInput(input({ durasiMenit: d }))).toBe(''));
    expect(validateLogbookInput(input({ durasiMenit: 90 }))).toBe('');
  });

  it('tautan harus https dan maksimal 5', () => {
    expect(validateLogbookInput(input({ fotoText: 'http://a.com/x' }))).toMatch(/https/);
    expect(validateLogbookInput(input({ fotoText: 'javascript:alert(1)' }))).toMatch(/Ditolak/);
    const six = Array.from({ length: 6 }, (_, i) => `https://a.com/${i}`).join('\n');
    expect(validateLogbookInput(input({ fotoText: six }))).toMatch(/Maksimal 5/);
    const five = Array.from({ length: 5 }, (_, i) => `https://a.com/${i}`).join('\n');
    expect(validateLogbookInput(input({ fotoText: five }))).toBe('');
  });
});

describe('buildLogbookEntry', () => {
  it('membersihkan isian dan memakai id lama saat edit', () => {
    const e = buildLogbookEntry(
      input({ jenis: 'Kelompok', namaKelompok: ' K1 ', studentIds: ['a', 'b', 'a'], pekerjaan: ' kerja ', catatanGuru: ' bagus ', fotoText: 'https://a.com/1\nhttps://a.com/1', durasiMenit: '135' }),
      'lama', () => 'baru', 'T'
    );
    expect(e).toMatchObject({ id: 'lama', namaKelompok: 'K1', studentIds: ['a', 'b'], pekerjaan: 'kerja', catatanGuru: 'bagus', durasiMenit: 135, fotoLinks: ['https://a.com/1'], updatedAt: 'T' });
    expect(buildLogbookEntry(input(), undefined, () => 'baru', 'T').id).toBe('baru');
  });

  it('catatan individu tidak membawa nama kelompok', () => {
    expect(buildLogbookEntry(input({ namaKelompok: 'sisa' }), undefined, () => 'x', 'T').namaKelompok).toBe('');
  });
});

describe('normalizeLogbookEntries', () => {
  it('memperbaiki data rusak dan membuang tautan berbahaya', () => {
    const out = normalizeLogbookEntries([
      null, 3, [], { pekerjaan: 'tanpa id' },
      {
        id: 'ok', tanggal: '2026-08-10', classId: 'c1', jenis: 'Aneh', studentIds: ['a', 'a', 5, '', 'b'], durasiMenit: '90.4', hasil: 'Asal',
        fotoLinks: ['https://a.com/1', 'javascript:alert(1)', 'http://a.com/2', 'https://a.com/1', 7],
      },
      { id: 'kosong' },
      { id: 'besar', durasiMenit: 99999, studentIds: 'bukan daftar', fotoLinks: Array.from({ length: 9 }, (_, i) => `https://a.com/${i}`) },
    ]);
    expect(out.map((e) => e.id)).toEqual(['ok', 'kosong', 'besar']);
    expect(out[0]).toMatchObject({ jenis: 'Individu', studentIds: ['a', 'b'], durasiMenit: 90, hasil: 'Belum selesai', fotoLinks: ['https://a.com/1'] });
    expect(out[1]).toMatchObject({ studentIds: [], durasiMenit: 0, fotoLinks: [], pekerjaan: '' });
    expect(out[2].durasiMenit).toBe(720);
    expect(out[2].studentIds).toEqual([]);
    expect(out[2].fotoLinks).toHaveLength(5);
    expect(normalizeLogbookEntries('bukan daftar')).toEqual([]);
  });

  it('idempoten', () => {
    const once = normalizeLogbookEntries([entry({ jenis: 'Kelompok', namaKelompok: 'K1', studentIds: ['a', 'b'], fotoLinks: ['https://a.com/1'] })]);
    expect(normalizeLogbookEntries(once)).toEqual(once);
  });
});

describe('penyimpanan dan rekap', () => {
  it('upsert: menambah di depan, mengganti berdasarkan id, dan mengizinkan beberapa catatan per hari', () => {
    const a = entry({ id: 'a' });
    const b = entry({ id: 'b' }); // tanggal dan kelas sama dengan a
    let list = upsertLogbookEntry([], a);
    list = upsertLogbookEntry(list, b);
    expect(list.map((e) => e.id)).toEqual(['b', 'a']);
    list = upsertLogbookEntry(list, { ...a, pekerjaan: 'revisi' });
    expect(list).toHaveLength(2);
    expect(list.find((e) => e.id === 'a')?.pekerjaan).toBe('revisi');
  });

  it('filterLogbook menyaring kelas dan bulan, terbaru dulu', () => {
    const list = [entry({ id: '1', tanggal: '2026-08-10' }), entry({ id: '2', tanggal: '2026-09-02' }), entry({ id: '3', classId: 'c2' })];
    expect(filterLogbook(list, 'c1', 'ALL').map((e) => e.id)).toEqual(['2', '1']);
    expect(filterLogbook(list, 'c1', '2026-08').map((e) => e.id)).toEqual(['1']);
    expect(filterLogbook(list, 'c1', '2020-01')).toEqual([]);
  });

  it('logbookStudentSummary: anggota kelompok dihitung penuh, hasil dan tanggal terakhir benar', () => {
    const list = [
      entry({ id: '1', studentIds: ['a'], durasiMenit: 90, hasil: 'Selesai sesuai standar', tanggal: '2026-08-10' }),
      entry({ id: '2', jenis: 'Kelompok', namaKelompok: 'K1', studentIds: ['a', 'b'], durasiMenit: 45, hasil: 'Belum selesai', tanggal: '2026-08-20' }),
      entry({ id: '3', studentIds: ['b'], durasiMenit: 30, hasil: 'Selesai perlu perbaikan', tanggal: '2026-08-15' }),
    ];
    expect(logbookStudentSummary(list, 'a')).toEqual({ entries: 2, totalMinutes: 135, sesuai: 1, perbaikan: 0, belum: 1, lastDate: '2026-08-20' });
    expect(logbookStudentSummary(list, 'b')).toEqual({ entries: 2, totalMinutes: 75, sesuai: 0, perbaikan: 1, belum: 1, lastDate: '2026-08-20' });
    expect(logbookStudentSummary(list, 'z')).toEqual({ entries: 0, totalMinutes: 0, sesuai: 0, perbaikan: 0, belum: 0, lastDate: '' });
    expect(logbookParticipants(list)).toBe(2);
  });
});
