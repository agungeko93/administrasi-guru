/** Layar Asesmen dan Penilaian (input nilai, KKM/TKM asesmen). */
import React, { useEffect, useState } from 'react';
import { Edit3 } from 'lucide-react';
import type { ATPItem, Assessment, GradeRecord, SchoolClass, Student, Subject } from '../../types';
import { todayISO } from '../../utils/date';
import { clampNumber } from '../../utils/format';
import { uid } from '../../utils/id';
import { kktpFor } from '../../utils/kktp';
import { DEFAULT_RUBRIC_WEIGHTS } from '../../utils/rubric';
import { PracticalRubricPanel } from './PracticalRubricPanel';

export const AssessmentView: React.FC<{
  assessments: Assessment[];
  grades: GradeRecord[];
  classes: SchoolClass[];
  students: Student[];
  subjects: Subject[];
  atps: ATPItem[];
  defaultKktp: number;
  dark: boolean;
  onAddAssessment: (a: Assessment) => void;
  onUpdate: (a: Assessment) => void;
  onSaveGrades: (assessmentId: string, list: GradeRecord[]) => void;
  onDeleteAssessment: (id: string) => void;
}> = ({ assessments, grades, classes, students, subjects, atps, defaultKktp, dark, onAddAssessment, onUpdate, onSaveGrades, onDeleteAssessment }) => {
  const [judul, setJudul] = useState('');
  const [jenis, setJenis] = useState<Assessment['jenis']>('Praktik Bengkel');
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [atpId, setAtpId] = useState('');
  const [selectedAsmId, setSelectedAsmId] = useState<string>(assessments[0]?.id || '');
  const [scoreMap, setScoreMap] = useState<Record<string, number>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [inputMode, setInputMode] = useState<'langsung' | 'rubrik'>('langsung');

  const activeAsm = assessments.find((a) => a.id === (selectedAsmId || assessments[0]?.id));
  const targetStudents = activeAsm ? students.filter((s) => s.classId === activeAsm.classId) : [];
  const activeSubject = activeAsm ? subjects.find((x) => x.id === activeAsm.subjectId) : undefined;
  const activeTingkat = activeAsm ? classes.find((c) => c.id === activeAsm.classId)?.tingkat : undefined;
  const activeKktp = kktpFor(activeSubject, activeTingkat);

  // ATP opsional: hanya ATP milik mata pelajaran yang dipilih. Nilai yang tidak cocok dianggap "tidak dikaitkan".
  const subjectFormId = subjectId || subjects[0]?.id || '';
  const availableAtps = atps.filter((a) => a.subjectId === subjectFormId).sort((a, b) => a.urutan - b.urutan);
  const atpValue = availableAtps.some((a) => a.id === atpId) ? atpId : '';

  const resetForm = () => {
    setEditingId(null);
    setJudul('');
    setJenis('Praktik Bengkel');
    setClassId(classes[0]?.id || '');
    setSubjectId(subjects[0]?.id || '');
    setAtpId('');
  };

  const handleEdit = (item: Assessment) => {
    setEditingId(item.id);
    setJudul(item.judul);
    setJenis(item.jenis);
    setClassId(item.classId);
    setSubjectId(item.subjectId);
    setAtpId(item.atpId || '');
  };

  useEffect(() => {
    if (!activeAsm) return;
    const next: Record<string, number> = {};
    targetStudents.forEach((st) => {
      const g = grades.find((x) => x.assessmentId === activeAsm.id && x.studentId === st.id);
      next[st.id] = g ? g.nilai : 0;
    });
    setScoreMap(next);
  }, [activeAsm?.id, students.length]);

  // Mode awal: rubrik bila asesmen ini sudah punya rincian rubrik, atau praktik bengkel yang belum punya nilai sama sekali.
  // Asesmen berisi nilai langsung tidak dialihkan otomatis agar nilai yang sudah ada tidak tertimpa.
  useEffect(() => {
    if (!activeAsm) return;
    const own = grades.filter((g) => g.assessmentId === activeAsm.id);
    const hasRubric = own.some((g) => g.detailRubrik && Object.keys(g.detailRubrik).length > 0);
    setInputMode(hasRubric || (activeAsm.jenis === 'Praktik Bengkel' && own.length === 0) ? 'rubrik' : 'langsung');
  }, [activeAsm?.id]);

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!judul.trim()) return;
          // Asesmen baru mengambil KKM dari acuan mata pelajaran + tingkat kelas (bukan menyalin asesmen yang sedang dipilih).
          const base = editingId ? assessments.find((a) => a.id === editingId) : undefined;
          const subjFinal = subjectId || subjects[0]?.id || '';
          const clsFinal = classId || classes[0]?.id || '';
          const refKkm = kktpFor(
            subjects.find((x) => x.id === subjFinal),
            classes.find((c) => c.id === clsFinal)?.tingkat
          )?.kkm;
          const unchanged = !!base && base.subjectId === subjFinal && base.classId === clsFinal;
          const payload: Assessment = {
            id: editingId || uid('asm'),
            judul,
            jenis,
            subjectId: subjFinal,
            classId: clsFinal,
            atpId: atpValue,
            tanggal: base?.tanggal || todayISO(),
            bobot: base?.bobot ?? 30,
            skorMaks: base?.skorMaks ?? 100,
            kktp: unchanged && base ? base.kktp : refKkm ?? base?.kktp ?? defaultKktp,
            rubrikTsm: base?.rubrikTsm || { ...DEFAULT_RUBRIC_WEIGHTS },
          };

          if (editingId) {
            onUpdate(payload);
          } else {
            onAddAssessment(payload);
            setSelectedAsmId(payload.id);
          }
          resetForm();
        }}
        className={`p-5 rounded-2xl border grid grid-cols-1 md:grid-cols-6 gap-3 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}
      >
        <input required className={`${inputCls} md:col-span-2`} placeholder="Judul Asesmen (cth: Uji Praktik Tune Up Injeksi)" value={judul} onChange={(e) => setJudul(e.target.value)} />
        <select className={inputCls} value={jenis} onChange={(e) => setJenis(e.target.value as any)}>
          {['Praktik Bengkel', 'Formatif', 'Sumatif', 'Diagnostik', 'Proyek', 'Sikap Kerja'].map((j) => (
            <option key={j} value={j}>{j}</option>
          ))}
        </select>
        <select className={inputCls} value={classId || classes[0]?.id || ''} onChange={(e) => setClassId(e.target.value)}>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.namaKelas}</option>)}
        </select>
        <select
          className={`${inputCls} md:col-span-2`}
          aria-label="Mata pelajaran asesmen"
          value={subjectFormId}
          onChange={(e) => {
            setSubjectId(e.target.value);
            setAtpId('');
          }}
        >
          {subjects.map((x) => <option key={x.id} value={x.id}>{x.namaMapel}</option>)}
        </select>
        <select
          className={`${inputCls} md:col-span-4`}
          aria-label="Tujuan pembelajaran (ATP) asesmen, opsional"
          value={atpValue}
          onChange={(e) => setAtpId(e.target.value)}
        >
          <option value="">{availableAtps.length ? '— ATP: tidak dikaitkan —' : '— Belum ada ATP untuk mata pelajaran ini —'}</option>
          {availableAtps.map((a) => (
            <option key={a.id} value={a.id}>
              {a.kodeTp} — {a.tujuanPembelajaran.length > 70 ? `${a.tujuanPembelajaran.slice(0, 70)}…` : a.tujuanPembelajaran}
            </option>
          ))}
        </select>
        <div className="flex gap-2 md:col-span-2">
          <button type="submit" className="flex-1 px-4 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm min-h-[44px]">
            {editingId ? 'Simpan Perubahan Asesmen' : '+ Buat Asesmen'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className={`px-3.5 py-2.5 rounded-xl border text-sm font-semibold min-h-[44px] ${
                dark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Batal
            </button>
          )}
        </div>
      </form>

      {assessments.length > 0 && (
        <div className={`p-5 rounded-2xl border space-y-4 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              className={`${inputCls} max-w-md font-semibold`}
              value={activeAsm?.id || ''}
              onChange={(e) => setSelectedAsmId(e.target.value)}
            >
              {assessments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.judul} ({a.jenis} — {classes.find((c) => c.id === a.classId)?.namaKelas || ''})
                </option>
              ))}
            </select>
            <div className="flex flex-wrap items-center gap-2">
              {activeAsm && (
                <div className="inline-flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEdit(activeAsm)}
                    className="p-2 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-lg inline-flex items-center gap-1.5 text-xs font-bold"
                    title="Edit Asesmen"
                  >
                    <Edit3 size={15} />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAssessment(activeAsm.id)}
                    className="px-3.5 py-2.5 rounded-xl border border-rose-500/40 text-rose-600 text-xs font-bold"
                  >
                    Hapus Asesmen
                  </button>
                </div>
              )}
              {inputMode === 'langsung' && (
                <button
                  type="button"
                  onClick={() => {
                    if (!activeAsm) return;
                    const list: GradeRecord[] = targetStudents.map((st) => {
                      const prev = grades.find((g) => g.assessmentId === activeAsm.id && g.studentId === st.id);
                      const nilai = clampNumber(scoreMap[st.id] ?? 0, 0, activeAsm.skorMaks || 100);
                      return {
                        id: prev?.id || uid('grd'),
                        assessmentId: activeAsm.id,
                        studentId: st.id,
                        nilai,
                        // rincian rubrik hanya dipertahankan bila nilainya tidak diubah
                        detailRubrik: prev && prev.nilai === nilai ? prev.detailRubrik : undefined,
                        catatan: prev?.catatan || '',
                      };
                    });
                    onSaveGrades(activeAsm.id, list);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#178C8C] text-white text-xs font-bold min-h-[44px]"
                >
                  Simpan Semua Nilai
                </button>
              )}
            </div>
          </div>

          {activeAsm && (
            <p className="text-xs text-slate-500">
              {activeSubject?.namaMapel || 'Mata pelajaran'} • KKTP/KKM asesmen ini: <strong>{activeAsm.kktp}</strong>
              {activeKktp?.tkm != null && (
                <>
                  {' '}• TKM: <strong>{activeKktp.tkm}</strong>
                </>
              )}
              {activeKktp?.kkm != null && activeKktp.kkm !== activeAsm.kktp && (
                <span className="text-amber-700 dark:text-amber-300">
                  {' '}• Acuan formulir kelas {activeTingkat}: KKM {activeKktp.kkm} (asesmen ini memakai nilai yang tersimpan saat dibuat; ubah kelas/mata pelajaran lewat Edit untuk menyegarkan)
                </span>
              )}
            </p>
          )}
          {activeAsm && (
            <div role="group" aria-label="Cara input nilai" className="inline-flex gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800 w-fit">
              {(
                [
                  ['langsung', 'Nilai langsung'],
                  ['rubrik', 'Rubrik praktik'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={inputMode === mode}
                  onClick={() => setInputMode(mode)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold min-h-[40px] transition-all ${
                    inputMode === mode ? 'bg-[#173B70] text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {inputMode === 'rubrik' && activeAsm ? (
            <PracticalRubricPanel
              assessment={activeAsm}
              students={targetStudents}
              grades={grades}
              kktp={activeAsm.kktp || defaultKktp}
              dark={dark}
              onSave={(list) => onSaveGrades(activeAsm.id, list)}
              onUpdateWeights={(w) => onUpdate({ ...activeAsm, rubrikTsm: w })}
            />
          ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {targetStudents.map((st) => {
              const val = scoreMap[st.id] ?? 0;
              const tuntas = val >= (activeAsm?.kktp || defaultKktp);
              return (
                <div key={st.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-sm">{st.namaLengkap}</p>
                    <p className="text-xs text-slate-500">NIS: {st.nis}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${tuntas ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      {tuntas ? 'Tuntas' : 'Belum Tuntas'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={val}
                      onChange={(e) => setScoreMap((prev) => ({ ...prev, [st.id]: clampNumber(e.target.value, 0, 100) }))}
                      className={`w-24 px-3 py-2 rounded-xl border text-center font-bold text-sm ${dark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      )}
    </div>
  );
};
