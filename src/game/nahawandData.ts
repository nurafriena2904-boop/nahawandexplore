export type StationId = 'surau' | 'rumah_imam' | 'warung' | 'jeti';
export type GenderId = 'lelaki' | 'perempuan';
export type OutfitId =
  | 'melayu_tradisi'
  | 'sut_nilam'
  | 'marjan_klasik'
  | 'kembara_alam'
  | 'sukan_cergas';

export type TeacherAudioSlotId =
  | 'cp3_audio_1'
  | 'cp3_audio_2'
  | 'cp3_audio_3'
  | 'cp3_audio_4'
  | 'cp4_audio_1'
  | 'cp4_audio_2'
  | 'cp4_audio_3'
  | 'cp4_audio_4';

export interface Vec2 {
  x: number;
  z: number;
}

export interface GenderAvatarOption {
  id: GenderId;
  label: string;
  description: string;
  primaryColor: string;
  accentColor: string;
}

export interface OutfitOption {
  id: OutfitId;
  label: string;
  description: string;
  topColor: number;
  bottomColor: number;
  accentColor: number;
  headwearColor: number;
  topHex: string;
  bottomHex: string;
  accentHex: string;
  headwearStyle: 'tradisi' | 'kopiah' | 'sporty';
  hasSampin: boolean;
  hasBackpack: boolean;
}

export const GENDER_AVATAR_OPTIONS: GenderAvatarOption[] = [
  {
    id: 'lelaki',
    label: 'Lelaki',
    description: 'Potongan maskulin dengan pilihan baju Melayu, kurta, atau kasual.',
    primaryColor: '#166534',
    accentColor: '#d4a34a',
  },
  {
    id: 'perempuan',
    label: 'Perempuan',
    description: 'Potongan anggun dengan pilihan baju kurung, jubah moden, atau sukan.',
    primaryColor: '#0f766e',
    accentColor: '#f59e0b',
  },
];

export const OUTFIT_OPTIONS: OutfitOption[] = [
  {
    id: 'melayu_tradisi',
    label: 'Busana Zamrud',
    description: 'Baju Melayu / Kurung hijau zamrud & kain songket emas.',
    topColor: 0x166534,
    bottomColor: 0x1e293b,
    accentColor: 0xd4a34a,
    headwearColor: 0xfef3c7,
    topHex: '#166534',
    bottomHex: '#1e293b',
    accentHex: '#d4a34a',
    headwearStyle: 'tradisi',
    hasSampin: true,
    hasBackpack: false,
  },
  {
    id: 'sut_nilam',
    label: 'Diraja Nilam',
    description: 'Baju biru nilam dengan sampin / kain perak keemasan.',
    topColor: 0x1d4ed8,
    bottomColor: 0x0f172a,
    accentColor: 0x93c5fd,
    headwearColor: 0xf8fafc,
    topHex: '#1d4ed8',
    bottomHex: '#0f172a',
    accentHex: '#93c5fd',
    headwearStyle: 'tradisi',
    hasSampin: true,
    hasBackpack: false,
  },
  {
    id: 'marjan_klasik',
    label: 'Kurta Marjan',
    description: 'Jubah & kurta merah marjan klasik bersama kopiah / selendang krim.',
    topColor: 0x881337,
    bottomColor: 0x292524,
    accentColor: 0xfbbf24,
    headwearColor: 0xfde68a,
    topHex: '#881337',
    bottomHex: '#292524',
    accentHex: '#fbbf24',
    headwearStyle: 'kopiah',
    hasSampin: false,
    hasBackpack: false,
  },
  {
    id: 'kembara_alam',
    label: 'Peneroka Alam',
    description: 'Jaket pengembara zaitun, seluar khaki & beg galas kembara.',
    topColor: 0x3f6212,
    bottomColor: 0x57534e,
    accentColor: 0xeab308,
    headwearColor: 0x1e3a8a,
    topHex: '#3f6212',
    bottomHex: '#57534e',
    accentHex: '#eab308',
    headwearStyle: 'sporty',
    hasSampin: false,
    hasBackpack: true,
  },
  {
    id: 'sukan_cergas',
    label: 'Aktif Explorace',
    description: 'Jersi sukan moden ambar & arang untuk pergerakan tangkas.',
    topColor: 0xd97706,
    bottomColor: 0x18181b,
    accentColor: 0xfef08a,
    headwearColor: 0x334155,
    topHex: '#d97706',
    bottomHex: '#18181b',
    accentHex: '#fef08a',
    headwearStyle: 'sporty',
    hasSampin: false,
    hasBackpack: false,
  },
];

