import { describe, expect, it } from 'vitest';
import { isRichEmpty, isRichHtml, normalizeSpaces, plainToHtml, richToPlain, sanitizeRichHtml } from './richText';

describe('sanitizeRichHtml', () => {
  it('membuang script beserta isinya dan atribut berbahaya', () => {
    const out = sanitizeRichHtml('<p onclick="x()">Halo <script>alert(1)</script>dunia</p>');
    expect(out).not.toContain('script');
    expect(out).not.toContain('alert');
    expect(out).not.toContain('onclick');
    expect(out).toContain('Halo');
    expect(out).toContain('dunia');
  });

  it('mengubah tag lama menjadi tag baku dan teks biasa menjadi paragraf', () => {
    expect(sanitizeRichHtml('<b>x</b>')).toBe('<p><strong>x</strong></p>');
    expect(sanitizeRichHtml('baris satu\nbaris dua')).toBe('<p>baris satu</p><p>baris dua</p>');
  });

  it('spasi tak-terputus dijadikan spasi biasa agar teks bisa turun baris', () => {
    expect(sanitizeRichHtml('<p>a&nbsp;b\u00a0c</p>')).toBe('<p>a b c</p>');
  });

  it('isi kosong menjadi string kosong', () => {
    expect(sanitizeRichHtml('')).toBe('');
    expect(sanitizeRichHtml('   ')).toBe('');
    expect(sanitizeRichHtml('<p><br></p>')).toBe('');
  });

  it('format daftar Quill 2 (data-list) menjadi ul/ol yang benar', () => {
    expect(sanitizeRichHtml('<ol><li data-list="bullet">satu</li><li data-list="bullet">dua</li></ol>')).toBe(
      '<ul><li>satu</li><li>dua</li></ul>'
    );
    expect(sanitizeRichHtml('<ol><li data-list="ordered">satu</li></ol>')).toBe('<ol><li>satu</li></ol>');
  });

  it('mempertahankan kelas rata teks Quill saja', () => {
    expect(sanitizeRichHtml('<p class="ql-align-center evil">x</p>')).toBe('<p class="ql-align-center">x</p>');
  });

  it('karakter < dan > pada teks biasa di-escape, bukan dianggap tag', () => {
    const out = sanitizeRichHtml('a < b > c');
    expect(out).toContain('&lt;');
    expect(out).not.toContain('< b');
  });

  it('idempoten: sanitasi dua kali sama dengan sekali', () => {
    const samples = [
      '<p>Teks <strong>tebal</strong></p><ul><li>a</li><li>b</li></ul>',
      '<div>x<br>y</div><h2>Judul</h2>',
      'teks\nbiasa\n\ndengan baris kosong',
      '<ol><li data-list="bullet">satu</li></ol><p class="ql-align-right">kanan</p>',
    ];
    samples.forEach((s) => {
      const once = sanitizeRichHtml(s);
      expect(sanitizeRichHtml(once)).toBe(once);
    });
  });

  it('masukan sangat panjang tetap diproses (dibatasi) tanpa macet', () => {
    const out = sanitizeRichHtml('x'.repeat(400000));
    expect(out.length).toBeGreaterThan(0);
    expect(out.length).toBeLessThan(400000);
  });
});

describe('richToPlain dan isRichEmpty', () => {
  it('paragraf dan daftar menjadi teks polos', () => {
    expect(richToPlain('<p>a</p><p>b</p>')).toBe('a\nb');
    expect(richToPlain('<ol><li>satu</li><li>dua</li></ol>')).toBe('1. satu\n2. dua');
    expect(richToPlain('<ul><li>satu</li><li>dua</li></ul>')).toBe('• satu\n• dua');
  });

  it('mode satu baris menggabungkan butir dengan titik koma', () => {
    expect(richToPlain('<ul><li>satu</li><li>dua</li></ul>', { oneLine: true })).toBe('satu; dua');
    expect(richToPlain('<p>a</p><p>b</p>', { oneLine: true })).toBe('a b');
  });

  it('teks biasa dikembalikan apa adanya', () => {
    expect(richToPlain('abc')).toBe('abc');
  });

  it('isRichEmpty mengenali kosong, termasuk keluaran editor kosong', () => {
    expect(isRichEmpty(undefined)).toBe(true);
    expect(isRichEmpty('')).toBe(true);
    expect(isRichEmpty('<p><br></p>')).toBe(true);
    expect(isRichEmpty('<p>x</p>')).toBe(false);
    expect(isRichEmpty('x')).toBe(false);
  });
});

describe('isRichHtml, plainToHtml, normalizeSpaces', () => {
  it('membedakan HTML dari teks biasa', () => {
    expect(isRichHtml('<p>x</p>')).toBe(true);
    expect(isRichHtml('a < b')).toBe(false);
  });
  it('plainToHtml meng-escape karakter khusus dan memangkas baris kosong di tepi', () => {
    expect(plainToHtml('\n\na & b\n\n')).toBe('<p>a &amp; b</p>');
  });
  it('normalizeSpaces mengganti berbagai spasi tak-terputus', () => {
    expect(normalizeSpaces('a\u00a0b&nbsp;c\u202fd')).toBe('a b c d');
  });
});
