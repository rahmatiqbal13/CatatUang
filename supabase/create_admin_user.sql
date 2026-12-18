-- =============================================================
-- BUAT AKUN ADMIN — Alternatif via SQL Editor
-- Jalankan di Supabase SQL Editor SETELAH semua file di supabase/README.md
--
-- CATATAN: Cara yang lebih mudah adalah lewat API route.
-- Lihat instruksi di bawah.
-- =============================================================

-- Langkah 1: Aktifkan pgcrypto (wajib untuk crypt & gen_salt)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Langkah 2: Masukkan user admin
INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  last_sign_in_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_token,
  email_change,
  email_change_token_new,
  recovery_token
)
VALUES (
  '00000000-0000-0000-0000-000000000000',
  gen_random_uuid(),
  'authenticated',
  'authenticated',
  'admin@direktorat.ac.id',
  crypt('GANTI_DENGAN_PASSWORD_KUAT', gen_salt('bf')),  -- ganti sebelum dijalankan; jangan commit password asli
  NOW(),
  NOW(),
  '{"provider": "email", "providers": ["email"]}',
  '{"username": "admin", "display_name": "Administrator"}',
  NOW(),
  NOW(),
  '',
  '',
  '',
  ''
);

-- Langkah 3: Profil super_admin (tanpa ini akun tidak punya role dan tidak bisa
-- menyetujui pengeluaran atau membuka halaman Pengguna). Butuh profiles_and_rls.sql.
INSERT INTO public.profiles (id, nama, role, is_active)
SELECT id, 'Administrator', 'super_admin', true
FROM auth.users
WHERE email = 'admin@direktorat.ac.id'
ON CONFLICT (id) DO UPDATE SET role = 'super_admin', is_active = true;

-- Langkah 4: Verifikasi
SELECT id, email, created_at, email_confirmed_at
FROM auth.users
WHERE email = 'admin@direktorat.ac.id';