export function getOutfitOption(id?: string): OutfitOption {
  return OUTFIT_OPTIONS.find((o) => o.id === id) ?? OUTFIT_OPTIONS[0];
}


export interface CollectibleItem {
  id: 'belon' | 'payung' | 'buku' | 'botol';
  name: string;
  stationId: StationId;
  shortHint: string;
  fact: string;
  x: number;
  z: number;
  iconType: 'belon' | 'payung' | 'buku' | 'botol';
  points: number;
}

export interface StationInfo {
  id: StationId;
  cpLabel: string;
  order: number;
  name: string;
  subtitle: string;
  locationName: string;
  npcName: string;
  requiredItemId: CollectibleItem['id'];
  x: number;
  z: number;
  interactRadius: number;
  accentHex: string;
  lessonTitle: string;
  lessonSummary: string;
  audioPhraseKey: 'asal_sifat' | 'harakat_full' | 'burdah_salalim' | 'pentas_final';
}

export interface JawiQuizQuestion {
  id: string;
  questionJawi: string;
  optionsJawi: [string, string, string, string];
  correctIndex: number;
}

export interface Cp3AudioClipConfig {
  id: 'cp3_audio_1' | 'cp3_audio_2' | 'cp3_audio_3' | 'cp3_audio_4';
  title: string;
  subtitle: string;
  fallbackPhraseKey: 'harakat_1' | 'harakat_2' | 'harakat_3' | 'harakat_4';
}

export interface Cp4AudioQuizConfig {
  id: 'cp4_audio_1' | 'cp4_audio_2' | 'cp4_audio_3' | 'cp4_audio_4';
  label: string;
  prompt: string;
  fallbackPhraseKey: 'harakat_1' | 'harakat_2' | 'harakat_3' | 'harakat_4';
}

export const WORLD_RADIUS = 136;
export const PLAYER_SPAWN: Vec2 = { x: 0, z: 20 };
export const MAX_LIVES = 3;
export const LIFE_RESTORE_MS = 3 * 60 * 1000; // 3 minutes

export const COLLECTIBLE_ITEMS: CollectibleItem[] = [
  {
    id: 'belon',
    name: 'Belon',
    stationId: 'surau',
    shortHint: 'Di sekitar kawasan kampung dan laluan pantai',
    fact: 'Tarannum Nahawand berasal dari daerah Nahawand di wilayah Hamadan, Parsi.',
    x: -6.5,
    z: 13.5,
    iconType: 'belon',
    points: 100,
  },
  {
    id: 'payung',
    name: 'Payung',
    stationId: 'rumah_imam',
    shortHint: 'Di kawasan lapang kampung atau tepi jalan bandar',
    fact: 'Tarannum Nahawand lazimnya dimulakan daripada tabaqat suara Nawa (نوى).',
    x: 10.5,
    z: 6.5,
    iconType: 'payung',
    points: 120,
  },
  {
    id: 'buku',
    name: 'Buku',
    stationId: 'warung',
    shortHint: 'Berhampiran deretan kedai, perpustakaan, atau kampung',
    fact: 'Alunan lembut Tarannum Nahawand menyerlahkan maksud ayat Surah Al-Waqi’ah.',
    x: -20.5,
    z: 3.5,
    iconType: 'buku',
    points: 140,
  },
  {
    id: 'botol',
    name: 'Botol',
    stationId: 'jeti',
    shortHint: 'Di pesisir pantai pasir putih berhampiran laut',
    fact: 'Empat harakat utama melatih pendengaran membezakan rendah, sederhana, tinggi, dan puncak.',
    x: 22.0,
    z: -14.5,
    iconType: 'botol',
    points: 150,
  },
];

