/** Kartu statistik ringkas untuk dashboard. */
import React from 'react';

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  sub: string;
  icon: React.ReactNode;
  dark: boolean;
  onClick: () => void;
}> = ({ label, value, sub, icon, dark, onClick }) => (
  <button
    onClick={onClick}
    className={`p-5 rounded-2xl border text-left transition-all hover:shadow-md ${
      dark ? 'bg-[#13203B] border-slate-800 hover:border-slate-700' : 'bg-white border-slate-200/80 hover:border-blue-200'
    }`}
  >
    <div className="flex items-center justify-between">
      <span className="text-[11px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
        {label}
      </span>
      <span className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800">{icon}</span>
    </div>
    <p className="text-3xl font-extrabold mt-2">{value}</p>
    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">{sub}</p>
  </button>
);
