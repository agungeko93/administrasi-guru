/** Layar Remedial dan Pengayaan. */
import React, { useState } from 'react';
import { Edit3, Trash2 } from 'lucide-react';
import type { Assessment, FollowUpRecord, GradeRecord, Student } from '../../types';
import { todayISO } from '../../utils/date';
import { clampNumber } from '../../utils/format';
import { uid } from '../../utils/id';

export const FollowUpView: React.FC<{
  followUps: FollowUpRecord[];
  students: Student[];
  assessments: Assessment[];
  grades: GradeRecord[];
  kktpDefault: number;
  dark: boolean;
  onAdd: (f: FollowUpRecord) => void;
  onUpdate: (f: FollowUpRecord) => void;
  onDelete: (id: string) => void;
}> = ({ followUps, students, assessments, grades, dark, onAdd, onUpdate, onDelete }) => {
  const [studentId, setStudentId] = useState(students?.[0]?.id || '');
  const [jenis, setJenis] = useState<'Remedial' | 'Pengayaan'>('Remedial');
  const [assessmentId, setAssessmentId] = useState('');
  const [program, setProgram] = useState('');
  const [nilaiAkhir, setNilaiAkhir] = useState(80);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Asesmen terkait dipilih dari asesmen yang nilainya sudah ada untuk peserta didik itu; nilai awal dan ATP diturunkan darinya.
  const studentFinal = studentId || students?.[0]?.id || '';
  const gradeOf = (asmId: string): number | undefined => grades.find((g) => g.assessmentId === asmId && g.studentId === studentFinal)?.nilai;
  const studentAsms = assessments.filter((a) => gradeOf(a.id) !== undefined);
  const asmValue = studentAsms.some((a) => a.id === assessmentId) ? assessmentId : studentAsms[0]?.id || '';

  const resetForm = () => {
    setEditingId(null);
    setStudentId(students?.[0]?.id || '');
    setAssessmentId('');
    setJenis('Remedial');
    setProgram('');
    setNilaiAkhir(80);
  };

  const handleEdit = (item: FollowUpRecord) => {
    setEditingId(item.id);
    setStudentId(item.studentId);
    setAssessmentId(item.assessmentId || '');
    setJenis(item.jenis);
    setProgram(item.program);
    setNilaiAkhir(item.nilaiAkhir);
  };

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const targetSt = studentId || students?.[0]?.id;
          if (!targetSt || !program.trim()) return;
          const chosenAsm = assessments.find((a) => a.id === asmValue);
          const existingItem = editingId ? followUps.find((f) => f.id === editingId) : undefined;

          const payload: FollowUpRecord = {
            id: editingId || uid('fu'),
            studentId: targetSt,
            assessmentId: asmValue,
            atpId: chosenAsm?.atpId || '',
            jenis,
            nilaiAwal: chosenAsm ? gradeOf(chosenAsm.id) ?? 0 : existingItem?.nilaiAwal ?? 0,
            program,
            tanggalPelaksanaan: existingItem?.tanggalPelaksanaan || todayISO(),
            nilaiAkhir,
            catatan: existingItem?.catatan || '',
          };

          if (editingId) {
            onUpdate(payload);
          } else {
            onAdd(payload);
          }
          resetForm();
        }}
        className={`p-5 rounded-2xl border grid grid-cols-1 md:grid-cols-5 gap-3 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}
      >
        <select
          className={inputCls}
          aria-label="Peserta didik"
          value={studentFinal}
          onChange={(e) => {
            setStudentId(e.target.value);
            setAssessmentId('');
          }}
        >
          {students.map((s) => <option key={s.id} value={s.id}>{s.namaLengkap}</option>)}
        </select>
        <select className={inputCls} aria-label="Jenis program" value={jenis} onChange={(e) => setJenis(e.target.value as any)}>
          <option value="Remedial">Program Remedial</option>
          <option value="Pengayaan">Program Pengayaan</option>
        </select>
        <select
          className={`${inputCls} md:col-span-2`}
          aria-label="Asesmen terkait"
          value={asmValue}
          onChange={(e) => setAssessmentId(e.target.value)}
        >
          <option value="">{studentAsms.length ? '— Asesmen: tidak dikaitkan —' : '— Peserta didik ini belum punya nilai —'}</option>
          {studentAsms.map((a) => (
            <option key={a.id} value={a.id}>
              {a.judul} (nilai {gradeOf(a.id)})
            </option>
          ))}
        </select>
        <input required className={`${inputCls} md:col-span-2`} placeholder="Bentuk Kegiatan (cth: Bimbingan praktik penyetelan katup)" value={program} onChange={(e) => setProgram(e.target.value)} />
        <div className="flex flex-wrap items-center gap-2 md:col-span-6 md:justify-end">
          <label htmlFor="fu-nilai-akhir" className="text-xs font-semibold">Nilai akhir</label>
          <input id="fu-nilai-akhir" type="number" min={0} max={100} className={`${inputCls} w-24`} value={nilaiAkhir} onChange={(e) => setNilaiAkhir(clampNumber(e.target.value, 0, 100))} title="Nilai Akhir (0-100)" />
          <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm shrink-0">
            {editingId ? 'Simpan Perubahan' : '+ Simpan Program'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className={`px-3 py-2.5 rounded-xl border text-sm font-semibold shrink-0 ${
                dark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Batal
            </button>
          )}
        </div>
      </form>

      <div className="space-y-3">
        {followUps.map((f) => {
          const st = students.find((s) => s.id === f.studentId);
          return (
            <div
              key={f.id}
              className={`p-4 rounded-2xl border flex items-center justify-between gap-4 transition-colors ${
                editingId === f.id
                  ? 'border-[#178C8C] ring-1 ring-[#178C8C]'
                  : dark
                  ? 'bg-[#13203B] border-slate-800'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div>
                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${f.jenis === 'Remedial' ? 'bg-amber-100 text-amber-800' : 'bg-teal-100 text-teal-800'}`}>
                  {f.jenis} • {f.tanggalPelaksanaan}
                </span>
                <h4 className="font-bold text-sm mt-1">{st?.namaLengkap || 'Peserta Didik'} (Nilai Akhir: {f.nilaiAkhir})</h4>
                <p className="text-xs text-slate-500 mt-0.5">{f.program}</p>
              </div>
              <div className="inline-flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleEdit(f)}
                  className="p-2 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-lg"
                  title="Edit Data"
                >
                  <Edit3 size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(f.id)}
                  className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg"
                  title="Hapus Data"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