export const STATIONS: StationInfo[] = [
  {
    id: 'surau',
    cpLabel: 'CP 1',
    order: 1,
    name: 'CP 1: Surau Osman',
    subtitle: 'Kuiz Jawi Sejarah, Sifat & Peranan Nahawand',
    locationName: 'CP 1 · Surau Osman',
    npcName: 'Ustaz Osman',
    requiredItemId: 'belon',
    x: -5,
    z: 2.2,
    interactRadius: 4.8,
    accentHex: '#d4a34a',
    lessonTitle: 'Kuiz Tulisan Jawi — Tarannum Nahawand',
    lessonSummary:
      'Tahniah kerana berjaya mengutip Belon! Jawab kesemua 3 soalan tulisan Jawi di bawah dengan teliti untuk melepasi Checkpoint 1.',
    audioPhraseKey: 'asal_sifat',
  },
  {
    id: 'rumah_imam',
    cpLabel: 'CP 2',
    order: 2,
    name: 'CP 2: Rumah Imam Amin',
    subtitle: 'Susun Urutan Tabaqat Suara Tarannum Nahawand',
    locationName: 'CP 2 · Rumah Imam Amin',
    npcName: 'Imam Amin',
    requiredItemId: 'payung',
    x: 16,
    z: -9,
    interactRadius: 5.0,
    accentHex: '#38bdf8',
    lessonTitle: 'Susun Urutan Tabaqat Suara Nahawand',
    lessonSummary:
      'Susunkan tingkatan suara (tabaqat) bagi Tarannum Nahawand dari kedudukan 1 hingga 4 bermula daripada نوى.',
    audioPhraseKey: 'harakat_full',
  },
  {
    id: 'warung',
    cpLabel: 'CP 3',
    order: 3,
    name: 'CP 3: Warung Canai Pak Mat',
    subtitle: 'Dengar 4 Klip Audio Surah Al-Waqi’ah',
    locationName: 'CP 3 · Warung Canai Pak Mat',
    npcName: 'Pak Mat',
    requiredItemId: 'buku',
    x: -16,
    z: -10,
    interactRadius: 5.0,
    accentHex: '#34d399',
    lessonTitle: 'Audio Rujukan Surah Al-Waqi’ah (Tarannum Nahawand)',
    lessonSummary:
      'Dengarkan keempat-empat klip audio Surah Al-Waqi’ah di bawah dengan teliti sebelum menuju ke Checkpoint terakhir.',
    audioPhraseKey: 'burdah_salalim',
  },
  {
    id: 'jeti',
    cpLabel: 'CP 4',
    order: 4,
    name: 'CP 4: Jeti tepi Pantai',
    subtitle: 'Dengar 4 Audio Pelbagai Surah & Tentukan Harakat',
    locationName: 'CP 4 · Jeti tepi Pantai',
    npcName: 'Panel Jeti Pantai',
    requiredItemId: 'botol',
    x: 24.5,
    z: 2.0,
    interactRadius: 5.2,
    accentHex: '#f59e0b',
    lessonTitle: 'Ujian Pendengaran Harakat di Jeti Pantai',
    lessonSummary:
      'Dengarkan kesemua 4 klip audio pelbagai surah terlebih dahulu, kemudian tentukan dan susun Harakat yang tepat bagi setiap audio.',
    audioPhraseKey: 'pentas_final',
  },
];

