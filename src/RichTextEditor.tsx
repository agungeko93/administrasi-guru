import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import './richtext.css';

// ============================================================================
// RichTextEditor: editor teks berformat (Quill 2, tema "snow") untuk Perencanaan
// Pembelajaran dan Analisis CP.
//
// Aturan yang dijaga komponen ini:
//  1. Toolbar minimalis: tebal (bold), daftar bernomor/berpoin, rata teks (kiri/tengah/kanan/justify).
//  2. Data lama berupa teks biasa (baris baru "\n") tetap tampil rapi di editor dan di pratinjau,
//     dan TIDAK diubah sebelum pengguna benar-benar mengedit isinya.
//  3. Nilai yang disimpan selalu HTML yang sudah dibersihkan (hanya tag yang diizinkan, tanpa atribut
//     berbahaya). Editor kosong disimpan sebagai string kosong "".
//  4. Hasil dirender di pratinjau/cetak lewat <RichTextView> dengan gaya yang rapi.
// ============================================================================

// ---------------------------------------------------------------------------
// Utilitas teks (tanpa DOM: aman dipakai di browser maupun di Node untuk pengujian).
// Semua pemindaian bersifat linear, sehingga masukan yang aneh tidak membuat aplikasi macet.
// ---------------------------------------------------------------------------

const MAX_INPUT = 300000; // batas aman panjang masukan yang diproses

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const safeFromCodePoint = (n: number): string => {
  try {
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  } catch {
    return '';
  }
};

// Spasi tak-terputus (nbsp dan sejenisnya) dari hasil tempel (Word, web, AI) membuat teks tidak bisa
// turun baris: di tabel cetak satu kalimat panjang menjadi satu baris yang terpotong. Dijadikan spasi biasa.
// (Daftar dan paragraf memakai white-space: pre-wrap, sehingga spasi ganda tetap terlihat.)
export const normalizeSpaces = (s: string): string =>
  s
    .replace(/&nbsp;|&#160;|&#xa0;/gi, ' ')
    .replace(/[\u00A0\u202F\u2007]/g, ' ')
    .replace(/\u2060/g, '');

const decodeEntities = (s: string): string =>
  s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, n) => safeFromCodePoint(Number(n)))
    .replace(/&amp;/gi, '&');

/** Apakah nilai berupa HTML (bukan teks biasa)? */
export const isRichHtml = (v: string): boolean =>
  /<\/?(?:p|br|ul|ol|li|strong|em|b|i|u|s|div|span)\b/i.test(v || '');

/** Teks biasa (baris baru "\n") menjadi paragraf HTML. Karakter khusus di-escape. */
export const plainToHtml = (text: string): string => {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  let start = 0;
  let end = lines.length;
  while (start < end && !lines[start].trim()) start++;
  while (end > start && !lines[end - 1].trim()) end--;
  return lines
    .slice(start, end)
    .map((l) => (l.trim() ? `<p>${escapeHtml(l)}</p>` : '<p><br></p>'))
    .join('');
};

// Memecah HTML menjadi token: tag utuh "<...>", potongan teks, atau "<" yang berdiri sendiri.
// Linear: setiap posisi dipindai satu kali.
const tokenize = (html: string): string[] => {
  const tokens: string[] = [];
  let i = 0;
  let noMoreGt = false; // setelah tidak ada ">" lagi, semua "<" berikutnya hanyalah teks
  while (i < html.length) {
    if (html[i] === '<') {
      const j = noMoreGt ? -1 : html.indexOf('>', i + 1);
      if (j === -1) {
        noMoreGt = true;
        tokens.push('<');
        i += 1;
      } else {
        tokens.push(html.slice(i, j + 1));
        i = j + 1;
      }
    } else {
      const j = html.indexOf('<', i);
      const end = j === -1 ? html.length : j;
      tokens.push(html.slice(i, end));
      i = end;
    }
  }
  return tokens;
};

