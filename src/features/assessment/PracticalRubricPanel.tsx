/** Panel penilaian praktik berbasis rubrik: tabel peserta didik x 8 komponen, nilai otomatis, dan pengaturan bobot. */
import React, { useEffect, useMemo, useState } from 'react';
import type { Assessment, GradeRecord, Student } from '../../types';
import { uid } from '../../utils/id';
import {
  buildRubricGrades, cleanLevels, MAX_LEVEL, RUBRIC_COMPONENTS, RUBRIC_LEVELS, rubricScore, rubricWeightTotal,
  validateRubricWeights,
} from '../../utils/rubric';
import type { RubricKey, RubricLevels, RubricWeights } from '../../utils/rubric';

export const PracticalRubricPanel: React.FC<{
  assessment: Assessment;
  students: Student[];
  grades: GradeRecord[];
  kktp: number;
  dark: boolean;
  onSave: (list: GradeRecord[]) => void;
  onUpdateWeights: (w: RubricWeights) => void;
}> = ({ assessment, students, grades, kktp, dark, onSave, onUpdateWeights }) => {
  const [levels, setLevels] = useState<Record<string, RubricLevels>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [weightDraft, setWeightDraft] = useState<Record<RubricKey, string>>(() => toDraft(assessment.rubrikTsm));
  const [weightError, setWeightError] = useState('');

  // Isian awal dari nilai tersimpan; dimuat ulang saat berganti asesmen atau daftar peserta didik berubah.
  useEffect(() => {
    const nextLevels: Record<string, RubricLevels> = {};
    const nextNotes: Record<string, string> = {};
    students.forEach((st) => {
      const g = grades.find((x) => x.assessmentId === assessment.id && x.studentId === st.id);
      nextLevels[st.id] = cleanLevels(g?.detailRubrik);
      nextNotes[st.id] = g?.catatan || '';
    });
    setLevels(nextLevels);
    setNotes(nextNotes);
    setWeightDraft(toDraft(assessment.rubrikTsm));
    setWeightError('');
  }, [assessment.id, students.length]);

  const rows = useMemo(
    () =>
      students.map((st) => {
        const lv = levels[st.id] || {};
        return { st, lv, score: rubricScore(assessment.rubrikTsm, lv) };
      }),
    [students, levels, assessment.rubrikTsm]
  );
  const scoredRows = rows.filter((r) => r.score.filled > 0);
  const incomplete = scoredRows.filter((r) => !r.score.complete).length;
  const untouched = rows.length - scoredRows.length;

  const averageOf = (key: RubricKey): string => {
    const vals = rows.map((r) => r.lv[key]).filter((v): v is number => v !== undefined);
    return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : '-';
  };

  const draftWeights = (): RubricWeights => {
    const w = { ...assessment.rubrikTsm } as RubricWeights;
    RUBRIC_COMPONENTS.forEach((c) => {
      const t = weightDraft[c.key].trim();
      (w as Record<string, number>)[c.key] = t === '' ? NaN : Number(t);
    });
    return w;
  };
  const draftTotal = rubricWeightTotal(draftWeights());

  const cell = `px-1.5 py-1.5 rounded-lg border text-xs font-semibold w-[3.25rem] text-center ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;
  const noteCls = `px-2.5 py-1.5 rounded-lg border text-xs w-40 ${dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`;

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs space-y-1.5">
        <p className="font-semibold">Tingkat capaian per komponen (0-{MAX_LEVEL}):</p>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5">
          {RUBRIC_LEVELS.map((l) => (
            <li key={l.value}>
              <strong>{l.value}</strong> = {l.label}
            </li>
          ))}
        </ul>
        <p className="text-slate-500 dark:text-slate-400">
          Nilai = jumlah (bobot × tingkat ÷ {MAX_LEVEL}) per komponen. Komponen yang dikosongkan dihitung 0. Peserta didik yang belum diisi sama
          sekali tidak diubah nilainya.
        </p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-sm text-left">
          <thead className={`text-[11px] uppercase ${dark ? 'bg-slate-900 text-slate-300' : 'bg-slate-100 text-slate-700'}`}>
            <tr>
              <th className="p-2.5 min-w-[11rem]">Peserta Didik</th>
              {RUBRIC_COMPONENTS.map((c) => (
                <th key={c.key} className="p-2 text-center" title={c.label}>
                  <span className="block">{c.short}</span>
                  <span className="block font-normal normal-case text-slate-500">bobot {assessment.rubrikTsm[c.key]}</span>
                </th>
              ))}
              <th className="p-2.5 text-center">Nilai</th>
              <th className="p-2.5">Catatan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {rows.map(({ st, lv, score }) => {
              const none = score.filled === 0;
              const tuntas = score.percent >= kktp;
              return (
                <tr key={st.id}>
                  <td className="p-2.5">
                    <p className="font-semibold text-sm">{st.namaLengkap}</p>
                    <p className="text-[11px] text-slate-500">NIS: {st.nis}</p>
                  </td>
                  {RUBRIC_COMPONENTS.map((c) => (
                    <td key={c.key} className="p-1.5 text-center">
                      <select
                        className={cell}
                        aria-label={`${st.namaLengkap} — ${c.label}`}
                        value={lv[c.key] === undefined ? '' : String(lv[c.key])}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setLevels((prev) => {
                            const cur = { ...(prev[st.id] || {}) };
                            if (raw === '') delete cur[c.key];
                            else cur[c.key] = Number(raw);
                            return { ...prev, [st.id]: cur };
                          });
                        }}
                      >
                        <option value="">-</option>
                        {RUBRIC_LEVELS.map((l) => (
                          <option key={l.value} value={l.value}>
                            {l.value}
                          </option>
                        ))}
                      </select>
                    </td>
                  ))}
                  <td className="p-2.5 text-center">
                    {none ? (
                      <span className="text-xs text-slate-400">belum dinilai</span>
                    ) : (
                      <div className="space-y-1">
                        <span className="block font-extrabold text-base">{score.percent}</span>
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            tuntas ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {tuntas ? 'Tuntas' : 'Belum Tuntas'}
                        </span>
                        {!score.complete && (
                          <span className="block text-[10px] text-amber-700 dark:text-amber-300">
                            belum lengkap ({score.filled}/{score.total})
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="p-1.5">
                    <input
                      className={noteCls}
                      aria-label={`Catatan ${st.namaLengkap}`}
                      value={notes[st.id] ?? ''}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [st.id]: e.target.value }))}
                      placeholder="Catatan guru"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className={`text-xs ${dark ? 'bg-slate-900/60' : 'bg-slate-50'}`}>
            <tr>
              <td className="p-2.5 font-bold">Rata-rata tingkat</td>
              {RUBRIC_COMPONENTS.map((c) => (
                <td key={c.key} className="p-1.5 text-center font-semibold">
                  {averageOf(c.key)}
                </td>
              ))}
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500" role="status">
          {scoredRows.length} peserta didik dinilai, {untouched} belum diisi.
          {incomplete > 0 && (
            <span className="text-amber-700 dark:text-amber-300 font-semibold"> {incomplete} belum lengkap (komponen kosong dihitung 0).</span>
          )}
        </p>
        <button
          type="button"
          onClick={() => onSave(buildRubricGrades(assessment, students, grades, levels, notes, () => uid('grd')))}
          className="px-5 py-2.5 rounded-xl bg-[#178C8C] text-white text-xs font-bold min-h-[44px]"
        >
          Simpan Nilai Rubrik
        </button>
      </div>

      <details className={`rounded-2xl border p-4 ${dark ? 'border-slate-700' : 'border-slate-200'}`}>
        <summary className="cursor-pointer select-none text-xs font-bold min-h-[32px] flex items-center">
          Atur bobot komponen rubrik (total harus 100)
        </summary>
        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {RUBRIC_COMPONENTS.map((c) => (
              <div key={c.key}>
                <label htmlFor={`rb-${c.key}`} className="block text-[11px] font-semibold mb-1">
                  {c.label}
                </label>
                <input
                  id={`rb-${c.key}`}
                  type="number"
                  min={0}
                  max={100}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                  value={weightDraft[c.key]}
                  onChange={(e) => setWeightDraft((prev) => ({ ...prev, [c.key]: e.target.value }))}
                />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className={`text-xs font-bold ${draftTotal === 100 ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}`}>
              Total: {draftTotal}
            </span>
            <button
              type="button"
              onClick={() => {
                const w = draftWeights();
                const err = validateRubricWeights(w);
                setWeightError(err);
                if (!err) onUpdateWeights(w);
              }}
              className="px-4 py-2 rounded-xl bg-[#173B70] text-white text-xs font-bold min-h-[40px]"
            >
              Simpan Bobot
            </button>
          </div>
          {weightError && (
            <div className="p-3 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold" role="alert">
              {weightError}
            </div>
          )}
          <p className="text-[11px] text-slate-500">
            Nilai yang sudah tersimpan baru dihitung ulang dengan bobot baru ketika Anda menekan "Simpan Nilai Rubrik" lagi.
          </p>
        </div>
      </details>
    </div>
  );
};

function toDraft(w: RubricWeights): Record<RubricKey, string> {
  const d = {} as Record<RubricKey, string>;
  RUBRIC_COMPONENTS.forEach((c) => {
    d[c.key] = String(w[c.key] ?? '');
  });
  return d;
}
