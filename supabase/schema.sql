-- =============================================================
-- KEUANGAN DIREKTORAT — Database Schema
-- Jalankan file ini di Supabase SQL Editor
--
-- Ini file PERTAMA. Urutan lengkap file berikutnya: lihat supabase/README.md
-- =============================================================

-- ─────────────────────────────────────────
-- 1. TABEL SUMBER DANA
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.sumber_dana (
  id         BIGSERIAL PRIMARY KEY,
  nama       TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- 2. TABEL KATEGORI PENGELUARAN
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.kategori (
  id         BIGSERIAL PRIMARY KEY,
  nama       TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- 3. TABEL DANA MASUK
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.dana_masuk (
  id         BIGSERIAL PRIMARY KEY,
  nama_dana  TEXT NOT NULL,
  jumlah     NUMERIC(18, 2) NOT NULL DEFAULT 0,
  tanggal    DATE NOT NULL,
  sumber     TEXT NOT NULL,
  keterangan TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- 4. TABEL PENGELUARAN
-- ─────────────────────────────────────────
-- Postgres tidak mendukung CREATE TYPE IF NOT EXISTS
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'status_pengeluaran' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.status_pengeluaran AS ENUM ('pending', 'approved', 'rejected');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.pengeluaran (
  id          BIGSERIAL PRIMARY KEY,
  dana_id     BIGINT NOT NULL REFERENCES public.dana_masuk(id) ON DELETE RESTRICT,
  nama_dana   TEXT NOT NULL,
  uraian      TEXT NOT NULL,
  kategori    TEXT NOT NULL,
  jumlah      NUMERIC(18, 2) NOT NULL DEFAULT 0,
  tanggal     DATE NOT NULL,
  keterangan  TEXT,
  status      public.status_pengeluaran NOT NULL DEFAULT 'pending',
  approved_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- 5. TABEL SETTINGS
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.settings (
  id         BIGSERIAL PRIMARY KEY,
  key        TEXT NOT NULL UNIQUE,
  value      TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- 6. TABEL ACTIVITY LOG
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.activity_log (
  id          BIGSERIAL PRIMARY KEY,
  aksi        TEXT NOT NULL,
  keterangan  TEXT,
  entity_type TEXT,
  entity_id   BIGINT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- 7. ROW LEVEL SECURITY (RLS)
-- ─────────────────────────────────────────
ALTER TABLE public.sumber_dana    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kategori       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dana_masuk     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pengeluaran    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_log   ENABLE ROW LEVEL SECURITY;

-- Hanya user yang sudah login (authenticated) yang bisa akses tabel di bawah
-- settings & activity_log sengaja TIDAK diberi policy di sini: policy-nya diatur
-- migrate_security_hardening.sql / migrate_audit_log.sql. Policy FOR ALL di sini akan
-- membuka kembali keduanya bila file ini dijalankan ulang.
DROP POLICY IF EXISTS "authenticated_select" ON public.sumber_dana;
CREATE POLICY "authenticated_select" ON public.sumber_dana    FOR ALL TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "authenticated_select" ON public.kategori;
CREATE POLICY "authenticated_select" ON public.kategori       FOR ALL TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "authenticated_select" ON public.dana_masuk;
CREATE POLICY "authenticated_select" ON public.dana_masuk     FOR ALL TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "authenticated_select" ON public.pengeluaran;
CREATE POLICY "authenticated_select" ON public.pengeluaran    FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ─────────────────────────────────────────
-- 8. DATA AWAL (SEED)
-- ─────────────────────────────────────────

-- Kategori pengeluaran default
INSERT INTO public.kategori (nama) VALUES
  ('ATK & Perlengkapan Kantor'),
  ('Perjalanan Dinas'),
  ('Honor & Jasa'),
  ('Konsumsi & Akomodasi'),
  ('Pemeliharaan & Perbaikan'),
  ('Pengembangan SDM'),
  ('Kegiatan Mahasiswa'),
  ('Operasional Lainnya')
ON CONFLICT (nama) DO NOTHING;

-- Sumber dana default
INSERT INTO public.sumber_dana (nama) VALUES
  ('DIPA'),
  ('BLU'),
  ('Dana Mandiri'),
  ('Hibah'),
  ('Kerjasama'),
  ('PNBP')
ON CONFLICT (nama) DO NOTHING;

-- Settings default
INSERT INTO public.settings (key, value) VALUES
  ('nama_direktorat', 'Direktorat Kemahasiswaan'),
  ('currency', 'IDR')
ON CONFLICT (key) DO NOTHING;