const ALLOWED_TAGS = new Set(['p', 'br', 'strong', 'em', 'u', 's', 'ul', 'ol', 'li']);
const TAG_ALIAS: Record<string, string> = {
  b: 'strong',
  i: 'em',
  strike: 's',
  del: 's',
  div: 'p',
  h1: 'p',
  h2: 'p',
  h3: 'p',
  h4: 'p',
  h5: 'p',
  h6: 'p',
};
// Elemen yang isinya ikut dibuang (bukan hanya tag-nya)
const DROP_WITH_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'textarea', 'title', 'svg', 'math', 'head']);
const ALIGN_CLASS = /\bql-align-(center|right|justify)\b/;
const TAG_RE = /^<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)([^>]*)>$/;

// Membangun ulang HTML hanya dari tag yang diizinkan. Semua atribut dibuang kecuali kelas rata teks
// Quill (ql-align-center/right/justify). Tag dibuat seimbang, dan teks tidak pernah berisi "<" mentah.
// Daftar format Quill 2 (<ol><li data-list="bullet|ordered">) otomatis menjadi <ul>/<ol> yang benar.
const rebuildAllowed = (html: string): string => {
  const out: string[] = [];
  const stack: string[] = [];
  const openIdx: number[] = []; // posisi tag pembuka di `out`, untuk membuang daftar/butir yang ternyata kosong
  let skipName: string | null = null;

  const openTag = (tag: string, markup: string) => {
    openIdx.push(out.length);
    out.push(markup);
    stack.push(tag);
  };
  // Menutup tag teratas. Daftar (ul/ol) dan butir (li) yang tidak berisi apa pun dibuang seluruhnya.
  const closeTop = () => {
    const tag = stack.pop() as string;
    const idx = openIdx.pop() as number;
    if ((tag === 'ul' || tag === 'ol' || tag === 'li') && out.length === idx + 1) out.pop();
    else out.push(`</${tag}>`);
  };
  // Teks dan tag inline selalu berada di dalam blok: <p> (atau <li> bila langsung di dalam daftar).
  // Dengan begitu keluaran SELALU berupa HTML berbalut blok, dan tidak pernah dikira teks biasa saat dibaca lagi.
  const ensureBlock = () => {
    const top = stack[stack.length - 1];
    if (!top) openTag('p', '<p>');
    else if (top === 'ul' || top === 'ol') openTag('li', '<li>');
  };

  for (const tok of tokenize(html)) {
    if (skipName && tok.toLowerCase().includes(`</${skipName}`)) {
      skipName = null;
      continue;
    }
    if (tok === '<') {
      if (!skipName) {
        ensureBlock();
        out.push('&lt;');
      }
      continue;
    }
    if (tok[0] !== '<') {
      if (!skipName) {
        if (!stack.length && !tok.trim()) continue; // spasi/baris baru antar-blok diabaikan
        ensureBlock();
        out.push(normalizeSpaces(tok).replace(/>/g, '&gt;'));
      }
      continue;
    }
    const m = TAG_RE.exec(tok);
    if (!m) continue; // komentar, doctype, atau tag rusak
    const closing = m[1] === '/';
    const raw = m[2].toLowerCase();
    const attrs = m[3] || '';
    if (skipName) {
      if (closing && raw === skipName) skipName = null;
      continue;
    }
    if (!closing && DROP_WITH_CONTENT.has(raw) && !/\/\s*$/.test(attrs)) {
      skipName = raw;
      continue;
    }
    const name = TAG_ALIAS[raw] || raw;
    if (!ALLOWED_TAGS.has(name)) continue; // tag lain dibuang, isi teksnya tetap

    if (name === 'br') {
      if (!closing) {
        ensureBlock();
        out.push('<br>');
      }
      continue;
    }
    if (closing) {
      const idx = stack.lastIndexOf(name);
      if (idx === -1) continue;
      while (stack.length > idx) closeTop();
      continue;
    }

    let tag = name;
    if (tag === 'strong' || tag === 'em' || tag === 'u' || tag === 's') ensureBlock();
    const top = stack[stack.length - 1];
    if (tag === 'li' && top !== 'ul' && top !== 'ol') tag = 'p';
    if (tag === 'li') {
      // Format daftar Quill 2: jenis daftar ada di atribut data-list pada tiap <li>
      const dl = /data-list\s*=\s*["']?(ordered|bullet|checked|unchecked)/i.exec(attrs);
      if (dl) {
        const wanted = dl[1].toLowerCase() === 'ordered' ? 'ol' : 'ul';
        if (top !== wanted) {
          closeTop();
          openTag(wanted, `<${wanted}>`);
        }
      }
    }
    if (tag === 'p' && stack[stack.length - 1] === 'p') closeTop();
    if ((tag === 'ul' || tag === 'ol') && stack[stack.length - 1] === 'p') closeTop();

    let cls = '';
    if (tag === 'p' || tag === 'li') {
      const cm = /class\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
      const a = cm ? ALIGN_CLASS.exec(cm[1] ?? cm[2] ?? '') : null;
      if (a) cls = ` class="ql-align-${a[1]}"`;
    }
    openTag(tag, `<${tag}${cls}>`);
  }
  while (stack.length) closeTop();
  return out.join('');
};

const EMPTY_P1 = '<p><br></p>';
const EMPTY_P2 = '<p></p>';

const trimEmptyParagraphs = (html: string): string => {
  let start = 0;
  let end = html.length;
  for (;;) {
    if (html.startsWith(EMPTY_P1, start)) start += EMPTY_P1.length;
    else if (html.startsWith(EMPTY_P2, start)) start += EMPTY_P2.length;
    else break;
  }
  for (;;) {
    if (end - EMPTY_P1.length >= start && html.startsWith(EMPTY_P1, end - EMPTY_P1.length)) end -= EMPTY_P1.length;
    else if (end - EMPTY_P2.length >= start && html.startsWith(EMPTY_P2, end - EMPTY_P2.length)) end -= EMPTY_P2.length;
    else break;
  }
  return html.slice(start, end);
};

const htmlIsBlank = (html: string): boolean => html.replace(/<[^>]*>/g, '').replace(/&nbsp;|\s/g, '') === '';

/**
 * Mengubah nilai apa pun (teks biasa, HTML Quill 1/2, HTML tidak tepercaya) menjadi HTML bersih.
 * Mengembalikan "" bila isinya kosong. Idempoten: sanitizeRichHtml(sanitizeRichHtml(x)) === sanitizeRichHtml(x).
 */
export const sanitizeRichHtml = (value: string): string => {
  let v = value || '';
  if (!v.trim()) return '';
  if (v.length > MAX_INPUT) v = v.slice(0, MAX_INPUT);
  const html = isRichHtml(v) ? v : plainToHtml(v);
  const out = trimEmptyParagraphs(rebuildAllowed(html));
  return htmlIsBlank(out) ? '' : out;
};

/**
 * Teks polos dari nilai teks-kaya (untuk tempat yang butuh teks biasa: draf TP, daftar ringkas, ATP).
 * Mode biasa: daftar menjadi "1. ..." atau "• ...". Mode oneLine (untuk kalimat/ringkasan satu baris):
 * paragraf digabung dengan spasi dan butir daftar dipisah "; " tanpa penanda.
 * Nilai teks biasa dikembalikan apa adanya.
 */
export const richToPlain = (value: string, opts: { oneLine?: boolean } = {}): string => {
  const v = value || '';
  const one = !!opts.oneLine;
  let text: string;
  if (!isRichHtml(v)) {
    text = v.trim();
  } else {
    const html = sanitizeRichHtml(v);
    let out = '';
    const lists: { t: 'ol' | 'ul'; n: number }[] = [];
    for (const tok of tokenize(html)) {
      if (tok[0] !== '<' || tok === '<') {
        out += decodeEntities(tok);
        continue;
      }
      const m = /^<(\/?)([a-z0-9]+)/i.exec(tok);
      if (!m) continue;
      const closing = m[1] === '/';
      const name = m[2].toLowerCase();
      if (name === 'br') out += '\n';
      else if (name === 'ul' || name === 'ol') {
        if (closing) lists.pop();
        else lists.push({ t: name, n: 0 });
      } else if (name === 'li') {
        if (closing) out += one ? '; ' : '\n';
        else {
          const l = lists[lists.length - 1];
          if (l) l.n += 1;
          if (out && !out.endsWith('\n') && !one) out += '\n';
          if (!one) out += l && l.t === 'ol' ? `${l.n}. ` : '• ';
        }
      } else if (name === 'p') {
        if (closing) out += '\n';
        else if (out && !out.endsWith('\n')) out += '\n';
      }
    }
    text = out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  if (!one) return text;
  return text
    .replace(/\s*\n+\s*/g, ' ')
    .replace(/\s+;/g, ';')
    .replace(/;(?:\s*;)+/g, ';')
    .replace(/;\s*$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
};

/** Apakah isi kosong (termasuk "<p><br></p>" yang dihasilkan editor saat kosong)? */
export const isRichEmpty = (value?: string): boolean => {
  const v = value || '';
  if (!v.trim()) return true;
  return richToPlain(v).trim() === '';
};

// ---------------------------------------------------------------------------
// Komponen
// ---------------------------------------------------------------------------

// Toolbar minimalis. Objek konfigurasi dibuat sekali di luar komponen agar stabil antar-render.
const QUILL_MODULES = {
  toolbar: [
    ['bold'],
    [{ list: 'ordered' }, { list: 'bullet' }],
    [{ align: '' }, { align: 'center' }, { align: 'right' }, { align: 'justify' }],
  ],
};
const QUILL_FORMATS = ['bold', 'list', 'align'];

export interface RichTextEditorProps {
  /** Nilai tersimpan: HTML atau teks biasa lama. */
  value: string;
  /** Dipanggil dengan HTML bersih ("" bila kosong) hanya saat pengguna mengedit. */
  onChange: (html: string) => void;
  dark?: boolean;
  placeholder?: string;
  /** Label aksesibilitas area ketik (juga dipakai pembaca layar). */
  ariaLabel?: string;
  /** Tinggi minimal area ketik dalam piksel. */
  minHeight?: number;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  dark = false,
  placeholder,
  ariaLabel,
  minHeight = 110,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  // Nilai terakhir yang berasal dari editor ini. Bila prop `value` berbeda darinya, perubahan itu
  // datang dari luar (mis. form di-reset atau data diganti) dan editor dimuat ulang dengan nilai baru.
  const lastEmitted = useRef<string>(value || '');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const incoming = value || '';
    if (incoming !== lastEmitted.current) {
      lastEmitted.current = incoming;
      setVersion((v) => v + 1);
    }
  }, [value]);

  // Nilai awal editor (teks biasa lama otomatis menjadi paragraf). Hanya dihitung saat (re)mount.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const initialHtml = useMemo(() => sanitizeRichHtml(value || ''), [version]);

  useEffect(() => {
    const el = wrapperRef.current?.querySelector('.ql-editor');
    if (el) {
      if (ariaLabel) el.setAttribute('aria-label', ariaLabel);
      el.setAttribute('role', 'textbox');
      el.setAttribute('aria-multiline', 'true');
    }
  }, [ariaLabel, version]);

  const handleChange = (html: string, _delta: unknown, source: string) => {
    // Hanya perubahan dari pengguna yang disimpan. Pemuatan awal/normalisasi internal diabaikan
    // supaya data lama berupa teks biasa tidak berubah sebelum benar-benar diedit.
    if (source !== 'user') return;
    const clean = sanitizeRichHtml(html);
    lastEmitted.current = clean;
    onChange(clean);
  };

  return (
    <div
      ref={wrapperRef}
      className={`rt-editor ${dark ? 'rt-dark' : ''}`}
      style={{ '--rt-min-height': `${minHeight}px` } as React.CSSProperties}
    >
      <ReactQuill
        key={version}
        theme="snow"
        defaultValue={initialHtml}
        onChange={handleChange}
        modules={QUILL_MODULES}
        formats={QUILL_FORMATS}
        placeholder={placeholder}
      />
    </div>
  );
};

export interface RichTextViewProps {
  value: string;
  className?: string;
  /** Ditampilkan bila isi kosong. */
  empty?: React.ReactNode;
}

/** Menampilkan nilai teks-kaya (atau teks biasa lama) sebagai HTML bersih dengan gaya yang rapi. */
export const RichTextView: React.FC<RichTextViewProps> = ({ value, className = '', empty = null }) => {
  const html = useMemo(() => sanitizeRichHtml(value || ''), [value]);
  if (!html) return <>{empty}</>;
  return <div className={`rt-content ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
};

export default RichTextEditor;
