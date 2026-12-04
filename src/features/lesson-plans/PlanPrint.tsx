/** Tampilan cetak A4 Perencanaan Pembelajaran Mendalam. */
import React from 'react';
import { RichTextView } from '../../RichTextEditor';
import type { Subject, TeacherProfile, TeachingModule } from '../../types';
import { hasText, jamPelajaranText, schoolShortName, semesterLabel } from '../../utils/curriculum';

export const PlanPrint: React.FC<{ m: TeachingModule; subject?: Subject; teacher: TeacherProfile }> = ({ m, subject, teacher }) => {
  const idRows: [string, string][] = [
    ['Bidang Keahlian', m.bidangKeahlian],
    ['Program Keahlian', m.programKeahlian],
    ['Konsentrasi Keahlian', m.konsentrasiKeahlian],
    ['Mata Pelajaran', subject?.namaMapel || '-'],
    ['Fase / Kelas', `${m.fase} / ${m.tingkat}`],
    ['Semester', semesterLabel(m.semester)],
    ['Jam Pelajaran', jamPelajaranText(m)],
    ['Sistem Penjadwalan', m.sistemPenjadwalan],
  ];
  const prinsipText = (p: string[]) => (p && p.length ? ` (${p.join(', ')})` : '');
  const groups: { title: string; rows: { label: string; value: React.ReactNode; show: boolean }[] }[] = [
    {
      title: 'Identifikasi',
      rows: [
        { label: 'Peserta Didik', value: m.idPesertaDidik, show: hasText(m.idPesertaDidik) },
        { label: 'Materi Pelajaran', value: m.idMateriPelajaran, show: hasText(m.idMateriPelajaran) },
        { label: 'Dimensi Profil Lulusan', value: (m.dimensiProfil || []).join(', ') || '-', show: true },
      ],
    },
    {
      title: 'Desain Pembelajaran',
      rows: [
        { label: 'Capaian Pembelajaran', value: m.capaianPembelajaran, show: hasText(m.capaianPembelajaran) },
        { label: 'Lintas Disiplin Ilmu', value: m.lintasDisiplin, show: hasText(m.lintasDisiplin) },
        { label: 'Tujuan Pembelajaran', value: m.tujuanPembelajaran || '-', show: true },
        { label: 'Topik Pembelajaran', value: m.topikPembelajaran, show: hasText(m.topikPembelajaran) },
        { label: 'Praktik Pedagogis', value: m.praktikPedagogis || '-', show: true },
        { label: 'Kemitraan Pembelajaran', value: m.kemitraan, show: hasText(m.kemitraan) },
        {
          label: 'Lingkungan Pembelajaran',
          value: (
            <>
              {hasText(m.lingkunganBudaya) && <p>Budaya belajar: {m.lingkunganBudaya}</p>}
              {hasText(m.lingkunganRuangFisik) && <p>Ruang fisik: {m.lingkunganRuangFisik}</p>}
              {hasText(m.lingkunganRuangVirtual) && <p>Ruang virtual: {m.lingkunganRuangVirtual}</p>}
              {!hasText(m.lingkunganBudaya) && !hasText(m.lingkunganRuangFisik) && !hasText(m.lingkunganRuangVirtual) && '-'}
            </>
          ),
          show: true,
        },
        { label: 'Pemanfaatan Digital', value: m.pemanfaatanDigital, show: hasText(m.pemanfaatanDigital) },
      ],
    },
    {
      title: 'Pengalaman Belajar',
      rows: [
        { label: `Awal${prinsipText(m.awalPrinsip)}`, value: <RichTextView value={m.awalKegiatan} />, show: hasText(m.awalKegiatan) },
        { label: `Inti: Memahami${prinsipText(m.memahamiPrinsip)}`, value: <RichTextView value={m.memahamiKegiatan} empty="-" />, show: true },
        { label: `Inti: Mengaplikasi${prinsipText(m.mengaplikasiPrinsip)}`, value: <RichTextView value={m.mengaplikasiKegiatan} empty="-" />, show: true },
        { label: `Inti: Merefleksi${prinsipText(m.merefleksiPrinsip)}`, value: <RichTextView value={m.merefleksiKegiatan} empty="-" />, show: true },
        { label: `Penutup${prinsipText(m.penutupPrinsip)}`, value: <RichTextView value={m.penutupKegiatan} />, show: hasText(m.penutupKegiatan) },
      ],
    },
    {
      title: 'Asesmen',
      rows: [
        { label: 'Asesmen pada Awal Pembelajaran', value: m.asesmenAwal || '-', show: true },
        { label: 'Asesmen pada Proses Pembelajaran', value: m.asesmenProses || '-', show: true },
        { label: 'Asesmen pada Akhir Pembelajaran', value: m.asesmenAkhir || '-', show: true },
      ],
    },
  ];
  const extras = [
    { label: 'Media, Alat, dan Bahan', value: m.mediaSumber },
    { label: 'Remedial dan Pengayaan', value: m.remedialPengayaan },
  ].filter((x) => hasText(x.value));

  return (
    <div className="text-slate-900 text-[11px] sm:text-xs leading-relaxed space-y-4">
      <div className="text-center font-bold uppercase leading-snug text-sm">
        <p>Perencanaan Pembelajaran Mendalam</p>
        <p>{schoolShortName(teacher)}</p>
      </div>
      <table className="text-[11px] sm:text-xs">
        <tbody>
          {idRows.map(([k, v]) => (
            <tr key={k}>
              <td className="pr-4 py-0.5 align-top whitespace-nowrap">{k}</td>
              <td className="pr-2 py-0.5 align-top">:</td>
              <td className="py-0.5 align-top">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="mt-plan-table w-full border-collapse border border-slate-800">
        <tbody>
          {groups.map((g) => {
            const rows = g.rows.filter((r) => r.show);
            return rows.map((r, i) => (
              <tr key={`${g.title}-${r.label}`} className="align-top">
                {i === 0 && (
                  <td rowSpan={rows.length} className="border border-slate-800 p-2 font-bold text-center align-middle bg-slate-100 w-24">
                    {g.title}
                  </td>
                )}
                <td className="border border-slate-800 p-2 font-semibold w-40">{r.label}</td>
                <td className="border border-slate-800 p-2 whitespace-pre-line">{r.value}</td>
              </tr>
            ));
          })}
          {extras.map((x, i) => (
            <tr key={x.label} className="align-top">
              {i === 0 && (
                <td rowSpan={extras.length} className="border border-slate-800 p-2 font-bold text-center align-middle bg-slate-100 w-24">
                  Tambahan
                </td>
              )}
              <td className="border border-slate-800 p-2 font-semibold w-40">{x.label}</td>
              <td className="border border-slate-800 p-2 whitespace-pre-line">{x.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
