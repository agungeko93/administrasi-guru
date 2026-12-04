/** Konfigurasi terpusat aplikasi. */

export const APP_CONFIG = {
  appName: 'Digital Personal Workspace',
  appSubtitle: 'Personal Teacher Workspace',
  defaultAppsScriptUrl:
    'https://script.google.com/macros/s/AKfycby0Fkne3fjXNGysL5tq4hRNSUO6omzKHu-7MNqeeqnAJ62ii6JbHW2sFDuHG22aLmneWQ/exec',
  schoolDefault: {
    namaSekolah: 'SEKOLAH MENENGAH KEJURUAN NEGERI 1 GOMBONG',
    namaSekolahSingkat: 'SMK NEGERI 1 GOMBONG',
    pemerintah: 'PEMERINTAH PROVINSI JAWA TENGAH',
    dinas: 'DINAS PENDIDIKAN DAN KEBUDAYAAN',
    npsn: '20330330',
    alamat: 'Jalan Wilis Nomor 15 Wero, Gombong, Kebumen Kode Pos 54416',
    telepon: '0287-472828',
    faksimile: '0287-472828',
    email: 'jaya@smkn1gombong.sch.id',
    website: 'www.smkn1gombong.sch.id',
    logoJatengUrl: 'https://raw.githubusercontent.com/agungeko93/administrasi-guru/main/Logo%20Provinsi%20Jawa%20tengah.png',
    logoUrl: 'https://raw.githubusercontent.com/agungeko93/administrasi-guru/main/Logo_Stemsago.png',
    kepalaSekolah: 'Arif Sugianto, S.Pd., M.Pd.',
    nipKepalaSekolah: '19750412 200003 1 004',
  },
  programKeahlian: 'Teknik Otomotif',
  konsentrasiKeahlian: 'Teknik Sepeda Motor (TSM)',
  timezone: 'Asia/Jakarta',
  currency: 'IDR',
  storageKey: 'mototeach_workspace_v1_data',
  configKey: 'mototeach_workspace_v1_config',
  authStoreKey: 'mototeach_workspace_v2_auth',
  // Kunci lama (login lokal v1) yang dibersihkan otomatis dari browser
  legacyKeys: ['mototeach_workspace_v1_session', 'mototeach_workspace_v1_pwd_hash'],
  cloudVersionKey: 'mototeach_workspace_v1_cloud_version',
  dirtyKey: 'mototeach_workspace_v1_dirty',
  navGroupsKey: 'mototeach_workspace_v1_nav_groups',
  urlOverrideKey: 'mototeach_workspace_v1_url_override',
};