// CP 1: Exact 3 Jawi Questions & Answer Indices
export const CP1_JAWI_QUESTIONS: JawiQuizQuestion[] = [
  {
    id: 'q1',
    questionJawi: 'دري ماناکه نام ترنم نهواند دأمبيل؟',
    optionsJawi: ['ا. مصر', 'ب. همذان، ڤرسي', 'ج. بغداد', 'د. شام'],
    correctIndex: 1,
  },
  {
    id: 'q2',
    questionJawi: 'يڠ ماناکه انتارا برايکوت مروڤاکن صفة ترنم نهواند؟',
    optionsJawi: [
      'ا. ممڤوڽاءي ڬرق يڠ ريڠن دان برکسن',
      'ب. ممڤوڽاءي سوارا يڠ کرس دان تيڠݢي',
      'ج. ممڤوڽاءي نادا يڠ چڤت دان کوات',
      'د. ممڤوڽاءي ڬرق يڠ کاسر',
    ],
    correctIndex: 0,
  },
  {
    id: 'q3',
    questionJawi: 'اڤاکه ڤرانن اوتام ترنم نهواند دالم باچاءن القرءان؟',
    optionsJawi: [
      'ا. مڠوبه مقصود اية القرءان',
      'ب. مڠݢنتيکن حکم تجويد',
      'ج. ملمبوتکن باچاءن القرءان دان مننڠکن جيوا',
      'د. ممڤرچڤت باچاءن القرءان',
    ],
    correctIndex: 2,
  },
];

// CP 2: Tabaqat Suara Ordering (Starts from نوى)
export const CP2_TABAQAT_INITIAL: string[] = ['قرار', 'جواب الجواب', 'نوى', 'جواب'];
export const CP2_TABAQAT_CORRECT: string[] = ['نوى', 'جواب', 'جواب الجواب', 'قرار'];
export const CP2_TABAQAT_NOTE =
  'Nota Ringkas: Alunan Tarannum Nahawand lazimnya bermula daripada tingkatan suara Nawa (نوى) sebelum meningkat dan berlabuh semula dengan tenang.';

// CP 3: 4 Surah Al-Waqi'ah Reference Audio Clips (Listen Only + Teacher Uploadable)
export const CP3_AUDIO_CLIPS: Cp3AudioClipConfig[] = [
  {
    id: 'cp3_audio_1',
    title: 'Klip Audio 1 · Surah Al-Waqi’ah',
    subtitle: 'Ruang audio Surah Al-Waqi’ah (Klip 1)',
    fallbackPhraseKey: 'harakat_1',
  },
  {
    id: 'cp3_audio_2',
    title: 'Klip Audio 2 · Surah Al-Waqi’ah',
    subtitle: 'Ruang audio Surah Al-Waqi’ah (Klip 2)',
    fallbackPhraseKey: 'harakat_2',
  },
  {
    id: 'cp3_audio_3',
    title: 'Klip Audio 3 · Surah Al-Waqi’ah',
    subtitle: 'Ruang audio Surah Al-Waqi’ah (Klip 3)',
    fallbackPhraseKey: 'harakat_3',
  },
  {
    id: 'cp3_audio_4',
    title: 'Klip Audio 4 · Surah Al-Waqi’ah',
    subtitle: 'Ruang audio Surah Al-Waqi’ah (Klip 4)',
    fallbackPhraseKey: 'harakat_4',
  },
];

// CP 4: 4 Diverse Surah Audio Clips & Hidden Answer Key (Audio 1->2, Audio 2->4, Audio 3->3, Audio 4->1)
export const CP4_AUDIO_CLIPS: Cp4AudioQuizConfig[] = [
  {
    id: 'cp4_audio_1',
    label: 'Audio Pertama',
    prompt: 'Dengar Audio Pertama dan pilih Harakat 1, 2, 3, atau 4 yang tepat.',
    fallbackPhraseKey: 'harakat_2',
  },
  {
    id: 'cp4_audio_2',
    label: 'Audio Kedua',
    prompt: 'Dengar Audio Kedua dan pilih Harakat 1, 2, 3, atau 4 yang tepat.',
    fallbackPhraseKey: 'harakat_4',
  },
  {
    id: 'cp4_audio_3',
    label: 'Audio Ketiga',
    prompt: 'Dengar Audio Ketiga dan pilih Harakat 1, 2, 3, atau 4 yang tepat.',
    fallbackPhraseKey: 'harakat_3',
  },
  {
    id: 'cp4_audio_4',
    label: 'Audio Keempat',
    prompt: 'Dengar Audio Keempat dan pilih Harakat 1, 2, 3, atau 4 yang tepat.',
    fallbackPhraseKey: 'harakat_1',
  },
];

