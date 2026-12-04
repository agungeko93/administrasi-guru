/** Layar Remedial dan Pengayaan. */
import React, { useState } from 'react';
import { Edit3, Trash2 } from 'lucide-react';
import type { ATPItem, Assessment, FollowUpRecord, GradeRecord, Student } from '../../types';
import { todayISO } from '../../utils/date';
import { clampNumber } from '../../utils/format';
import { uid } from '../../utils/id';

export const FollowUpView: React.FC<{
  followUps: FollowUpRecord[];
  students: Student[];
  assessments: Assessment[];
  grades: GradeRecord[];
  atps: ATPItem[];
  kktpDefault: number;
  dark: boolean;
  onAdd: (f: FollowUpRecord) => void;
  onUpdate: (f: FollowUpRecord) => void;
  onDelete: (id: string) => void;
}> = ({ followUps, students, assessments, grades, atps, dark, onAdd, onUpdate, onDelete }) => {
  const [studentId, setStudentId] = useState(students?.[0]?.id || '');
  const [jenis, setJenis] = useState<'Remedial' | 'Pengayaan'>('Remedial');
  const [program, setProgram] = useState('');
  const [nilaiAkhir, setNilaiAkhir] = useState(80);
  const [editingId, setEditingId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setStudentId(students?.[0]?.id || '');
    setJenis('Remedial');
    setProgram('');
    setNilaiAkhir(80);
  };

  const handleEdit = (item: FollowUpRecord) => {
    setEditingId(item.id);
    setStudentId(item.studentId);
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
          const prevGrade = grades.find((g) => g.studentId === targetSt)?.nilai || 0;
          const existingItem = editingId ? followUps.find((f) => f.id === editingId) : undefined;

          const payload: FollowUpRecord = {
            id: editingId || uid('fu'),
            studentId: targetSt,
            assessmentId: existingItem?.assessmentId || assessments?.[0]?.id || '',
            atpId: existingItem?.atpId || atps?.[0]?.id || '',
            jenis,
            nilaiAwal: existingItem?.nilaiAwal ?? prevGrade,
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
        <select className={inputCls} value={studentId || students?.[0]?.id || ''} onChange={(e) => setStudentId(e.target.value)}>
          {students.map((s) => <option key={s.id} value={s.id}>{s.namaLengkap}</option>)}
        </select>
        <select className={inputCls} value={jenis} onChange={(e) => setJenis(e.target.value as any)}>
          <option value="Remedial">Program Remedial</option>
          <option value="Pengayaan">Program Pengayaan</option>
        </select>
        <input required className={`${inputCls} md:col-span-2`} placeholder="Bentuk Kegiatan (cth: Bimbingan praktik penyetelan katup)" value={program} onChange={(e) => setProgram(e.target.value)} />
        <div className="flex gap-2">
          <input type="number" min={0} max={100} className={inputCls} value={nilaiAkhir} onChange={(e) => setNilaiAkhir(clampNumber(e.target.value, 0, 100))} title="Nilai Akhir (0-100)" />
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
