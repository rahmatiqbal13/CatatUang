-- =============================================================
-- SALDO GUARD — Jalankan di Supabase SQL Editor
-- Jalankan SETELAH migrate_security_hardening.sql.
-- Aman dijalankan berkali-kali (idempotent).
--
-- Masalah: cek saldo di pengeluaran_guard hanya berjalan saat
-- pengeluaran DISETUJUI. Setelah itu pemasukan masih bisa diubah
-- atau dihapus sehingga saldo dompet menjadi minus tanpa ada yang
-- mencegah.
--
-- 1. pemasukan_saldo_guard: menolak ubah/hapus pemasukan yang
--    membuat saldo dompet (pemasukan − pengeluaran disetujui) < 0.
-- 2. Jumlah pemasukan & pengeluaran wajib > 0 untuk baris baru.
-- =============================================================

-- ─────────────────────────────────────────
-- 1. PEMASUKAN: tidak boleh membuat saldo minus
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.pemasukan_saldo_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  saldo NUMERIC;
BEGIN
  -- SQL Editor / service role (tanpa user login) tidak dibatasi, sama seperti pengeluaran_guard
  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;

  -- Hanya perubahan yang MENGURANGI saldo dompet lama yang perlu dicek; menambah
  -- pemasukan selalu boleh, juga pada dompet yang saldonya sudah minus dari dulu.
  IF TG_OP = 'UPDATE'
     AND NEW.dana_id = OLD.dana_id
     AND NEW.jumlah >= OLD.jumlah THEN
    RETURN NULL;
  END IF;

  -- Kunci baris dana yang sama dengan yang dikunci pengeluaran_guard saat approval,
  -- supaya approval dan hapus pemasukan yang bersamaan tidak sama-sama lolos.
  -- Query berikut berjalan dengan snapshot baru setelah kunci didapat (READ COMMITTED).
  PERFORM 1 FROM public.dana_masuk WHERE id = OLD.dana_id FOR UPDATE;

  SELECT COALESCE((SELECT SUM(jumlah) FROM public.pemasukan WHERE dana_id = OLD.dana_id), 0)
       - COALESCE((SELECT SUM(jumlah) FROM public.pengeluaran
                   WHERE dana_id = OLD.dana_id AND status = 'approved'), 0)
    INTO saldo;

  IF saldo < 0 THEN
    RAISE EXCEPTION 'Saldo dompet akan menjadi minus (Rp %) karena pengeluaran yang sudah disetujui. Batalkan dulu pengeluarannya atau tambah pemasukan lain.',
      to_char(saldo, 'FM999G999G999G990');
  END IF;

  RETURN NULL;
END;
$$;

-- AFTER: perhitungan saldo sudah memasukkan perubahan baris ini.
DROP TRIGGER IF EXISTS pemasukan_saldo_guard ON public.pemasukan;
CREATE TRIGGER pemasukan_saldo_guard
  AFTER UPDATE OR DELETE ON public.pemasukan
  FOR EACH ROW EXECUTE FUNCTION public.pemasukan_saldo_guard();

-- ─────────────────────────────────────────
-- 2. Jumlah harus positif
-- NOT VALID: hanya berlaku untuk baris baru/yang diubah, data lama tidak dicek.
-- Cek data lama: SELECT id, jumlah FROM pemasukan WHERE jumlah <= 0;
--               SELECT id, jumlah FROM pengeluaran WHERE jumlah <= 0;
-- Bila kosong, boleh jalankan: ALTER TABLE ... VALIDATE CONSTRAINT ...;
-- ─────────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pemasukan_jumlah_positif') THEN
    ALTER TABLE public.pemasukan ADD CONSTRAINT pemasukan_jumlah_positif CHECK (jumlah > 0) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pengeluaran_jumlah_positif') THEN
    ALTER TABLE public.pengeluaran ADD CONSTRAINT pengeluaran_jumlah_positif CHECK (jumlah > 0) NOT VALID;
  END IF;
END $$;

-- Cek dompet yang SAAT INI sudah minus (perlu dibereskan manual, trigger tidak mengubah data lama):
-- SELECT d.id, d.nama_dana,
--        COALESCE((SELECT SUM(jumlah) FROM pemasukan p WHERE p.dana_id = d.id), 0)
--      - COALESCE((SELECT SUM(jumlah) FROM pengeluaran k WHERE k.dana_id = d.id AND k.status = 'approved'), 0) AS saldo
-- FROM dana_masuk d
-- ORDER BY saldo;