export const CP4_HIDDEN_ANSWER_KEY: Record<Cp4AudioQuizConfig['id'], 1 | 2 | 3 | 4> = {
  cp4_audio_1: 2,
  cp4_audio_2: 4,
  cp4_audio_3: 3,
  cp4_audio_4: 1,
};

export const TEACHER_AUDIO_SLOT_LABELS: Record<TeacherAudioSlotId, string> = {
  cp3_audio_1: 'CP 3 · Surah Al-Waqi’ah (Audio 1)',
  cp3_audio_2: 'CP 3 · Surah Al-Waqi’ah (Audio 2)',
  cp3_audio_3: 'CP 3 · Surah Al-Waqi’ah (Audio 3)',
  cp3_audio_4: 'CP 3 · Surah Al-Waqi’ah (Audio 4)',
  cp4_audio_1: 'CP 4 · Klip Ujian Audio Pertama',
  cp4_audio_2: 'CP 4 · Klip Ujian Audio Kedua',
  cp4_audio_3: 'CP 4 · Klip Ujian Audio Ketiga',
  cp4_audio_4: 'CP 4 · Klip Ujian Audio Keempat',
};

export const NOTA_CHAPTERS = [
  {
    id: 'nota_sejarah',
    title: '1. Sejarah & Ciri-Ciri Tarannum Nahawand',
    body: 'Tarannum Nahawand berasal dari daerah Nahawand di wilayah Hamadan, Parsi. Gerak alunannya ringan, lembut, bersopan, dan berperanan melembutkan bacaan Al-Quran serta menenangkan jiwa.',
    highlight: 'Ciri Utama: Gerak ringan, lembut, berkesan, dan menyentuh jiwa.',
  },
  {
    id: 'nota_tabaqat',
    title: '2. Tabaqat Suara Tarannum Nahawand',
    body: 'Susunan tingkatan suara Nahawand lazimnya bermula dari Nawa (نوى), naik ke Jawab (جواب), memuncak ke Jawab al-Jawab (جواب الجواب), dan turun ke Qarar (قرار).',
    highlight: 'Urutan Tabaqat: نوى → جواب → جواب الجواب → قرار',
  },
  {
    id: 'nota_waqiah',
    title: '3. Penghayatan Surah Al-Waqi’ah & Latihan Harakat',
    body: 'Dengarkan contoh Surah Al-Waqi’ah di Warung Canai Pak Mat (CP 3) kemudian kenal pasti harakat 1 hingga 4 di Jeti tepi Pantai (CP 4).',
    highlight: 'Tip: Perhatikan lenggok mula, kenaikan nada tengah, kemuncak, dan penutup.',
  },
];

export interface VillagerNpcConfig {
  id: string;
  name: string;
  role: string;
  x: number;
  z: number;
  yaw: number;
  shirtColor: number;
  sarongColor: number;
  headwear: 'kopiah' | 'tudung' | 'terendak' | 'none';
  accessory?: 'kitab' | 'bakul' | 'dayung' | 'tasbih' | 'none';
  partnerId?: string;
  waypoints?: [number, number][];
}

