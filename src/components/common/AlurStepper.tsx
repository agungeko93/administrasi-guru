/** Penunjuk alur penyusunan perangkat kurikulum: CP, Analisis CP, TP, ATP. */
import React from 'react';
import { Check } from 'lucide-react';
import type { PageId } from '../../types';

export type AlurStep = 'cp' | 'analisis_cp' | 'tp' | 'atp';

export interface AlurCounts {
  cp: number;
  analisis_cp: number;
  tp: number;
  atp: number;
}

export const AlurStepper: React.FC<{
  current: AlurStep;
  counts: AlurCounts;
  dark: boolean;
  onNavigate: (p: PageId) => void;
}> = ({ current, counts, dark, onNavigate }) => {
  const steps: { id: AlurStep; label: string; hint: string }[] = [
    { id: 'cp', label: 'CP', hint: 'Pahami capaian' },
    { id: 'analisis_cp', label: 'Analisis CP', hint: 'Kompetensi × materi' },
    { id: 'tp', label: 'Tujuan Pembelajaran', hint: 'Rumuskan TP' },
    { id: 'atp', label: 'ATP', hint: 'Urutkan & alokasi JP' },
  ];
  return (
    <ol className="flex flex-wrap gap-2" aria-label="Alur penyusunan perangkat kurikulum">
      {steps.map((s, i) => {
        const active = s.id === current;
        const done = counts[s.id] > 0;
        return (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => onNavigate(s.id)}
              aria-current={active ? 'step' : undefined}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold min-h-[44px] transition-colors ${
                active
                  ? 'bg-[#173B70] text-white border-[#173B70]'
                  : dark
                  ? 'bg-[#13203B] border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full text-[11px] flex items-center justify-center shrink-0 ${
                  active ? 'bg-white/20' : done ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600'
                }`}
              >
                {done && !active ? <Check size={12} /> : i + 1}
              </span>
              <span className="text-left leading-tight">
                <span className="block">
                  {s.label}
                  {counts[s.id] > 0 ? ` (${counts[s.id]})` : ''}
                </span>
                <span className={`block text-[10px] font-normal ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                  {s.hint}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
};
