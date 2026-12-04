/** Layar Kelas (rombel) dan Peserta Didik. */
import React, { useState } from 'react';
import { Edit3, Search, Trash2, Upload } from 'lucide-react';
import type { AppSettings, SchoolClass, Student } from '../../types';
import { uid } from '../../utils/id';

export const ClassesStudentsView: React.FC<{
  classes: SchoolClass[];
  students: Student[];
  settings: AppSettings;
  dark: boolean;
  onAddClass: (c: SchoolClass) => void;
  onUpdateClass: (c: SchoolClass) => void;
  onDeleteClass: (id: string) => void;
  onAddStudent: (s: Student) => void;
  onUpdateStudent: (s: Student) => void;
  onBulkImportStudents: (list: Student[]) => void;
  onDeleteStudent: (id: string) => void;
}> = ({
  classes,
  students,
  settings,
  dark,
  onAddClass,
  onUpdateClass,
  onDeleteClass,
  onAddStudent,
  onUpdateStudent,
  onBulkImportStudents,
  onDeleteStudent,
}) => {
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [namaKelas, setNamaKelas] = useState('');
  const [tingkat, setTingkat] = useState<'X' | 'XI' | 'XII'>('X');
  const [waliKelas, setWaliKelas] = useState('');

  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [nis, setNis] = useState('');
  const [namaSiswa, setNamaSiswa] = useState('');
  const [jk, setJk] = useState<'L' | 'P'>('L');
  const [studentClassId, setStudentClassId] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [studentError, setStudentError] = useState('');
  const [dupAck, setDupAck] = useState('');
  const [bulkError, setBulkError] = useState('');
  const [bulkAck, setBulkAck] = useState('');

  const resetClassForm = () => {
    setEditingClassId(null);
    setNamaKelas('');
    setTingkat('X');
    setWaliKelas('');
  };

  const resetStudentForm = () => {
    setEditingStudentId(null);
    setNis('');
    setNamaSiswa('');
    setJk('L');
    setStudentError('');
    setDupAck('');
  };

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;

  const filteredStudents = students.filter((s) => {
    const matchClass = selectedClass === 'ALL' || s.classId === selectedClass;
    const matchSearch =
      s.namaLengkap.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.nis.toLowerCase().includes(searchQuery.toLowerCase());
    return matchClass && matchSearch;
  });

  const handleBulkParse = () => {
    const targetCls = studentClassId || classes[0]?.id || '';
    if (!targetCls) return;
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: Student[] = lines.map((line, idx) => {
      const parts = line.split(/[,;\t]/).map((p) => p.trim());
      return {
        id: uid('std'),
        nis: parts[0] || `NIS-${Date.now()}-${idx}`,
        nisn: parts[2] || '',
        namaLengkap: parts[1] || parts[0],
        jenisKelamin: parts[3]?.toUpperCase() === 'P' ? 'P' : 'L',
        classId: targetCls,
        statusAktif: 'Aktif',
        keterangan: '',
      };
    });
    if (parsed.length > 0) {
      // NIS ganda dalam satu kelas: diperingatkan dulu, impor baru jalan pada klik kedua
      const seen = new Set<string>();
      let dupCount = 0;
      parsed.forEach((x) => {
        const k = x.nis.trim();
        if (seen.has(k) || students.some((s) => s.classId === targetCls && s.nis.trim() === k)) dupCount++;
        seen.add(k);
      });
      const key = `${targetCls}|${parsed.length}|${dupCount}|${bulkText.length}`;
      if (dupCount > 0 && bulkAck !== key) {
        setBulkError(
          `${dupCount} NIS sudah ada di kelas ini atau ganda di dalam daftar tempelan. Periksa kembali, atau klik Proses Impor sekali lagi untuk tetap mengimpor.`
        );
        setBulkAck(key);
        return;
      }
      setBulkError('');
      setBulkAck('');
      onBulkImportStudents(parsed);
      setBulkText('');
      setShowBulkModal(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className={`p-5 rounded-2xl border ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
        <h3 className="font-bold text-base mb-1">Rombongan Belajar / Kelas TSM</h3>
        <p className="text-xs text-slate-500 mb-4">Kelas X otomatis terhubung ke Fase E, sedangkan Kelas XI & XII terhubung ke Fase F.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!namaKelas.trim()) return;
            const payload: SchoolClass = {
              id: editingClassId || uid('cls'),
              namaKelas,
              tingkat,
              fase: tingkat === 'X' ? 'E' : 'F',
              tahunAjaran: settings.tahunAjaran,
              semester: settings.semester,
              waliKelas,
            };
            if (editingClassId) {
              onUpdateClass(payload);
            } else {
              onAddClass(payload);
            }
            resetClassForm();
          }}
          className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-5"
        >
          <div>
            <label className="block text-[11px] font-semibold mb-1">Nama Kelas *</label>
            <input className={inputCls} placeholder="Contoh: X TSM 1 / XI TSM 1" value={namaKelas} onChange={(e) => setNamaKelas(e.target.value)} required />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Tingkat & Fase *</label>
            <select className={inputCls} value={tingkat} onChange={(e) => setTingkat(e.target.value as any)}>
              <option value="X">Kelas X (Fase E)</option>
              <option value="XI">Kelas XI (Fase F)</option>
              <option value="XII">Kelas XII (Fase F)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Wali Kelas (Opsional)</label>
            <input className={inputCls} placeholder="Nama Wali Kelas" value={waliKelas} onChange={(e) => setWaliKelas(e.target.value)} />
          </div>
          <div className="flex items-end gap-2">
            <button type="submit" className="flex-1 px-4 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm min-h-[44px]">
              {editingClassId ? 'Update' : '+ Tambah Kelas'}
            </button>
            {editingClassId && (
              <button type="button" onClick={resetClassForm} className="px-3 py-2.5 rounded-xl border text-xs font-semibold min-h-[44px]">
                Batal
              </button>
            )}
          </div>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {classes.map((c) => {
            const count = students.filter((s) => s.classId === c.id).length;
            return (
              <div
                key={c.id}
                className={`p-4 rounded-xl border flex items-center justify-between ${
                  dark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div>
                  <h4 className="font-bold text-sm">{c.namaKelas}</h4>
                  <p className="text-xs text-slate-500">Kelas {c.tingkat} • Fase {c.fase} • {count} Siswa</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingClassId(c.id);
                      setNamaKelas(c.namaKelas);
                      setTingkat(c.tingkat);
                      setWaliKelas(c.waliKelas || '');
                    }}
                    className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg"
                    title="Edit Kelas"
                  >
                    <Edit3 size={16} />
                  </button>
                  <button type="button" onClick={() => onDeleteClass(c.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg" title="Hapus Kelas">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className={`p-5 rounded-2xl border space-y-4 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-base">Daftar Peserta Didik ({filteredStudents.length})</h3>
            <p className="text-xs text-slate-500">Tambahkan peserta didik satu per satu atau salin-tempel langsung dari daftar Excel.</p>
          </div>
          <button
            onClick={() => setShowBulkModal(!showBulkModal)}
            className="px-4 py-2 rounded-xl bg-[#178C8C] text-white text-xs font-semibold flex items-center gap-2 min-h-[44px]"
          >
            <Upload size={15} /> Impor Massal (Copy-Paste Excel)
          </button>
        </div>

        {showBulkModal && (
          <div className="p-4 rounded-xl border border-teal-500/40 bg-teal-500/5 space-y-3">
            <p className="text-xs font-semibold">
              Tempel daftar siswa dari Excel (Format per baris: <code>NIS, Nama Lengkap, NISN, L/P</code>):
            </p>
            <select
              className={inputCls}
              value={studentClassId || classes[0]?.id || ''}
              onChange={(e) => setStudentClassId(e.target.value)}
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.namaKelas}</option>
              ))}
            </select>
            <textarea
              rows={4}
              className={`w-full p-3 rounded-xl border text-xs font-mono ${dark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'}`}
              placeholder={'241010, Rizky Ramadhan, 0081234510, L\n241011, Wahyu Setiawan, 0081234511, L'}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
            />
            {bulkError && (
              <div className="p-3 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-200 text-xs font-semibold" role="alert">
                {bulkError}
              </div>
            )}
            <div className="flex gap-2">
              <button onClick={handleBulkParse} className="px-4 py-2 rounded-xl bg-[#173B70] text-white text-xs font-semibold">
                Proses Impor
              </button>
              <button onClick={() => setShowBulkModal(false)} className="px-4 py-2 rounded-xl border text-xs">
                Tutup
              </button>
            </div>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const targetCls = studentClassId || classes[0]?.id;
            if (!targetCls || !namaSiswa.trim()) return;
            const nisClean = nis.trim();
            const dup = students.find((s) => s.id !== editingStudentId && s.classId === targetCls && s.nis.trim() === nisClean);
            const dupKey = `${targetCls}|${nisClean}`;
            if (dup && dupAck !== dupKey) {
              setStudentError(
                `NIS ${nisClean} sudah dipakai oleh ${dup.namaLengkap} di kelas ini. Periksa kembali, atau klik tombol simpan sekali lagi untuk tetap menyimpan.`
              );
              setDupAck(dupKey);
              return;
            }
            setStudentError('');
            setDupAck('');
            const existing = students.find((s) => s.id === editingStudentId);
            const payload: Student = {
              id: editingStudentId || uid('std'),
              nis: nisClean,
              nisn: existing?.nisn || '',
              namaLengkap: namaSiswa,
              jenisKelamin: jk,
              classId: targetCls,
              statusAktif: existing?.statusAktif || 'Aktif',
              keterangan: existing?.keterangan || '',
            };
            if (editingStudentId) {
              onUpdateStudent(payload);
            } else {
              onAddStudent(payload);
            }
            resetStudentForm();
          }}
          className="grid grid-cols-1 sm:grid-cols-5 gap-3"
        >
          <div>
            <label className="block text-[11px] font-semibold mb-1">NIS *</label>
            <input className={inputCls} placeholder="Nomor Induk" value={nis} onChange={(e) => setNis(e.target.value)} required />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold mb-1">Nama Lengkap Peserta Didik *</label>
            <input className={inputCls} placeholder="Nama sesuai rapor/ijazah" value={namaSiswa} onChange={(e) => setNamaSiswa(e.target.value)} required />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Kelas *</label>
            <select className={inputCls} value={studentClassId || classes[0]?.id || ''} onChange={(e) => setStudentClassId(e.target.value)}>
              <option value="">-- Pilih Kelas --</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.namaKelas}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">L/P & Simpan</label>
            <div className="flex gap-2">
              <select className={inputCls} value={jk} onChange={(e) => setJk(e.target.value as any)}>
                <option value="L">L</option>
                <option value="P">P</option>
              </select>
              <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm shrink-0">
                {editingStudentId ? 'Update' : '+ Tambah'}
              </button>
              {editingStudentId && (
                <button type="button" onClick={resetStudentForm} className="px-3 py-2.5 rounded-xl border text-xs font-semibold shrink-0">
                  Batal
                </button>
              )}
            </div>
          </div>
        </form>
        {studentError && (
          <div className="p-3 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-200 text-xs font-semibold" role="alert">
            {studentError}
          </div>
        )}

        <div className="flex flex-wrap gap-3 pt-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={16} className="absolute left-3.5 top-3.5 text-slate-400" />
            <input
              className={`${inputCls} pl-10`}
              placeholder="Cari nama peserta didik atau NIS..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <select
            className={`${inputCls} w-auto`}
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
          >
            <option value="ALL">Semua Kelas ({students.length})</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.namaKelas}</option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className={`text-xs uppercase ${dark ? 'bg-slate-900 text-slate-300' : 'bg-slate-100 text-slate-700'}`}>
              <tr>
                <th className="p-3">NIS</th>
                <th className="p-3">Nama Lengkap</th>
                <th className="p-3">L/P</th>
                <th className="p-3">Kelas</th>
                <th className="p-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredStudents.map((st) => (
                <tr key={st.id}>
                  <td className="p-3 font-mono text-xs">{st.nis}</td>
                  <td className="p-3 font-semibold">
                    {st.namaLengkap}
                    {st.statusAktif === 'Nonaktif' && (
                      <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">Nonaktif</span>
                    )}
                  </td>
                  <td className="p-3">{st.jenisKelamin}</td>
                  <td className="p-3">{classes.find((c) => c.id === st.classId)?.namaKelas || '-'}</td>
                  <td className="p-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onUpdateStudent({ ...st, statusAktif: st.statusAktif === 'Aktif' ? 'Nonaktif' : 'Aktif' })}
                        className="px-2 py-1 rounded-lg border text-[11px] font-semibold min-h-[32px]"
                        title="Peserta didik nonaktif tidak muncul di presensi, riwayat nilai tetap tersimpan"
                      >
                        {st.statusAktif === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingStudentId(st.id);
                          setNis(st.nis);
                          setNamaSiswa(st.namaLengkap);
                          setJk(st.jenisKelamin);
                          setStudentClassId(st.classId);
                        }}
                        className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg"
                        title="Edit Peserta Didik"
                      >
                        <Edit3 size={15} />
                      </button>
                      <button type="button" onClick={() => onDeleteStudent(st.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg" title="Hapus">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