export const VILLAGER_NPCS: VillagerNpcConfig[] = [
  {
    id: 'pak_mat',
    name: 'Pak Mat',
    role: 'Pengusaha Warung Canai',
    x: -13.2,
    z: -9.5,
    yaw: 0.5,
    shirtColor: 0x1d4ed8,
    sarongColor: 0x92400e,
    headwear: 'terendak',
    accessory: 'dayung',
    waypoints: [
      [-13.2, -9.5],
      [-14.2, -8.2],
      [-12.2, -10.5],
    ],
  },
  {
    id: 'adik_danial',
    name: 'Adik Danial',
    role: 'Anak Kampung',
    x: 22.8,
    z: 1.8,
    yaw: 0.7,
    shirtColor: 0xd97706,
    sarongColor: 0x334155,
    headwear: 'none',
    accessory: 'none',
    waypoints: [
      [22.4, 1.8],
      [26.0, 2.0],
      [29.5, 2.0],
      [23.0, 0.2],
    ],
  },
  {
    id: 'mak_cik_limah',
    name: 'Mak Cik Limah',
    role: 'Penduduk Kampung',
    x: 3.8,
    z: 10.2,
    yaw: -1.2,
    shirtColor: 0xbe185d,
    sarongColor: 0xfde68a,
    headwear: 'tudung',
    accessory: 'bakul',
    partnerId: 'pak_cik_dolah',
    waypoints: [
      [3.8, 10.2],
      [4.9, 11.4],
      [3.5, 11.8],
    ],
  },
  {
    id: 'pak_cik_dolah',
    name: 'Pak Cik Dolah',
    role: 'Penduduk Kampung',
    x: 1.8,
    z: 9.6,
    yaw: 1.3,
    shirtColor: 0x047857,
    sarongColor: 0x1f2937,
    headwear: 'kopiah',
    accessory: 'tasbih',
    partnerId: 'mak_cik_limah',
    waypoints: [
      [1.8, 9.6],
      [0.6, 11.6],
      [1.4, 13.0],
    ],
  },
  {
    id: 'ustaz_osman',
    name: 'Ustaz Osman',
    role: 'Pembimbing CP 1',
    x: -7.8,
    z: 2.2,
    yaw: 0.9,
    shirtColor: 0xf8fafc,
    sarongColor: 0x14532d,
    headwear: 'kopiah',
    accessory: 'kitab',
    waypoints: [
      [-7.8, 2.2],
      [-6.4, 3.6],
      [-8.4, 0.8],
    ],
  },
  {
    id: 'imam_amin',
    name: 'Imam Amin',
    role: 'Pembimbing CP 2',
    x: 13.4,
    z: -8.6,
    yaw: 1.1,
    shirtColor: 0x0284c7,
    sarongColor: 0xfef3c7,
    headwear: 'kopiah',
    accessory: 'kitab',
    waypoints: [
      [13.4, -8.6],
      [14.8, -7.2],
      [12.6, -10.0],
    ],
  },
];

export const VILLAGER_INTERACTION_LINES: { npcId: string; text: string }[] = [
  { npcId: 'pak_mat', text: 'Roti canai garing sudah siap! Pastikan kutip Buku dahulu.' },
  { npcId: 'pak_mat', text: 'Dengarkan 4 klip Surah Al-Waqi’ah dengan tenang di sini.' },
  { npcId: 'adik_danial', text: 'Wah, kereta dan motor lalu-lalang di jalan raya sebelah sana!' },
  { npcId: 'adik_danial', text: 'Jangan lupa cari Botol sebelum menuju ke Jeti tepi Pantai!' },
  { npcId: 'mak_cik_limah', text: 'Cantiknya bandar moden bersebelahan kampung pantai kita.' },
  { npcId: 'mak_cik_limah', text: 'Cuba sapa kawan-kawan sambil mencari Belon dan Payung!' },
  { npcId: 'pak_cik_dolah', text: 'Assalamualaikum! Lihat orang ramai melintas di zebra cross.' },
  { npcId: 'pak_cik_dolah', text: 'Jika nyawa hilang, ia akan dipulihkan selepas 3 minit.' },
  { npcId: 'ustaz_osman', text: 'Ingat ya, Tarannum Nahawand berasal dari Hamadan, Parsi.' },
  { npcId: 'ustaz_osman', text: 'Kutip Belon dahulu untuk aktifkan kuiz Jawi di Surau Osman!' },
  { npcId: 'imam_amin', text: 'Susunan tabaqat Nahawand lazimnya bermula daripada Nawa (نوى).' },
  { npcId: 'imam_amin', text: 'Cari Payung di sekitar kampung sebelum ke Rumah Imam Amin.' },
];
