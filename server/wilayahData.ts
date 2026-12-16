export interface WilayahItem {
  id: string;
  name: string;
}

const FALLBACK_PROVINCES: WilayahItem[] = [
  { id: '11', name: 'ACEH' },
  { id: '12', name: 'SUMATERA UTARA' },
  { id: '13', name: 'SUMATERA BARAT' },
  { id: '14', name: 'RIAU' },
  { id: '15', name: 'JAMBI' },
  { id: '16', name: 'SUMATERA SELATAN' },
  { id: '17', name: 'BENGKULU' },
  { id: '18', name: 'LAMPUNG' },
  { id: '31', name: 'DKI JAKARTA' },
  { id: '32', name: 'JAWA BARAT' },
  { id: '33', name: 'JAWA TENGAH' },
  { id: '34', name: 'DI YOGYAKARTA' },
  { id: '35', name: 'JAWA TIMUR' },
  { id: '36', name: 'BANTEN' },
  { id: '51', name: 'BALI' },
  { id: '73', name: 'SULAWESI SELATAN' },
];

const FALLBACK_REGENCIES: Record<string, WilayahItem[]> = {
  '32': [
    { id: '3201', name: 'KABUPATEN BOGOR' },
    { id: '3202', name: 'KABUPATEN SUKABUMI' },
    { id: '3203', name: 'KABUPATEN CIANJUR' },
    { id: '3204', name: 'KABUPATEN BANDUNG' },
    { id: '3205', name: 'KABUPATEN GARUT' },
    { id: '3206', name: 'KABUPATEN TASIKMALAYA' },
    { id: '3207', name: 'KABUPATEN CIAMIS' },
    { id: '3218', name: 'KABUPATEN PANGANDARAN' },
    { id: '3273', name: 'KOTA BANDUNG' },
    { id: '3278', name: 'KOTA TASIKMALAYA' },
  ],
  '31': [
    { id: '3171', name: 'KOTA JAKARTA SELATAN' },
    { id: '3172', name: 'KOTA JAKARTA TIMUR' },
    { id: '3173', name: 'KOTA JAKARTA PUSAT' },
    { id: '3174', name: 'KOTA JAKARTA BARAT' },
  ],
  '33': [
    { id: '3301', name: 'KABUPATEN CILACAP' },
    { id: '3302', name: 'KABUPATEN BANYUMAS' },
    { id: '3374', name: 'KOTA SEMARANG' },
  ],
  '35': [
    { id: '3507', name: 'KABUPATEN MALANG' },
    { id: '3578', name: 'KOTA SURABAYA' },
  ],
  '36': [
    { id: '3602', name: 'KABUPATEN LEBAK' },
    { id: '3671', name: 'KOTA TANGERANG' },
  ],
};

const FALLBACK_DISTRICTS: Record<string, WilayahItem[]> = {
  '3206': [
    { id: '3206010', name: 'CIPATUJAH' },
    { id: '3206020', name: 'KARANGNUNGGAL' },
    { id: '3206030', name: 'CIKALONG' },
    { id: '3206040', name: 'PANCATENGAH' },
    { id: '3206050', name: 'CIKATOMAS' },
    { id: '3206060', name: 'CIBALONG' },
    { id: '3206070', name: 'PARUNGPONTENG' },
    { id: '3206080', name: 'BANTARKALONG' },
    { id: '3206190', name: 'SINGAPARNA' },
  ],
  '3278': [
    { id: '3278010', name: 'KAWALU' },
    { id: '3278040', name: 'TAWANG' },
  ],
  '3205': [
    { id: '3205010', name: 'CISEWU' },
    { id: '3205190', name: 'GARUT KOTA' },
  ],
};

const FALLBACK_VILLAGES: Record<string, WilayahItem[]> = {
  '3206030': [
    { id: '3206030001', name: 'MANDALAJAYA' },
    { id: '3206030002', name: 'CIKALONG' },
    { id: '3206030003', name: 'CIKANCRA' },
    { id: '3206030004', name: 'TONJONGSARI' },
    { id: '3206030005', name: 'SINGKIR' },
    { id: '3206030006', name: 'PANYIARAN' },
    { id: '3206030007', name: 'CIBEBER' },
    { id: '3206030008', name: 'CIDADALI' },
    { id: '3206030009', name: 'KUBANGSARI' },
    { id: '3206030010', name: 'CIKADU' },
    { id: '3206030011', name: 'SINDANGJAYA' },
    { id: '3206030012', name: 'KALAPAGENEP' },
    { id: '3206030013', name: 'CIMANUK' },
  ],
  '3206020': [
    { id: '3206020001', name: 'KARANGNUNGGAL' },
    { id: '3206020002', name: 'SARIMUKTI' },
    { id: '3206020003', name: 'CIKAPINIS' },
  ],
  '3206010': [
    { id: '3206010001', name: 'CIPATUJAH' },
    { id: '3206010002', name: 'CIANDUM' },
  ],
};

const cache = new Map<string, WilayahItem[]>();
const WILAYAH_API_BASE = 'https://emsifa.github.io/api-wilayah-indonesia/api';

function isValidCode(code: string): boolean {
  return /^[0-9]{1,12}$/.test(code);
}

async function fetchWilayahJson(url: string): Promise<WilayahItem[] | null> {
  const cached = cache.get(url);
  if (cached) return cached;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ id: string; name: string }>;
    if (!Array.isArray(data) || data.length === 0) return null;
    const cleaned = data.map((item) => ({
      id: String(item.id),
      name: String(item.name),
    }));
    cache.set(url, cleaned);
    return cleaned;
  } catch {
    return null;
  }
}

export async function getProvinces(): Promise<WilayahItem[]> {
  const remote = await fetchWilayahJson(`${WILAYAH_API_BASE}/provinces.json`);
  return remote ?? FALLBACK_PROVINCES;
}

export async function getRegencies(provinceId: string): Promise<WilayahItem[]> {
  if (!isValidCode(provinceId)) return [];
  const remote = await fetchWilayahJson(`${WILAYAH_API_BASE}/regencies/${provinceId}.json`);
  return remote ?? FALLBACK_REGENCIES[provinceId] ?? [{ id: `${provinceId}01`, name: 'KABUPATEN UTAMA' }];
}

export async function getDistricts(regencyId: string): Promise<WilayahItem[]> {
  if (!isValidCode(regencyId)) return [];
  const remote = await fetchWilayahJson(`${WILAYAH_API_BASE}/districts/${regencyId}.json`);
  return remote ?? FALLBACK_DISTRICTS[regencyId] ?? [{ id: `${regencyId}010`, name: 'KECAMATAN UTAMA' }];
}

export async function getVillages(districtId: string): Promise<WilayahItem[]> {
  if (!isValidCode(districtId)) return [];
  const remote = await fetchWilayahJson(`${WILAYAH_API_BASE}/villages/${districtId}.json`);
  return remote ?? FALLBACK_VILLAGES[districtId] ?? [{ id: `${districtId}001`, name: 'DESA UTAMA' }];
}
