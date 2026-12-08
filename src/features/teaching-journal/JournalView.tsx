/** Layar Jurnal Mengajar harian. */
import React, { useState } from 'react';
import { Edit3, Printer, Trash2 } from 'lucide-react';
import type { ATPItem, SchoolClass, Subject, TeacherProfile, TeachingJournal } from '../../types';
import { todayISO } from '../../utils/date';
import { uid } from '../../utils/id';

export const JournalView: React.FC<{
  journals: TeachingJournal[];
  classes: SchoolClass[];
  subjects: Subject[];
  atps: ATPItem[];
  teacher: TeacherProfile;
  dark: boolean;
  onAdd: (j: TeachingJournal) => void;
  onUpdate: (j: TeachingJournal) => void;
  onDelete: (id: string) => void;
  onOpenPrint: (title: string, content: React.ReactNode) => void;
}> = ({ journals, classes, subjects, atps, dark, onAdd, onUpdate, onDelete, onOpenPrint }) => {
  const [tanggal, setTanggal] = useState(todayISO());
  const [jamKe, setJamKe] = useState('1 - 6');
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [materi, setMateri] = useState('');
  const [kegiatan, setKegiatan] = useState('');
  const [catatan, setCatatan] = useState('');
  const [atpId, setAtpId] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  // ATP opsional: hanya ATP milik mata pelajaran yang dipilih. Nilai yang tidak cocok dianggap "tidak dikaitkan".
  const subjectFinal = subjectId || subjects[0]?.id || '';
  const availableAtps = atps.filter((a) => a.subjectId === subjectFinal).sort((a, b) => a.urutan - b.urutan);
  const atpValue = availableAtps.some((a) => a.id === atpId) ? atpId : '';

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;
  const resetForm = () => {
  setEditingId(null);
  setTanggal(todayISO());
  setJamKe('1 - 6');
  setClassId(classes[0]?.id || '');
  setSubjectId(subjects[0]?.id || '');
  setMateri('');
  setKegiatan('');
  setCatatan('');
  setAtpId('');
};

const handleEdit = (item: TeachingJournal) => {
  setEditingId(item.id);
  setTanggal(item.tanggal);
  setJamKe(item.jamKe);
  setClassId(item.classId);
  setSubjectId(item.subjectId);
  setMateri(item.materi);
  setKegiatan(item.kegiatan);
  setCatatan(item.catatan || '');
  setAtpId(item.atpId || '');
};

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="font-bold text-base">Jurnal Kegiatan Mengajar Harian</h3>
        <button
          onClick={() =>
            onOpenPrint(
              'JURNAL KEGIATAN MENGAJAR GURU',
              <table className="w-full border-collapse border border-slate-800 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-800 p-2">Tanggal / Jam</th>
                    <th className="border border-slate-800 p-2">Kelas</th>
                    <th className="border border-slate-800 p-2">Materi & Kegiatan</th>
                    <th className="border border-slate-800 p-2">Catatan Refleksi</th>
                  </tr>
                </thead>
                <tbody>
                  {journals.map((j) => (
                    <tr key={j.id}>
                      <td className="border border-slate-800 p-2">{j.tanggal} (Jam {j.jamKe})</td>
                      <td className="border border-slate-800 p-2">{classes.find((c) => c.id === j.classId)?.namaKelas || '-'}</td>
                      <td className="border border-slate-800 p-2"><strong>{j.materi}</strong><br />{j.kegiatan}</td>
                      <td className="border border-slate-800 p-2">{j.catatan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          }
          className="px-4 py-2.5 rounded-xl bg-[#178C8C] text-white text-xs font-semibold flex items-center gap-2 min-h-[44px]"
        >
          <Printer size={16} /> Cetak Jurnal
        </button>
      </div>

            <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!materi.trim()) return;
          const base = editingId ? journals.find((j) => j.id === editingId) : undefined;
          const payload: TeachingJournal = {
            id: editingId || uid('jrn'),
            tanggal,
            jamKe,
            classId: classId || classes[0]?.id || '',
            subjectId: subjectId || subjects[0]?.id || '',
            atpId: atpValue,
            materi,
            kegiatan,
            hadir: base?.hadir ?? 0,
            tidakHadir: base?.tidakHadir ?? 0,
            catatan,
            tindakLanjut: base?.tindakLanjut ?? '',
          };

          if (editingId) {
            onUpdate(payload);
          } else {
            onAdd(payload);
          }
          resetForm();
        }}
        className={`p-5 rounded-2xl border space-y-4 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold mb-1">Tanggal Mengajar</label>
            <input type="date" className={inputCls} value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Jam Pelajaran Ke-</label>
            <input className={inputCls} placeholder="Contoh: 1 - 6" value={jamKe} onChange={(e) => setJamKe(e.target.value)} />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Kelas</label>
            <select className={inputCls} value={classId || classes[0]?.id || ''} onChange={(e) => setClassId(e.target.value)}>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.namaKelas}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Mata Pelajaran</label>
            <select
              className={inputCls}
              value={subjectFinal}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setAtpId('');
              }}
            >
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.namaMapel}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="jrn-atp" className="block text-[11px] font-semibold mb-1">Tujuan Pembelajaran (ATP) — opsional</label>
          <select id="jrn-atp" className={inputCls} value={atpValue} onChange={(e) => setAtpId(e.target.value)}>
            <option value="">{availableAtps.length ? '— Tidak dikaitkan —' : '— Belum ada ATP untuk mata pelajaran ini —'}</option>
            {availableAtps.map((a) => (
              <option key={a.id} value={a.id}>
                {a.kodeTp} — {a.tujuanPembelajaran.length > 70 ? `${a.tujuanPembelajaran.slice(0, 70)}…` : a.tujuanPembelajaran}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold mb-1">Topik / Materi Pembelajaran Hari Ini *</label>
          <input required className={inputCls} placeholder="Contoh: Praktik Penyetelan Celah Katup Sepeda Motor 4-Tak" value={materi} onChange={(e) => setMateri(e.target.value)} />
        </div>
        <div>
          <label className="block text-[11px] font-semibold mb-1">Uraian Kegiatan Belajar & Praktik Bengkel</label>
          <textarea rows={2} className={`w-full p-3 rounded-xl border text-sm ${dark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'}`} placeholder="Ringkasan aktivitas siswa, penggunaan alat, dan pencapaian target..." value={kegiatan} onChange={(e) => setKegiatan(e.target.value)} />
        </div>
        <div>
          <label className="block text-[11px] font-semibold mb-1">Catatan Refleksi / Tindak Lanjut</label>
          <input className={inputCls} placeholder="Catatan kendala teknis atau tindak lanjut pertemuan berikutnya" value={catatan} onChange={(e) => setCatatan(e.target.value)} />
        </div>
        <div className="flex gap-2">
    <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm min-h-[44px]">
      {editingId ? 'Simpan Perubahan Jurnal' : '+ Simpan Jurnal Mengajar'}
    </button>
    {editingId && (
      <button type="button" onClick={resetForm} className="px-4 py-2.5 rounded-xl border text-sm font-semibold min-h-[44px]">
        Batal
      </button>
    )}
  </div>
      </form>
          <div className="space-y-3">
        {journals.map((j) => (
          <div key={j.id} className={`p-4 rounded-2xl border flex items-start justify-between gap-4 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
            <div>
              <span className="text-xs font-bold text-[#178C8C]">
                {j.tanggal} • Jam {j.jamKe} • {classes.find((c) => c.id === j.classId)?.namaKelas || '-'}
              </span>
              <h4 className="font-bold text-sm mt-1">{j.materi}</h4>
              <p className="text-xs text-slate-500 mt-1">{j.kegiatan}</p>
              {j.catatan && <p className="text-xs text-amber-600 mt-1">Catatan: {j.catatan}</p>}
            </div>
           <div className="inline-flex items-center gap-1 shrink-0">
    <button
      type="button"
      onClick={() => handleEdit(j)}
      className="p-2 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-lg"
      title="Edit Jurnal"
    >
      <Edit3 size={16} />
    </button>
    <button onClick={() => onDelete(j.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg">
      <Trash2 size={15} />
    </button>
  </div>
          </div>
        ))}
      </div>
    </div>
  );
};
