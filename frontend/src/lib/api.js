async function request(path, options = {}) {
  const { method = 'GET', body } = options;
  const headers = { Accept: 'application/json' };
  const init = { method, credentials: 'same-origin', headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const res = await fetch(path, init);
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = { status: 'error', error: `Respons server tidak valid (HTTP ${res.status}).` };
  }
  if (!res.ok) {
    const err = new Error(data?.error || `Permintaan gagal (HTTP ${res.status}).`);
    err.status = res.status;
    err.fields = data?.fields || null;
    err.fallbackManual = Boolean(data?.fallback_manual);
    throw err;
  }
  return data;
}

export const api = {
  me: () => request('api/auth/me'),
  login: (username, password) => request('api/auth/login', { method: 'POST', body: { username, password } }),
  logout: () => request('api/auth/logout', { method: 'POST' }),

  listMenu: (params = {}) => {
    const sp = new URLSearchParams();
    if (params.aktif !== undefined && params.aktif !== '') sp.set('aktif', String(params.aktif));
    if (params.kategori) sp.set('kategori', params.kategori);
    const qs = sp.toString();
    return request(`api/menu${qs ? '?' + qs : ''}`);
  },
  createMenu: (payload) => request('api/menu', { method: 'POST', body: payload }),
  toggleMenuAktif: (id, aktif) => request(`api/menu/${id}/aktif`, { method: 'PATCH', body: { aktif } }),

  listDapur: () => request('api/dapur'),
  createPesanan: (payload) => request('api/pesanan', { method: 'POST', body: payload }),
  updateStatusPesanan: (id, status) => request(`api/pesanan/${id}/status`, { method: 'PATCH', body: { status } }),
  listRiwayat: (q = '') => request(`api/riwayat${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`),

  rekomendasiMenuAi: (payload) => request('api/ai/rekomendasi-menu', { method: 'POST', body: payload }),
};

export function formatRupiah(num) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(num || 0));
}

export function formatTanggal(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export const KATEGORI_LABEL = {
  nasi_kotak: 'Nasi Kotak',
  prasmanan: 'Prasmanan',
  kue: 'Kue',
};
