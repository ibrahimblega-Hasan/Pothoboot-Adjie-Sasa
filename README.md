# Virtual Photobooth Azizah & Randy

Web statis (HTML/CSS/JS). Tidak perlu build.

## Coba di laptop
    python3 -m http.server 8000
Buka http://localhost:8000. Tanpa Supabase = mode demo (data hanya di perangkat itu).
Kamera hanya jalan di localhost atau HTTPS.

## Pasang online
1. Buat project di supabase.com, jalankan `supabase.sql` di SQL Editor.
2. Authentication: matikan pendaftaran akun baru, lalu buat satu user untuk mempelai.
3. Daftarkan user itu (ganti emailnya):
       insert into public.admins select id from auth.users where email = 'email@kamu.com';
4. Isi `supabaseUrl` dan `supabaseAnonKey` (anon/publishable) di `config.js`.
5. Unggah folder ini ke Netlify, Vercel, atau Cloudflare Pages.
6. Isi `linkAcara` dengan alamat web, unggah ulang.

## Alamat
- `#/` beranda
- `#/qr` kode QR untuk dicetak
- `#/mempelai` login mempelai (melihat yang privat juga)

## Sebelum hari H
- Tes di Android dan iPhone, termasuk link yang dibuka dari WhatsApp.
- Cek kuota penyimpanan dan transfer paket Supabase. Video paling boros.
- Siapa pun yang punya link bisa mengirim tanpa moderasi. Hapus kiriman yang tidak pantas lewat dashboard Supabase.
- Galeri menampilkan 200 kiriman terbaru.
