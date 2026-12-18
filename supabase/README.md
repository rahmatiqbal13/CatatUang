# Database (Supabase)

Semua file dijalankan manual di **Supabase SQL Editor**. Setiap file aman dijalankan ulang (idempotent),
kecuali `create_admin_user.sql` (jalankan sekali — dijalankan ulang akan membuat akun ganda).

## Setup database baru — jalankan berurutan

| # | File | Isi |
|---|------|-----|
| 1 | `schema.sql` | Tabel dasar: sumber_dana, kategori, dana_masuk, pengeluaran, settings, activity_log + seed |
| 2 | `fix_rls_policies.sql` | Policy RLS tabel dasar |
| 3 | `profiles_and_rls.sql` | Tabel profiles, `is_super_admin()` |
| 4 | `migrate_buku_pemasukan.sql` | Buku, ledger pemasukan, `dana_masuk.buku_id` (menghapus `dana_masuk.jumlah`) |
| 5 | `migrate_peminjaman.sql` | Tabel peminjaman |
| 6 | `migrate_peminjaman_pemberi.sql` | Kolom pemberi per peminjaman |
| 7 | `migrate_bukti_uang.sql` | Tabel bukti_uang |
| 8 | `migrate_security_hardening.sql` | Guard approval pengeluaran, settings hanya super_admin, nomor bukti unik — **butuh 3, 4, 7** |
| 9 | `migrate_nota.sql` | Tabel toko & nota |
| 10 | `migrate_nota_kasir.sql` | Kolom kasir di nota |
| 11 | `migrate_saldo_guard.sql` | Pemasukan tidak boleh diubah/dihapus sampai saldo minus; jumlah > 0 — **butuh 8** |
| 12 | `migrate_audit_log.sql` | Audit log otomatis (siapa, kapan, data sebelum/sesudah) — **butuh 8 dan 9** |
| 13 | `create_admin_user.sql` | Akun super_admin pertama (ganti email & password dulu) — atau buat user lewat Dashboard lalu jalankan langkah 3 di file ini |

## Database yang sudah berjalan (production)

File 1–10 sudah pernah dijalankan. Yang baru hanya **11** lalu **12**.

## Jangan dijalankan

- `migrate_data.sql` — arsip impor satu kali dari data lama; sudah dijalankan dan tidak cocok lagi dengan skema sekarang.
- `migrate_dokumen_umum.sql` — tabel invoice/kwitansi/rab lama, sudah digantikan `migrate_bukti_uang.sql`. Tidak diperlukan untuk setup baru.

## Aturan menambah migrasi

- Nama file `migrate_<topik>.sql`, tambahkan di tabel di atas sesuai urutannya.
- Buat idempotent: `IF NOT EXISTS`, `CREATE OR REPLACE`, `DROP ... IF EXISTS` sebelum `CREATE POLICY/TRIGGER`.
- Jangan membuat policy `FOR ALL ... USING (true)` untuk `settings` atau `activity_log`: itu membuka kembali
  pembatasan dari file 8 dan 12.
