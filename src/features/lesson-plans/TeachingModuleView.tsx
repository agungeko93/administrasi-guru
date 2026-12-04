/** Layar Perencanaan Pembelajaran Mendalam (dahulu Modul Ajar). */
import React, { useState } from 'react';
import { Edit3, Plus, Printer, Trash2 } from 'lucide-react';
import { RichTextEditor } from '../../RichTextEditor';
import { PlanField, PlanSection, PrinsipChips, SuggestChips, addPhrase } from './PlanParts';
import { PlanPrint } from './PlanPrint';
import type { ATPItem, AppSettings, CPAnalysis, LearningObjective, LearningOutcome, SchoolClass, Subject, TeacherProfile, TeachingModule } from '../../types';
import { DEFAULT_BIDANG_KEAHLIAN, DIMENSI_PROFIL, SISTEM_PENJADWALAN, alokasiRingkas, compareTp, cpTextForTp, faseOfTingkat, hasText, jamPelajaranText, planChecklist, semesterLabel } from '../../utils/curriculum';
import { todayISO } from '../../utils/date';
import { uid } from '../../utils/id';

export const TeachingModuleView: React.FC<{
  modules: TeachingModule[];
  subjects: Subject[];
  classes: SchoolClass[];
  atps: ATPItem[];
  tps: LearningObjective[];
  analyses: CPAnalysis[];
  cps: LearningOutcome[];
  teacher: TeacherProfile;
  settings: AppSettings;
  dark: boolean;
  onSave: (m: TeachingModule) => void;
  onDelete: (id: string) => void;
  onOpenPrint: (title: string, content: React.ReactNode, opts?: { kop?: boolean }) => void;
}> = ({ modules, subjects, classes, atps, tps, analyses, cps, teacher, settings, dark, onSave, onDelete, onOpenPrint }) => {
  const [editing, setEditing] = useState<TeachingModule | null>(null);
  const [formError, setFormError] = useState('');

  const set = (patch: Partial<TeachingModule>) => setEditing((prev) => (prev ? { ...prev, ...patch } : prev));

  const startNew = () => {
    const s = subjects[0];
    const tingkat = (s?.tingkat || 'X') as 'X' | 'XI' | 'XII';
    setFormError('');
    setEditing({
      id: uid('mod'),
      judulModul: '',
      subjectId: s?.id || '',
      classId: classes[0]?.id || '',
      atpId: '',
      tpId: '',
      fase: faseOfTingkat(tingkat),
      tingkat,
      semester: settings.semester,
      tahunAjaran: settings.tahunAjaran,
      alokasiWaktu: '4 Pertemuan (16 JP x 45 Menit)',
      bidangKeahlian: modules[0]?.bidangKeahlian || DEFAULT_BIDANG_KEAHLIAN,
      programKeahlian: s?.programKeahlian || '',
      konsentrasiKeahlian: s?.konsentrasiKeahlian || '',
      jpPerPertemuan: 4,
      menitPerJp: 45,
      jumlahPertemuan: 4,
      sistemPenjadwalan: modules[0]?.sistemPenjadwalan || 'Blok',
      idPesertaDidik: '',
      idMateriPelajaran: '',
      dimensiProfil: [],
      capaianPembelajaran: '',
      lintasDisiplin: '',
      tujuanPembelajaran: '',
      topikPembelajaran: '',
      praktikPedagogis: '',
      kemitraan: '',
      lingkunganBudaya: '',
      lingkunganRuangFisik: '',
      lingkunganRuangVirtual: '',
      pemanfaatanDigital: '',
      awalPrinsip: [],
      awalKegiatan: '',
      memahamiPrinsip: [],
      memahamiKegiatan: '',
      mengaplikasiPrinsip: [],
      mengaplikasiKegiatan: '',
      merefleksiPrinsip: [],
      merefleksiKegiatan: '',
      penutupPrinsip: [],
      penutupKegiatan: '',
      asesmenAwal: '',
      asesmenProses: '',
      asesmenAkhir: '',
      mediaSumber: '',
      remedialPengayaan: '',
      catatanMigrasi: '',
      schemaVersion: 2,
      status: 'Draft',
      updatedAt: todayISO(),
    });
  };

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;
  const cardCls = `rounded-2xl border ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`;

  const applySubject = (id: string) => {
    const s = subjects.find((x) => x.id === id);
    if (!s) return;
    set({
      subjectId: id,
      tingkat: s.tingkat,
      fase: faseOfTingkat(s.tingkat),
      programKeahlian: s.programKeahlian,
      konsentrasiKeahlian: s.konsentrasiKeahlian,
      tpId: '',
      atpId: '',
    });
  };

  const applyTp = (id: string) => {
    const tp = tps.find((x) => x.id === id);
    if (!tp) {
      set({ tpId: '', atpId: '' });
      return;
    }
    const atp = atps.find((a) => a.tpId === tp.id);
    set({
      tpId: tp.id,
      atpId: atp?.id || '',
      tingkat: tp.tingkat,
      fase: faseOfTingkat(tp.tingkat),
      tujuanPembelajaran: tp.rumusan,
      capaianPembelajaran: cpTextForTp(tp, analyses, cps),
    });
  };

  if (editing) {
    const checklist = planChecklist(editing);
    const missing = checklist.filter((c) => !c.ok);
    const done = checklist.length - missing.length;
    const subjectTps = tps.filter((x) => x.subjectId === editing.subjectId).sort(compareTp);
    const ta = (v: string) => `${inputCls} min-h-[88px]`;

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      setFormError('');
      if (!hasText(editing.judulModul)) {
        setFormError('Judul perencanaan wajib diisi.');
        return;
      }
      if (editing.status === 'Final' && missing.length > 0) {
        setFormError(`Status Final memerlukan semua butir wajib terisi. Belum lengkap: ${missing.map((x) => x.label).join('; ')}.`);
        return;
      }
      onSave({
        ...editing,
        fase: faseOfTingkat(editing.tingkat),
        alokasiWaktu: alokasiRingkas(editing),
        schemaVersion: 2,
        updatedAt: todayISO(),
      });
      setEditing(null);
    };

    return (
      <form onSubmit={handleSubmit} className={`${cardCls} p-5 sm:p-6 space-y-4`} aria-label="Formulir Perencanaan Pembelajaran Mendalam">
        <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800 gap-3">
          <div>
            <h3 className="font-bold text-lg">Perencanaan Pembelajaran Mendalam</h3>
            <p className="text-xs text-slate-500">Mengikuti kerangka Panduan Pembelajaran Mendalam: Identifikasi, Desain Pembelajaran, Pengalaman Belajar, Asesmen.</p>
          </div>
          <button type="button" onClick={() => setEditing(null)} className="text-xs px-3 py-1.5 rounded-lg border min-h-[36px]">
            Kembali
          </button>
        </div>

        {hasText(editing.catatanMigrasi) && (
          <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs space-y-2" role="note">
            <p className="font-bold text-amber-800 dark:text-amber-200">
              Catatan dari format Modul Ajar lama (tidak ikut tercetak)
            </p>
            <p className="text-slate-600 dark:text-slate-300">
              Bagian ini tidak punya padanan otomatis. Salin ke kolom yang sesuai di bawah (mis. kegiatan inti ke Memahami, Mengaplikasi, dan Merefleksi), lalu hapus catatan ini.
            </p>
            <pre className="whitespace-pre-wrap font-sans text-xs p-3 rounded-lg bg-white/60 dark:bg-slate-900/60 border border-amber-500/30">{editing.catatanMigrasi}</pre>
            <button type="button" onClick={() => set({ catatanMigrasi: '' })} className="px-3 py-1.5 rounded-lg border border-amber-600 text-amber-800 dark:text-amber-200 font-semibold min-h-[36px]">
              Hapus catatan ini
            </button>
          </div>
        )}

        <PlanSection number="•" title="Identitas" dark={dark}>
          <PlanField label="Judul Perencanaan" htmlFor="pl-judul" required>
            <input id="pl-judul" className={inputCls} value={editing.judulModul} onChange={(e) => set({ judulModul: e.target.value })} placeholder="Contoh: Penyetelan Celah Katup dan Pemeriksaan Tekanan Kompresi" />
          </PlanField>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <PlanField label="Bidang Keahlian" htmlFor="pl-bidang">
              <input id="pl-bidang" className={inputCls} value={editing.bidangKeahlian} onChange={(e) => set({ bidangKeahlian: e.target.value })} />
            </PlanField>
            <PlanField label="Program Keahlian" htmlFor="pl-program">
              <input id="pl-program" className={inputCls} value={editing.programKeahlian} onChange={(e) => set({ programKeahlian: e.target.value })} />
            </PlanField>
            <PlanField label="Konsentrasi Keahlian" htmlFor="pl-konsentrasi">
              <input id="pl-konsentrasi" className={inputCls} value={editing.konsentrasiKeahlian} onChange={(e) => set({ konsentrasiKeahlian: e.target.value })} />
            </PlanField>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-1">
              <PlanField label="Mata Pelajaran" htmlFor="pl-mapel">
                <select id="pl-mapel" className={inputCls} value={editing.subjectId} onChange={(e) => applySubject(e.target.value)}>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.namaMapel}</option>
                  ))}
                </select>
              </PlanField>
            </div>
            <PlanField label="Kelas (Fase ditentukan otomatis)" htmlFor="pl-kelas">
              <select id="pl-kelas" className={inputCls} value={editing.tingkat} onChange={(e) => set({ tingkat: e.target.value as 'X' | 'XI' | 'XII', fase: faseOfTingkat(e.target.value as 'X' | 'XI' | 'XII') })}>
                <option value="X">Kelas X (Fase E)</option>
                <option value="XI">Kelas XI (Fase F)</option>
                <option value="XII">Kelas XII (Fase F)</option>
              </select>
            </PlanField>
            <PlanField label="Semester" htmlFor="pl-semester">
              <select id="pl-semester" className={inputCls} value={editing.semester} onChange={(e) => set({ semester: e.target.value as 'Ganjil' | 'Genap' })}>
                <option value="Ganjil">1 (Satu)</option>
                <option value="Genap">2 (Dua)</option>
              </select>
            </PlanField>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <PlanField label="JP per pertemuan" htmlFor="pl-jp">
              <input id="pl-jp" type="number" min={1} className={inputCls} value={editing.jpPerPertemuan} onChange={(e) => set({ jpPerPertemuan: Math.max(1, Number(e.target.value) || 1) })} />
            </PlanField>
            <PlanField label="Menit per JP" htmlFor="pl-menit">
              <input id="pl-menit" type="number" min={1} className={inputCls} value={editing.menitPerJp} onChange={(e) => set({ menitPerJp: Math.max(1, Number(e.target.value) || 1) })} />
            </PlanField>
            <PlanField label="Jumlah pertemuan" htmlFor="pl-pertemuan">
              <input id="pl-pertemuan" type="number" min={1} className={inputCls} value={editing.jumlahPertemuan} onChange={(e) => set({ jumlahPertemuan: Math.max(1, Number(e.target.value) || 1) })} />
            </PlanField>
            <PlanField label="Sistem Penjadwalan" htmlFor="pl-sistem">
              <select id="pl-sistem" className={inputCls} value={editing.sistemPenjadwalan} onChange={(e) => set({ sistemPenjadwalan: e.target.value })}>
                {SISTEM_PENJADWALAN.map((x) => (
                  <option key={x} value={x}>{x}</option>
                ))}
              </select>
            </PlanField>
          </div>
          <p className="text-xs text-slate-500">
            Tertulis di dokumen: <strong>Jam Pelajaran: {jamPelajaranText(editing)}</strong> (total {editing.jpPerPertemuan * editing.jumlahPertemuan} JP) • Fase / Kelas: {faseOfTingkat(editing.tingkat)} / {editing.tingkat} • Semester: {semesterLabel(editing.semester)}
          </p>
        </PlanSection>

        <PlanSection number={1} title="Identifikasi" note="Dimensi profil lulusan wajib" dark={dark}>
          <PlanField label="Peserta Didik" htmlFor="pl-peserta" optional hint="Kesiapan sebelum belajar: pengetahuan awal, minat, latar belakang, dan kebutuhan belajar.">
            <textarea id="pl-peserta" className={ta(editing.idPesertaDidik)} value={editing.idPesertaDidik} onChange={(e) => set({ idPesertaDidik: e.target.value })} />
          </PlanField>
          <PlanField label="Materi Pelajaran" htmlFor="pl-materi" optional hint="Jenis pengetahuan yang dicapai, relevansi dengan kehidupan nyata, tingkat kesulitan, struktur materi, dan integrasi nilai dan karakter.">
            <textarea id="pl-materi" className={ta(editing.idMateriPelajaran)} value={editing.idMateriPelajaran} onChange={(e) => set({ idMateriPelajaran: e.target.value })} />
          </PlanField>
          <div role="group" aria-labelledby="pl-dimensi-label">
            <div className="flex items-center gap-2 mb-1.5">
              <span id="pl-dimensi-label" className="text-xs font-semibold">Dimensi Profil Lulusan</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">Wajib</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {DIMENSI_PROFIL.map((dim) => {
                const on = editing.dimensiProfil.includes(dim);
                return (
                  <label
                    key={dim}
                    className={`flex items-start gap-2 p-2.5 rounded-xl border text-xs cursor-pointer min-h-[44px] ${
                      on ? 'border-[#178C8C] bg-[#178C8C]/10' : dark ? 'border-slate-700' : 'border-slate-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 w-4 h-4"
                      checked={on}
                      onChange={() => set({ dimensiProfil: on ? editing.dimensiProfil.filter((x) => x !== dim) : [...editing.dimensiProfil, dim] })}
                    />
                    <span>{dim}</span>
                  </label>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Pilih dimensi yang menjadi fokus pencapaian dalam pembelajaran ini.</p>
          </div>
        </PlanSection>

        <PlanSection number={2} title="Desain Pembelajaran" note="Tujuan, praktik pedagogis, lingkungan wajib" dark={dark}>
          <PlanField label="Ambil dari Tujuan Pembelajaran (TP)" htmlFor="pl-tp" optional hint="Memilih TP mengisi otomatis tujuan pembelajaran dan capaian pembelajaran (tetap dapat Anda sunting).">
            <select id="pl-tp" className={inputCls} value={editing.tpId} onChange={(e) => applyTp(e.target.value)}>
              <option value="">— Tidak dipilih —</option>
              {subjectTps.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.kodeTp} — {x.rumusan.length > 80 ? `${x.rumusan.slice(0, 80)}…` : x.rumusan}
                </option>
              ))}
            </select>
          </PlanField>
          <PlanField label="Capaian Pembelajaran" htmlFor="pl-cp" optional hint="Capaian pembelajaran sesuai fase.">
            <textarea id="pl-cp" className={ta(editing.capaianPembelajaran)} value={editing.capaianPembelajaran} onChange={(e) => set({ capaianPembelajaran: e.target.value })} />
          </PlanField>
          <PlanField label="Lintas Disiplin Ilmu" htmlFor="pl-lintas" optional hint="Disiplin ilmu dan/atau mata pelajaran lain yang relevan.">
            <input id="pl-lintas" className={inputCls} value={editing.lintasDisiplin} onChange={(e) => set({ lintasDisiplin: e.target.value })} />
          </PlanField>
          <PlanField label="Tujuan Pembelajaran" htmlFor="pl-tujuan" required hint="Mencakup kompetensi dan konten pada lingkup materi, memakai kata kerja operasional yang relevan.">
            <textarea id="pl-tujuan" className={ta(editing.tujuanPembelajaran)} value={editing.tujuanPembelajaran} onChange={(e) => set({ tujuanPembelajaran: e.target.value })} />
          </PlanField>
          <PlanField label="Topik Pembelajaran" htmlFor="pl-topik" optional hint="Topik yang relevan dengan capaian dan tujuan pembelajaran.">
            <input id="pl-topik" className={inputCls} value={editing.topikPembelajaran} onChange={(e) => set({ topikPembelajaran: e.target.value })} />
          </PlanField>
          <PlanField label="Praktik Pedagogis" htmlFor="pl-pedagogis" required hint="Model, strategi, atau metode yang dipilih untuk mencapai tujuan belajar.">
            <textarea id="pl-pedagogis" className={ta(editing.praktikPedagogis)} value={editing.praktikPedagogis} onChange={(e) => set({ praktikPedagogis: e.target.value })} />
            <SuggestChips dark={dark} onPick={(o) => set({ praktikPedagogis: addPhrase(editing.praktikPedagogis, o) })} options={['Pembelajaran Berbasis Proyek', 'Pembelajaran Berbasis Masalah', 'Pembelajaran Inkuiri', 'Pembelajaran Kolaboratif', 'Pembelajaran Kontekstual', 'Pembelajaran Berdiferensiasi', 'Teaching Factory', 'Demonstrasi dan praktik terbimbing']} />
          </PlanField>
          <PlanField label="Kemitraan Pembelajaran" htmlFor="pl-kemitraan" optional hint="Kolaborasi di dalam dan/atau luar sekolah.">
            <textarea id="pl-kemitraan" className={ta(editing.kemitraan)} value={editing.kemitraan} onChange={(e) => set({ kemitraan: e.target.value })} />
            <SuggestChips dark={dark} onPick={(o) => set({ kemitraan: addPhrase(editing.kemitraan, o) })} options={['Dunia usaha dan dunia industri (DUDI)', 'Instruktur bengkel/dealer', 'Guru lintas mata pelajaran', 'MGMP', 'Orang tua', 'Komunitas otomotif']} />
          </PlanField>
          <div role="group" aria-labelledby="pl-ling-label" className="space-y-3">
            <div className="flex items-center gap-2">
              <span id="pl-ling-label" className="text-xs font-semibold">Lingkungan Pembelajaran</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">Wajib</span>
              <span className="text-[11px] text-slate-400">minimal salah satu terisi; ruang virtual bersifat opsional</span>
            </div>
            <PlanField label="Budaya belajar" htmlFor="pl-ling-budaya" hint="Iklim belajar yang aman, nyaman, dan saling memuliakan.">
              <input id="pl-ling-budaya" className={inputCls} value={editing.lingkunganBudaya} onChange={(e) => set({ lingkunganBudaya: e.target.value })} />
            </PlanField>
            <PlanField label="Ruang fisik" htmlFor="pl-ling-fisik">
              <input id="pl-ling-fisik" className={inputCls} value={editing.lingkunganRuangFisik} onChange={(e) => set({ lingkunganRuangFisik: e.target.value })} placeholder="mis. bengkel TSM, ruang kelas, laboratorium" />
            </PlanField>
            <PlanField label="Ruang virtual" htmlFor="pl-ling-virtual" optional>
              <input id="pl-ling-virtual" className={inputCls} value={editing.lingkunganRuangVirtual} onChange={(e) => set({ lingkunganRuangVirtual: e.target.value })} placeholder="mis. LMS, forum diskusi daring" />
            </PlanField>
          </div>
          <PlanField label="Pemanfaatan Digital" htmlFor="pl-digital" optional hint="Teknologi untuk pembelajaran yang interaktif, kolaboratif, dan kontekstual.">
            <textarea id="pl-digital" className={ta(editing.pemanfaatanDigital)} value={editing.pemanfaatanDigital} onChange={(e) => set({ pemanfaatanDigital: e.target.value })} />
            <SuggestChips dark={dark} onPick={(o) => set({ pemanfaatanDigital: addPhrase(editing.pemanfaatanDigital, o) })} options={['Video pembelajaran', 'Platform pembelajaran (LMS)', 'Perpustakaan digital', 'Forum diskusi daring', 'Aplikasi penilaian', 'Simulasi dan animasi']} />
          </PlanField>
        </PlanSection>

        <PlanSection number={3} title="Pengalaman Belajar" note="Memahami, Mengaplikasi, Merefleksi wajib" dark={dark}>
          <div>
            <p className="text-xs font-bold mb-1">Awal <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 ml-1">Opsional</span></p>
            <PrinsipChips dark={dark} value={editing.awalPrinsip} onChange={(v) => set({ awalPrinsip: v })} />
            <RichTextEditor ariaLabel="Kegiatan awal" dark={dark} minHeight={110} value={editing.awalKegiatan} onChange={(html) => set({ awalKegiatan: html })} placeholder="Orientasi yang bermakna, apersepsi kontekstual, motivasi yang menggembirakan (termasuk pertanyaan pemantik, safety briefing, dan APD)." />
          </div>
          <div className="space-y-4 p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
            <p className="text-xs font-bold">Inti <span className="font-normal text-slate-500">(tidak harus selesai dalam satu pertemuan)</span></p>
            <div>
              <p className="text-xs font-semibold mb-1">Memahami <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 ml-1">Wajib</span></p>
              <PrinsipChips dark={dark} value={editing.memahamiPrinsip} onChange={(v) => set({ memahamiPrinsip: v })} />
              <RichTextEditor ariaLabel="Kegiatan memahami" dark={dark} minHeight={110} value={editing.memahamiKegiatan} onChange={(html) => set({ memahamiKegiatan: html })} placeholder="Kegiatan agar peserta didik aktif mengonstruksi pengetahuan (esensial, aplikatif, nilai dan karakter) dari berbagai sumber dan konteks." />
            </div>
            <div>
              <p className="text-xs font-semibold mb-1">Mengaplikasi <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 ml-1">Wajib</span></p>
              <PrinsipChips dark={dark} value={editing.mengaplikasiPrinsip} onChange={(v) => set({ mengaplikasiPrinsip: v })} />
              <RichTextEditor ariaLabel="Kegiatan mengaplikasi" dark={dark} minHeight={110} value={editing.mengaplikasiKegiatan} onChange={(html) => set({ mengaplikasiKegiatan: html })} placeholder="Kegiatan mengaplikasi pemahaman secara kontekstual atau kehidupan nyata (praktik bengkel, proyek, kerja sama tim)." />
            </div>
            <div>
              <p className="text-xs font-semibold mb-1">Merefleksi <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 ml-1">Wajib</span></p>
              <PrinsipChips dark={dark} value={editing.merefleksiPrinsip} onChange={(v) => set({ merefleksiPrinsip: v })} />
              <RichTextEditor ariaLabel="Kegiatan merefleksi" dark={dark} minHeight={110} value={editing.merefleksiKegiatan} onChange={(html) => set({ merefleksiKegiatan: html })} placeholder="Kegiatan mengevaluasi dan memaknai proses dan hasil praktik, menentukan tindak lanjut, serta mengelola proses belajar secara mandiri (regulasi diri)." />
            </div>
          </div>
          <div>
            <p className="text-xs font-bold mb-1">Penutup <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 ml-1">Opsional</span></p>
            <PrinsipChips dark={dark} value={editing.penutupPrinsip} onChange={(v) => set({ penutupPrinsip: v })} />
            <RichTextEditor ariaLabel="Kegiatan penutup" dark={dark} minHeight={110} value={editing.penutupKegiatan} onChange={(html) => set({ penutupKegiatan: html })} placeholder="Umpan balik konstruktif, menyimpulkan pembelajaran, merencanakan pembelajaran berikutnya bersama peserta didik (termasuk penerapan 5R)." />
          </div>
        </PlanSection>

        <PlanSection number={4} title="Asesmen" note="Awal, proses, dan akhir wajib" dark={dark}>
          <p className="text-[11px] text-slate-500">
            Tuliskan teknik dan instrumen penilaian. Asesmen dalam Pembelajaran Mendalam mencakup asesmen sebagai pembelajaran (penilaian diri dan sejawat), untuk pembelajaran (umpan balik), dan hasil pembelajaran (capaian dan tindak lanjut).
          </p>
          {([
            ['pl-as-awal', 'Asesmen pada Awal Pembelajaran', 'asesmenAwal', ['Pertanyaan diagnostik', 'Kuis singkat pengetahuan awal']],
            ['pl-as-proses', 'Asesmen pada Proses Pembelajaran', 'asesmenProses', ['Observasi', 'Penilaian kinerja', 'Penilaian sejawat', 'Penilaian diri', 'Umpan balik formatif']],
            ['pl-as-akhir', 'Asesmen pada Akhir Pembelajaran', 'asesmenAkhir', ['Uji kinerja', 'Penilaian proyek', 'Penilaian produk', 'Portofolio', 'Jurnal refleksi', 'Tes tertulis', 'Tes lisan']],
          ] as [string, string, 'asesmenAwal' | 'asesmenProses' | 'asesmenAkhir', string[]][]).map(([id, label, key, opts]) => (
            <PlanField key={id} label={label} htmlFor={id} required>
              <textarea id={id} className={ta(editing[key])} value={editing[key]} onChange={(e) => set({ [key]: e.target.value } as Partial<TeachingModule>)} />
              <SuggestChips dark={dark} onPick={(o) => set({ [key]: addPhrase(editing[key], o) } as Partial<TeachingModule>)} options={opts} />
            </PlanField>
          ))}
        </PlanSection>

        <PlanSection number="+" title="Tambahan (di luar kerangka resmi)" note="Opsional" dark={dark}>
          <PlanField label="Media, alat, bahan, dan K3LH" htmlFor="pl-media" optional hint="Berguna untuk praktik bengkel TSM: unit, BPR, SST, APD, dan lainnya.">
            <textarea id="pl-media" className={ta(editing.mediaSumber)} value={editing.mediaSumber} onChange={(e) => set({ mediaSumber: e.target.value })} />
          </PlanField>
          <PlanField label="Remedial dan pengayaan" htmlFor="pl-remedial" optional>
            <textarea id="pl-remedial" className={ta(editing.remedialPengayaan)} value={editing.remedialPengayaan} onChange={(e) => set({ remedialPengayaan: e.target.value })} />
          </PlanField>
        </PlanSection>

        <div className={`sticky bottom-0 -mx-5 sm:-mx-6 px-5 sm:px-6 py-3 border-t flex flex-wrap items-center justify-between gap-3 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
          <div className="text-xs">
            <p className={`font-bold ${missing.length ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'}`} role="status">
              Kelengkapan wajib: {done} dari {checklist.length}
            </p>
            {missing.length > 0 && <p className="text-slate-500 max-w-xl">Belum: {missing.map((x) => x.label).join('; ')}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-semibold" htmlFor="pl-status">Status</label>
            <select id="pl-status" className={`${inputCls} w-auto`} value={editing.status} onChange={(e) => set({ status: e.target.value as 'Draft' | 'Final' | 'Arsip' })}>
              <option value="Draft">Draft</option>
              <option value="Final" disabled={missing.length > 0}>Final{missing.length ? ' (lengkapi butir wajib)' : ''}</option>
              <option value="Arsip">Arsip</option>
            </select>
            <button type="button" onClick={() => setEditing(null)} className="px-4 py-2.5 rounded-xl border text-sm min-h-[44px]">Batal</button>
            <button type="submit" className="px-6 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm min-h-[44px]">Simpan Perencanaan</button>
          </div>
        </div>
        {formError && (
          <div className="p-3 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold" role="alert">{formError}</div>
        )}
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          Susun Perencanaan Pembelajaran Mendalam: Identifikasi, Desain Pembelajaran, Pengalaman Belajar, dan Asesmen.
        </p>
        <button onClick={startNew} className="px-4 py-2.5 rounded-xl bg-[#173B70] text-white text-sm font-semibold flex items-center gap-2 min-h-[44px]">
          <Plus size={17} /> Buat Perencanaan Baru
        </button>
      </div>

      {modules.length === 0 && (
        <div className={`${cardCls} p-6 text-sm text-slate-500`}>
          Belum ada perencanaan pembelajaran. Klik "Buat Perencanaan Baru"; Anda dapat mengambil tujuan pembelajaran langsung dari daftar TP.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {modules.map((m) => {
          const subject = subjects.find((s) => s.id === m.subjectId);
          const checklist = planChecklist(m);
          const missing = checklist.filter((c) => !c.ok);
          const tp = tps.find((x) => x.id === m.tpId);
          return (
            <div key={m.id} className={`p-5 ${cardCls} flex flex-col justify-between gap-4`}>
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">{m.status}</span>
                  <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${missing.length ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                    {missing.length ? `Wajib ${checklist.length - missing.length}/${checklist.length}` : 'Kerangka lengkap'}
                  </span>
                  {tp && <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#178C8C]/15 text-[#178C8C]">{tp.kodeTp}</span>}
                </div>
                <h4 className="font-bold text-base mt-2">{m.judulModul}</h4>
                <p className="text-xs text-slate-500 mt-1">
                  {subject?.namaMapel || '-'} • Kelas {m.tingkat} • Semester {semesterLabel(m.semester)}
                </p>
                <p className="text-xs text-slate-500">
                  {jamPelajaranText(m)} • {m.sistemPenjadwalan}
                </p>
                {m.dimensiProfil.length > 0 && <p className="text-[11px] text-slate-400 mt-1">Dimensi: {m.dimensiProfil.join(', ')}</p>}
              </div>
              <div className="flex items-center gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button onClick={() => { setFormError(''); setEditing(m); }} className="px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 min-h-[36px]">
                  <Edit3 size={14} /> Edit
                </button>
                <button
                  onClick={() => onOpenPrint(m.judulModul, <PlanPrint m={m} subject={subject} teacher={teacher} />, { kop: false })}
                  className="px-3 py-1.5 rounded-lg bg-[#178C8C] text-white text-xs font-semibold flex items-center gap-1 min-h-[36px]"
                >
                  <Printer size={14} /> Cetak A4
                </button>
                <button onClick={() => onDelete(m.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg ml-auto" title="Hapus perencanaan">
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
