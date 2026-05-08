-- ONE App: RLS Policies für Queue-System
-- Ausführen in: Supabase Dashboard → SQL Editor

-- ============================================
-- USERS
-- ============================================
-- User kann eigenen Eintrag erstellen
CREATE POLICY "Users can insert own profile"
  ON users FOR INSERT
  WITH CHECK (auth.uid() = id);

-- User kann eigenen Eintrag lesen
CREATE POLICY "Users can read own profile"
  ON users FOR SELECT
  USING (auth.uid() = id);

-- User kann eigenen Eintrag updaten
CREATE POLICY "Users can update own profile"
  ON users FOR UPDATE
  USING (auth.uid() = id);

-- Alle können Usernames lesen (für Foto-Anzeige)
CREATE POLICY "Anyone can read usernames"
  ON users FOR SELECT
  USING (true);

-- ============================================
-- QUEUE
-- ============================================
-- User kann sich selbst einreihen
CREATE POLICY "Users can join queue"
  ON queue FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Alle können Queue lesen (Position sehen)
CREATE POLICY "Anyone can read queue"
  ON queue FOR SELECT
  USING (true);

-- User kann eigenen Queue-Eintrag updaten (verlassen)
CREATE POLICY "Users can update own queue entry"
  ON queue FOR UPDATE
  USING (auth.uid() = user_id);

-- User kann eigenen Queue-Eintrag löschen
CREATE POLICY "Users can delete own queue entry"
  ON queue FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================
-- SLOTS
-- ============================================
-- User kann eigenen Slot erstellen
CREATE POLICY "Users can create own slot"
  ON slots FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Alle können Slots lesen (wer ist gerade dran)
CREATE POLICY "Anyone can read slots"
  ON slots FOR SELECT
  USING (true);

-- User kann eigenen Slot updaten (abschliessen)
CREATE POLICY "Users can update own slot"
  ON slots FOR UPDATE
  USING (auth.uid() = user_id);

-- ============================================
-- PHOTOS
-- ============================================
-- User kann eigene Fotos hochladen
CREATE POLICY "Users can insert own photos"
  ON photos FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Alle können Fotos sehen
CREATE POLICY "Anyone can read photos"
  ON photos FOR SELECT
  USING (true);
