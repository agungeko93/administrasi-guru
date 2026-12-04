/** Layar Identitas Guru dan satuan pendidikan. */
import React, { useEffect, useState } from 'react';
import { SchoolLogo } from '../../components/layout/SchoolBranding';
import type { TeacherProfile } from '../../types';
import { resizeImageToDataUrl } from '../../utils/storage';

export const TeacherIdentityView: React.FC<{
  teacher: TeacherProfile;
  dark: boolean;
  onSave: (t: TeacherProfile) => void;
}> = ({ teacher, dark, onSave }) => {
  const [form, setForm] = useState<TeacherProfile>(teacher);
  useEffect(() => setForm(teacher), [teacher]);

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;

  const [photoError, setPhotoError] = useState('');

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setPhotoError('');
    if (file.size > 15 * 1024 * 1024) {
      setPhotoError('Ukuran file terlalu besar (maksimal 15 MB).');
      input.value = '';
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setForm((f) => ({ ...f, fotoUrl: dataUrl }));
    } catch (err: any) {
      setPhotoError(err?.message || 'Foto tidak dapat diproses.');
    } finally {
      input.value = '';
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(form);
      }}
      className={`p-6 rounded-2xl border space-y-6 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-4 border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center border">
            {form.fotoUrl ? <img src={form.fotoUrl} alt="Foto" className="w-full h-full object-cover" /> : <SchoolLogo size={44} />}
          </div>
          <div>
            <h3 className="font-bold text-lg">Identitas Guru & Satuan Pendidikan</h3>
            <p className="text-xs text-slate-500">Data ini otomatis digunakan pada Kop Surat & Tanda Tangan Dokumen Cetak.</p>
          </div>
        </div>
        <label className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700">
          Unggah Foto Profil
          <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
        </label>
        {photoError && (
          <p className="text-xs font-semibold text-rose-600 dark:text-rose-300 w-full sm:w-auto" role="alert">
            {photoError}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold mb-1">Gelar Depan</label>
          <input className={inputCls} value={form.gelarDepan} onChange={(e) => setForm({ ...form, gelarDepan: e.target.value })} placeholder="Contoh: Drs." />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Nama Lengkap *</label>
          <input required className={inputCls} value={form.namaLengkap} onChange={(e) => setForm({ ...form, namaLengkap: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Gelar Belakang</label>
          <input className={inputCls} value={form.gelarBelakang} onChange={(e) => setForm({ ...form, gelarBelakang: e.target.value })} placeholder="Contoh: S.Pd., Gr." />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">NIP</label>
          <input className={inputCls} value={form.nip} onChange={(e) => setForm({ ...form, nip: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">NUPTK</label>
          <input className={inputCls} value={form.nuptk} onChange={(e) => setForm({ ...form, nuptk: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Pangkat / Golongan</label>
          <input className={inputCls} value={form.pangkatGolongan} onChange={(e) => setForm({ ...form, pangkatGolongan: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Jabatan</label>
          <input className={inputCls} value={form.jabatan} onChange={(e) => setForm({ ...form, jabatan: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Konsentrasi Keahlian</label>
          <input className={inputCls} value={form.konsentrasiKeahlian} onChange={(e) => setForm({ ...form, konsentrasiKeahlian: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Tahun Ajaran Aktif</label>
          <input className={inputCls} value={form.tahunAjaran} onChange={(e) => setForm({ ...form, tahunAjaran: e.target.value })} />
        </div>
      </div>

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold mb-1">Nama Sekolah *</label>
          <input required className={inputCls} value={form.namaSekolah} onChange={(e) => setForm({ ...form, namaSekolah: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">NPSN</label>
          <input className={inputCls} value={form.npsn} onChange={(e) => setForm({ ...form, npsn: e.target.value })} />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold mb-1">Alamat Sekolah</label>
          <input className={inputCls} value={form.alamatSekolah} onChange={(e) => setForm({ ...form, alamatSekolah: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Nama Kepala Sekolah</label>
          <input className={inputCls} value={form.kepalaSekolah} onChange={(e) => setForm({ ...form, kepalaSekolah: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">NIP Kepala Sekolah</label>
          <input className={inputCls} value={form.nipKepalaSekolah} onChange={(e) => setForm({ ...form, nipKepalaSekolah: e.target.value })} />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          className="px-6 py-3 rounded-xl bg-[#173B70] hover:bg-blue-900 text-white font-semibold text-sm shadow-sm min-h-[44px]"
        >
          Simpan Perubahan Identitas
        </button>
      </div>
    </form>
  );
};
