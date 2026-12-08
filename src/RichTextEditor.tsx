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

import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import './richtext.css';
import { sanitizeRichHtml } from './utils/richText';

// Fungsi teks dipindah ke utils/richText.ts (agar dapat diuji di Node); diekspor ulang di sini untuk kompatibilitas impor.
export { normalizeSpaces, isRichHtml, plainToHtml, sanitizeRichHtml, richToPlain, isRichEmpty } from './utils/richText';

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
