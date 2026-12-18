-- =============================================================
-- AUDIT LOG OTOMATIS — Jalankan di Supabase SQL Editor
-- Jalankan SETELAH migrate_security_hardening.sql dan migrate_nota.sql.
-- Aman dijalankan berkali-kali (idempotent).
--
-- Masalah: activity_log tidak mencatat siapa pelakunya, bisa diisi
-- bebas oleh user mana pun, dan aplikasi hanya mencatat satu aksi
-- (tambah pemasukan). Ubah/hapus data uang tidak meninggalkan jejak.
--
-- Setelah file ini:
-- - Setiap INSERT/UPDATE/DELETE pada tabel data dicatat otomatis oleh
--   trigger database, lengkap dengan user (auth.uid()) dan isi baris
--   sebelum/sesudah. Tidak bergantung pada kode aplikasi.
-- - User tidak bisa lagi menulis langsung ke activity_log (log tidak
--   bisa dipalsukan); hanya trigger yang menulis.
-- - Hanya super_admin yang bisa membaca log.
-- =============================================================

-- ─────────────────────────────────────────
-- 1. Kolom baru
-- ─────────────────────────────────────────
ALTER TABLE public.activity_log
  ADD COLUMN IF NOT EXISTS user_id    UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS user_nama  TEXT,   -- disalin saat kejadian; tetap terbaca walau user dihapus
  ADD COLUMN IF NOT EXISTS data_lama  JSONB,
  ADD COLUMN IF NOT EXISTS data_baru  JSONB;

CREATE INDEX IF NOT EXISTS activity_log_entity_idx  ON public.activity_log (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS activity_log_created_idx ON public.activity_log (created_at DESC);
CREATE INDEX IF NOT EXISTS activity_log_user_idx    ON public.activity_log (user_id);

-- ─────────────────────────────────────────
-- 2. Fungsi trigger audit
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.audit_row()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  lama JSONB := CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) END;
  baru JSONB := CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) END;
  baris JSONB := COALESCE(baru, lama);
  uid UUID := auth.uid();
BEGIN
  -- Update yang tidak mengubah apa pun selain updated_at tidak perlu dicatat
  IF TG_OP = 'UPDATE' AND (lama - 'updated_at') = (baru - 'updated_at') THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.activity_log (aksi, keterangan, entity_type, entity_id, user_id, user_nama, data_lama, data_baru)
  VALUES (
    TG_OP,
    CASE WHEN uid IS NULL THEN 'Perubahan dari SQL Editor / service role' END,
    TG_TABLE_NAME,
    -- profiles memakai UUID sebagai id; untuk tabel itu id ada di data_lama/data_baru
    CASE WHEN baris->>'id' ~ '^\d+$' THEN (baris->>'id')::BIGINT END,
    uid,
    (SELECT nama FROM public.profiles WHERE id = uid),
    lama,
    baru
  );
  RETURN NULL;
END;
$$;

-- ─────────────────────────────────────────
-- 3. Pasang di semua tabel data (yang ada)
-- ─────────────────────────────────────────
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'buku', 'dana_masuk', 'pemasukan', 'pengeluaran', 'peminjaman',
    'bukti_uang', 'nota', 'toko', 'kategori', 'sumber_dana', 'settings', 'profiles',
    'invoice', 'kwitansi', 'rab'  -- tabel lama; dilewati bila sudah dihapus
  ]
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS audit_row ON public.%I', t);
      EXECUTE format(
        'CREATE TRIGGER audit_row AFTER INSERT OR UPDATE OR DELETE ON public.%I
           FOR EACH ROW EXECUTE FUNCTION public.audit_row()', t);
    END IF;
  END LOOP;
END $$;

-- ─────────────────────────────────────────
-- 4. RLS: hanya super_admin boleh baca; tidak ada yang boleh tulis langsung
-- (trigger SECURITY DEFINER milik owner tabel tetap bisa menulis)
-- ─────────────────────────────────────────
DO $$
DECLARE pol RECORD;
BEGIN
  FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'activity_log'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.activity_log', pol.policyname);
  END LOOP;
END $$;

ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "activity_log_select_super_admin" ON public.activity_log
  FOR SELECT TO authenticated USING (public.is_super_admin());

-- Contoh: siapa mengubah/menghapus pemasukan dalam 30 hari terakhir
-- SELECT created_at, user_nama, aksi, entity_id, data_lama->>'jumlah' AS lama, data_baru->>'jumlah' AS baru
-- FROM activity_log
-- WHERE entity_type = 'pemasukan' AND aksi IN ('UPDATE', 'DELETE') AND created_at > NOW() - INTERVAL '30 days'
-- ORDER BY created_at DESC;
