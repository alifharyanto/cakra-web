export type SourceCodeFormat = "ZIP" | "GITHUB";

export function buildInstallTutorialTemplate(
  sourceType: SourceCodeFormat,
  productName: string,
  sourceUrl?: string | null
): string {
  const safeName = productName.trim() || "Produk Digital CakraWeb";
  const link = sourceUrl?.trim() || "https://example.com/source";

  if (sourceType === "GITHUB") {
    return `# Panduan Instalasi — ${safeName}

Format pengiriman: **Repository GitHub**

## 1. Persiapan
Pastikan **Git** dan **Node.js (LTS v20+)** sudah terpasang di komputer Anda:

\`\`\`bash
git --version
node -v
\`\`\`

## 2. Clone Repository
Unduh source code ke komputer lokal:

\`\`\`bash
git clone ${link}
cd nama-folder-project
\`\`\`

## 3. Install Dependensi
\`\`\`bash
npm install
\`\`\`

## 4. Konfigurasi Environment
Salin file \`.env.example\` menjadi \`.env.local\`, lalu sesuaikan kredensial Anda (database, API key, dll).

## 5. Jalankan Aplikasi
\`\`\`bash
# Mode development
npm run dev

# Build & jalankan production
npm run build
npm start
\`\`\`

> Butuh bantuan instalasi atau deploy? Buat tiket di menu **CS Langsung** pada Dashboard Klien.
`;
  }

  return `# Panduan Instalasi — ${safeName}

Format pengiriman: **Arsip ZIP**

## 1. Unduh & Ekstrak
1. Klik tombol **Unduh Source ZIP** di halaman **Pembelian** ([tautan file](${link})).
2. Ekstrak folder ZIP menggunakan **WinRAR**, **7-Zip**, atau **File Explorer / Finder**.

## 2. Buka Project di Terminal
Masuk ke folder hasil ekstrak menggunakan VS Code atau terminal.

## 3. Install Dependensi *(untuk aplikasi Node.js / web)*
\`\`\`bash
npm install
\`\`\`

## 4. Konfigurasi Environment
Jika terdapat file \`.env.example\`, salin menjadi \`.env.local\` lalu isi nilai yang diperlukan.

## 5. Jalankan Project
\`\`\`bash
npm run dev
\`\`\`

*Untuk template HTML statis, cukup buka file \`index.html\` langsung di browser atau unggah ke hosting Anda.*

> Butuh bantuan setup hosting & domain? Hubungi kami melalui menu **CS Langsung** pada Dashboard Klien.
`;
}
