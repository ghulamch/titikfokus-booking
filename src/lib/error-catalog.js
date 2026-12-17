export const ERROR_CATALOG = {
  "400": {
    code: "400",
    tag: "HTTP 400 • BAD REQUEST",
    title: "Permintaan Tidak Dapat Diproses",
    description:
      "Format permintaan atau parameter tautan tidak sesuai. Periksa kembali alamat URL atau ulangi langkah dari halaman utama.",
    primaryAction: { label: "Kembali ke Beranda", href: "/" },
    secondaryAction: { label: "Pusat Bantuan", href: "/pusat-bantuan" },
    illustration: "request",
  },
  "401": {
    code: "401",
    tag: "HTTP 401 • UNAUTHORIZED",
    title: "Masuk Diperlukan Untuk Melanjutkan",
    description:
      "Sesi Anda telah berakhir atau akun belum terautentikasi. Silakan masuk terlebih dahulu untuk membuka halaman ini.",
    primaryAction: { label: "Masuk ke Akun", href: "/login" },
    secondaryAction: { label: "Kembali ke Beranda", href: "/" },
    illustration: "lock",
  },
  "403": {
    code: "403",
    tag: "HTTP 403 • FORBIDDEN",
    title: "Akses Halaman Ditolak",
    description:
      "Akun Anda tidak memiliki hak akses untuk membuka halaman atau sumber daya ini. Area ini khusus untuk peran yang berwenang.",
    primaryAction: { label: "Kembali ke Beranda", href: "/" },
    secondaryAction: { label: "Masuk dengan Akun Lain", href: "/login" },
    illustration: "shield",
  },
  "404": {
    code: "404",
    tag: "HTTP 404 • NOT FOUND",
    title: "Halaman Tidak Ditemukan",
    description:
      "Halaman atau data yang Anda cari tidak tersedia, sudah dipindahkan, atau tautannya sudah tidak aktif.",
    primaryAction: { label: "Kembali ke Beranda", href: "/" },
    secondaryAction: { label: "Pilih Ruang Kerja", href: "/ruang" },
    illustration: "blueprint",
  },
  "408": {
    code: "408",
    tag: "HTTP 408 • REQUEST TIMEOUT",
    title: "Waktu Koneksi Habis",
    description:
      "Permintaan membutuhkan waktu terlalu lama untuk diproses oleh server. Silakan muat ulang atau coba beberapa saat lagi.",
    primaryAction: { label: "Kembali ke Beranda", href: "/" },
    secondaryAction: { label: "Pusat Bantuan", href: "/pusat-bantuan" },
    illustration: "server",
  },
  "429": {
    code: "429",
    tag: "HTTP 429 • TOO MANY REQUESTS",
    title: "Terlalu Banyak Permintaan",
    description:
      "Terjadi terlalu banyak permintaan dalam waktu singkat. Tunggu beberapa saat sebelum melanjutkan aktivitas Anda.",
    primaryAction: { label: "Kembali ke Beranda", href: "/" },
    secondaryAction: { label: "Pusat Bantuan", href: "/pusat-bantuan" },
    illustration: "server",
  },
  "500": {
    code: "500",
    tag: "HTTP 500 • INTERNAL SERVER ERROR",
    title: "Terjadi Gangguan pada Server",
    description:
      "Sistem mengalami kendala tak terduga saat memproses permintaan ini. Silakan coba muat ulang halaman atau kembali ke beranda.",
    primaryAction: { label: "Kembali ke Beranda", href: "/" },
    secondaryAction: { label: "Pusat Bantuan", href: "/pusat-bantuan" },
    illustration: "server",
  },
  "502": {
    code: "502",
    tag: "HTTP 502 • BAD GATEWAY",
    title: "Koneksi Gateway Terputus",
    description:
      "Server penghubung menerima respons tidak valid saat memproses permintaan. Silakan coba kembali beberapa saat lagi.",
    primaryAction: { label: "Kembali ke Beranda", href: "/" },
    secondaryAction: { label: "Pusat Bantuan", href: "/pusat-bantuan" },
    illustration: "server",
  },
  "503": {
    code: "503",
    tag: "HTTP 503 • SERVICE UNAVAILABLE",
    title: "Layanan Sedang Pemeliharaan",
    description:
      "Layanan sementara tidak tersedia karena beban tinggi atau pemeliharaan terjadwal. Silakan kembali beberapa menit lagi.",
    primaryAction: { label: "Kembali ke Beranda", href: "/" },
    secondaryAction: { label: "Lokasi Operasional", href: "/lokasi" },
    illustration: "server",
  },
};
