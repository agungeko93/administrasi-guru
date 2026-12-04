/** Komponen pendukung formulir Perencanaan Pembelajaran: bagian, kolom, saran isian, dan pilihan prinsip. */
import React from 'react';
import { PRINSIP_PM } from '../../utils/curriculum';

export const PlanSection: React.FC<{
  number: number | string;
  title: string;
  note?: string;
  dark: boolean;
  children: React.ReactNode;
}> = ({ number, title, note, dark, children }) => (
  <details open className={`rounded-2xl border ${dark ? 'border-slate-700' : 'border-slate-200'}`}>
    <summary className="cursor-pointer select-none px-4 py-3 flex items-center justify-between gap-3 min-h-[48px]">
      <span className="flex items-center gap-2.5 font-bold text-sm">
        <span className="w-6 h-6 rounded-full bg-[#173B70] text-white text-xs flex items-center justify-center shrink-0">
          {number}
        </span>
        {title}
      </span>
      {note && <span className="text-[11px] font-semibold text-slate-500">{note}</span>}
    </summary>
    <div className="px-4 pb-4 pt-1 space-y-4">{children}</div>
  </details>
);

export const PlanField: React.FC<{
  label: string;
  htmlFor?: string;
  required?: boolean;
  optional?: boolean;
  hint?: string;
  children: React.ReactNode;
}> = ({ label, htmlFor, required, optional, hint, children }) => (
  <div>
    <div className="flex flex-wrap items-center gap-2 mb-1">
      {htmlFor ? (
        <label htmlFor={htmlFor} className="text-xs font-semibold">
          {label}
        </label>
      ) : (
        <span className="text-xs font-semibold">{label}</span>
      )}
      {required && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">Wajib</span>}
      {optional && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">Opsional</span>}
    </div>
    {children}
    {hint && <p className="text-[11px] text-slate-400 mt-1">{hint}</p>}
  </div>
);

export const addPhrase = (current: string, phrase: string): string => {
  const c = current || '';
  if (c.toLowerCase().includes(phrase.toLowerCase())) return c;
  return c.trim() ? `${c.replace(/[\s,]+$/, '')}, ${phrase}` : phrase;
};

export const SuggestChips: React.FC<{ options: string[]; onPick: (o: string) => void; dark: boolean }> = ({ options, onPick, dark }) => (
  <div className="flex flex-wrap gap-1.5 mt-1.5">
    {options.map((o) => (
      <button
        type="button"
        key={o}
        onClick={() => onPick(o)}
        className={`text-[11px] px-2 py-1 rounded-lg border min-h-[28px] ${
          dark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-50'
        }`}
      >
        + {o}
      </button>
    ))}
  </div>
);

export const PrinsipChips: React.FC<{ value: string[]; onChange: (v: string[]) => void; dark: boolean }> = ({ value, onChange, dark }) => (
  <div className="flex flex-wrap items-center gap-1.5 mb-1.5" role="group" aria-label="Prinsip pembelajaran yang digunakan">
    <span className="text-[11px] text-slate-500">Prinsip:</span>
    {PRINSIP_PM.map((p) => {
      const on = (value || []).includes(p);
      return (
        <button
          type="button"
          key={p}
          aria-pressed={on}
          onClick={() => onChange(on ? value.filter((x) => x !== p) : [...(value || []), p])}
          className={`text-[11px] px-2.5 py-1 rounded-full border font-semibold min-h-[28px] ${
            on
              ? 'bg-[#178C8C] border-[#178C8C] text-white'
              : dark
              ? 'border-slate-700 text-slate-300'
              : 'border-slate-300 text-slate-600'
          }`}
        >
          {p}
        </button>
      );
    })}
  </div>
);
