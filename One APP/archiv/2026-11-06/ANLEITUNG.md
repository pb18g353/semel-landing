# ONE App – Schritt-für-Schritt Entwicklungsanleitung

> **Ziel:** Eine mobile App (iOS + Android) bei der immer nur 1 User gleichzeitig
> ein Foto machen kann. Queue, Push-Notifications, Monetarisierung.
>
> **Stack:** Expo · Supabase · Firebase FCM · RevenueCat · PostHog

---

## Wichtiger Hinweis zum aktuellen One-Shot-Stand

- **Aktiver Stand 21.10.2026:** Der One-Shot-Client startet fuer Gaeste und nicht berechtigte Konten mit Gallery und Top 100; Profil/Registrierung bleiben erreichbar. Erst nach serverseitiger Berechtigung erscheinen Live, Mein Shot und Market. Private Nutzer registrieren sich mit E-Mail/Passwort und bestaetigen ihre Nummer einmalig per SMS am selben Konto; danach melden sie sich mit E-Mail/Passwort an. Freigegebene Firmen verwenden E-Mail/Passwort ohne private SMS-Bestaetigung. Es gibt im neuen Client keinen SMS-Login und keine neuen Phone-only-Konten.
- Die alte Preview-APK vom 20.10. nutzt noch SMS-Login; der neue Android-Preview-Kandidat vom 21.10. enthaelt E-Mail-Login und oeffentliche Gast-Tabs, ist aber noch nicht auf Geraeten abgenommen. Lokal: 105 App-Tests, 13 DB-Vertraege, TypeScript und Web-Export gruen. Beide spaeteren Beta-/Auth-Migrationen sind im Dev-Projekt ausgerollt, die Beta-pgTAP-Suite bestand 24 Assertions mit Rollback. Der allgemeine Cloud-Test blockiert am vorhandenen Queue-/Foto-Bestand; keine Daten deswegen loeschen. Fuer die zehn kontrollierten Dev-Beta-Konten bleibt E-Mail-Auto-Confirm an: Konten in Supabase Auth anlegen und E-Mail-/Passwort-Login auf Geraeten abnehmen; E-Mail-Link-Bestaetigung vor dem oeffentlichen Launch getrennt testen. Kein Beta-Zeitfenster offen und kein Echtgeld. Anleitung: `BETA-APK.md`; Testumgebung: `CLOUD-TESTS.md`.
- Weiterhin gilt: Vorwarnung fuer den naechsten Wartenden, automatische Uebergabe bei Ende des Vorgaengers und eigene 60 Sekunden fuer Aufnahme/Upload. Kein Fuenf-Minuten-Annahmefenster; bei leerer Queue startet der Shot direkt beim Beitritt (sofern das Launch- oder Beta-Gate offen ist).
- **Historische Abschnitte unterhalb dieses Hinweises** dokumentieren den frueheren regionalen Sponsor-Prototyp und fruehere App-Staende. Fuer die aktuelle ONE SHOT App gelten `FORTSCHRITT.md`, `TODO.md` und `BETA-APK.md`.
- Die extern erreichbare Webversion liegt unter [one-shot-worldwide.expo.app](https://one-shot-worldwide.expo.app). Neu bauen und auf diese Production-Domain veroeffentlichen: im Ordner `one-app` den Befehl `npm run web:deploy` ausfuehren. Der erzeugte Ordner `dist-web/` wird nicht versioniert.
- Die verbindlichen Regeln fuer den Positionshandel (Stand 14.09.2026) stehen in `POSITIONSHANDEL.md`.
- Der aktuelle Projektstatus inkl. Branch-/PR-Kontext und Teststand steht in `FORTSCHRITT.md`.

---

## Übersicht der Phasen

| Phase | Inhalt | Dauer (ca.) |
|-------|--------|-------------|
| 1 | Computer vorbereiten | 1–2 Stunden |
| 2 | Expo Projekt erstellen | 30 Min |
| 3 | Supabase einrichten | 1–2 Stunden |
| 4 | App Grundstruktur bauen | 1 Woche |
| 5 | Queue & Push Logic | 1–2 Wochen |
| 6 | Kamera & Foto-Upload | 3–5 Tage |
| 7 | Monetarisierung (RevenueCat) | 3–5 Tage |
| 8 | App Store einreichen | 1 Woche |

---

## Phase 1 – Computer vorbereiten

### 1.1 Node.js installieren
1. Gehe zu https://nodejs.org
2. Lade **"LTS"** Version herunter (z.B. 20.x)
3. Installiere es (einfach Weiter klicken)
4. Prüfe die Installation: Öffne Terminal / PowerShell und tippe:
   ```
   node --version
   ```
   Es sollte `v20.x.x` erscheinen.

### 1.2 Git installieren
1. Gehe zu https://git-scm.com/downloads
2. Lade für Windows herunter und installiere
3. Prüfe: `git --version`

### 1.3 VS Code (hast du bereits)
Installiere diese Extensions in VS Code:
- **ES7+ React/Redux/React-Native snippets**
- **Prettier - Code formatter**
- **GitLens**

### 1.4 Expo Go App (zum Testen)
- iPhone: App Store → "Expo Go" herunterladen
- Android: Play Store → "Expo Go" herunterladen

So kannst du die App direkt auf deinem Handy testen ohne sie im App Store einzureichen.

---

## Phase 2 – Expo Projekt erstellen

### 2.1 Expo CLI installieren
Öffne Terminal in VS Code und führe aus:
```bash
npm install -g expo-cli
npx create-expo-app@latest
```

### 2.2 Projekt erstellen
```bash
# Navigiere zu deinem Projektordner
cd "C:\Users\DEINNAME\Projects"   # oder wo du willst

# Projekt erstellen
npx create-expo-app one-app --template blank-typescript

# In den Ordner wechseln
cd one-app

# App starten
npx expo start
```

Ein QR-Code erscheint. Scanne diesen mit deinem Handy (Expo Go App).
Du siehst jetzt "Hello World" auf deinem Handy.

### 2.3 Wichtige Abhängigkeiten installieren
```bash
# Navigation (für die 3 Tabs)
npx expo install @react-navigation/native @react-navigation/bottom-tabs
npx expo install react-native-screens react-native-safe-area-context

# Kamera
npx expo install expo-camera

# Bilder
npx expo install expo-image-picker expo-image-manipulator

# Supabase
npm install @supabase/supabase-js
npx expo install expo-secure-store

# Push Notifications
npx expo install expo-notifications expo-device

# Standort (nur Stadt, kein GPS)
npx expo install expo-location

# AsyncStorage
npx expo install @react-native-async-storage/async-storage
```

### 2.4 Ordnerstruktur anlegen
Dein Projekt sollte so aussehen:
```
one-app/
  src/
    screens/
      CurrentScreen.tsx      ← Tab 1: Aktuelles Foto
      DatabaseScreen.tsx     ← Tab 2: Alle Fotos
      MapScreen.tsx          ← Tab 3: Karte
      CameraScreen.tsx       ← Kamera-Ansicht (wenn dran)
      WaitingScreen.tsx      ← Warteschlange-Ansicht
    components/
      PhotoCard.tsx
      QueueStatus.tsx
      Timer.tsx
    lib/
      supabase.ts            ← Supabase Client
      notifications.ts       ← Push Logic
      queue.ts               ← Queue Helpers
    types/
      index.ts               ← TypeScript Typen
  App.tsx
  app.json
```

Erstelle die Ordner:
```bash
mkdir src src/screens src/components src/lib src/types
```

---

## Phase 3 – Supabase einrichten

### 3.1 Account erstellen
1. Gehe zu https://supabase.com
2. Klicke **"Start your project"**
3. Registriere dich mit GitHub oder Email
4. Klicke **"New Project"**

### 3.2 Projekt konfigurieren
- **Name:** one-app
- **Database Password:** Starkes Passwort, sofort irgendwo speichern!
- **Region:** `eu-central-1 (Frankfurt)` ← wichtig für DSGVO
- Klicke **"Create new project"** (dauert ~2 Minuten)

### 3.3 Datenbank-Schema einspielen
1. Im Supabase Dashboard: Links auf **"SQL Editor"** klicken
2. Klicke **"New query"**
3. Kopiere das folgende SQL und füge es ein:

```sql
-- ============================================
-- ONE App – Datenbank Schema
-- ============================================

-- Nutzer-Tabelle
CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username      text UNIQUE NOT NULL,
  device_token  text,
  active_from   time NOT NULL DEFAULT '08:00:00',
  active_until  time NOT NULL DEFAULT '22:00:00',
  timezone      text NOT NULL DEFAULT 'Europe/Zurich',
  created_at    timestamptz DEFAULT now()
);

-- Warteschlange
CREATE TABLE queue (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid REFERENCES users(id) ON DELETE CASCADE,
  position      integer NOT NULL,
  status        text NOT NULL DEFAULT 'waiting'
                CHECK (status IN ('waiting', 'notified', 'active', 'expired', 'completed')),
  notified_at   timestamptz,
  expires_at    timestamptz,
  created_at    timestamptz DEFAULT now()
);

-- Verhindert 2 aktive User gleichzeitig (kritische Sicherheitsregel)
CREATE UNIQUE INDEX one_active_slot
  ON queue (status)
  WHERE status = 'active';

-- Aktive Sessions
CREATE TABLE slots (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid REFERENCES users(id) ON DELETE CASCADE,
  queue_id      uuid REFERENCES queue(id),
  status        text NOT NULL DEFAULT 'active'
                CHECK (status IN ('active', 'completed', 'expired')),
  started_at    timestamptz DEFAULT now(),
  ended_at      timestamptz,
  extended_secs integer DEFAULT 0,
  timer_secs    integer DEFAULT 30
);

-- Fotos
CREATE TABLE photos (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_id       uuid REFERENCES slots(id),
  user_id       uuid REFERENCES users(id),
  storage_url   text NOT NULL,
  city          text,
  country       text,
  view_count    integer DEFAULT 0,
  sponsored     boolean DEFAULT false,
  taken_at      timestamptz DEFAULT now()
);

-- Käufe / Monetarisierung
CREATE TABLE purchases (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid REFERENCES users(id),
  type          text NOT NULL CHECK (type IN ('skip_one', 'skip_top', 'extend')),
  amount_chf    decimal(6,2) NOT NULL,
  revenuecat_id text,
  created_at    timestamptz DEFAULT now()
);

-- Sponsored Slots
CREATE TABLE sponsored_slots (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_name     text NOT NULL,
  challenge_text text NOT NULL,
  photo_id       uuid REFERENCES photos(id),
  booked_at      timestamptz DEFAULT now(),
  price_chf      decimal(8,2) NOT NULL
);

-- Realtime aktivieren
ALTER PUBLICATION supabase_realtime ADD TABLE photos;
ALTER PUBLICATION supabase_realtime ADD TABLE queue;
ALTER PUBLICATION supabase_realtime ADD TABLE slots;

-- Storage Bucket für Fotos erstellen
INSERT INTO storage.buckets (id, name, public)
VALUES ('photos', 'photos', true);

-- Jeder darf Fotos sehen
CREATE POLICY "Fotos sind öffentlich"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'photos');

-- Nur eingeloggte User dürfen Fotos uploaden
CREATE POLICY "Authentifizierte User können Fotos hochladen"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'photos' AND auth.role() = 'authenticated');
```

4. Klicke **"Run"** (grüner Button)
5. Du siehst "Success" – die Tabellen sind erstellt.

### 3.4 API Keys speichern
1. Im Supabase Dashboard: Links auf das Zahnrad-Icon → **"API"**
2. Kopiere:
   - **Project URL** (sieht aus wie `https://xyz.supabase.co`)
   - **anon public** Key

3. Erstelle in deinem Projekt eine Datei `.env`:
```
EXPO_PUBLIC_SUPABASE_URL=https://DEINE-URL.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=DEIN-ANON-KEY
```

> ⚠️ **Wichtig:** Füge `.env` zur `.gitignore` hinzu! Die Keys dürfen nicht auf GitHub.

Optional kann die native Android-Karte mit folgender Variable aktiviert werden:

```text
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=DEIN_GOOGLE_MAPS_ANDROID_KEY
```

Der Key muss in Google Cloud auf **Maps SDK for Android**, das Android-Paket
`com.enaff.oneapp` und den SHA-1-Fingerprint des EAS-Keystores beschraenkt werden.
Google Maps erfordert ein mit dem Projekt `one-app-8234e` verknuepftes Rechnungskonto.
Ohne Variable zeigt die App weiterhin die Standortliste als Fallback.

### 3.5 Supabase Client einrichten
Erstelle `src/lib/supabase.ts`:
```typescript
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

// Sicherer Token-Speicher für mobile
const ExpoSecureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
```

---

## Phase 4 – App Grundstruktur

### 4.1 Navigation (3 Tabs)
Ersetze den Inhalt von `App.tsx`:
```typescript
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import CurrentScreen from './src/screens/CurrentScreen';
import DatabaseScreen from './src/screens/DatabaseScreen';
import MapScreen from './src/screens/MapScreen';

const Tab = createBottomTabNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          tabBarActiveTintColor: '#FF3B30',
          tabBarStyle: { backgroundColor: '#000' },
          headerStyle: { backgroundColor: '#000' },
          headerTintColor: '#fff',
        }}
      >
        <Tab.Screen name="Aktuell" component={CurrentScreen} />
        <Tab.Screen name="Datenbank" component={DatabaseScreen} />
        <Tab.Screen name="Karte" component={MapScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
```

### 4.2 Haupt-Screen (aktuelles Foto)
Erstelle `src/screens/CurrentScreen.tsx`:
```typescript
import React, { useEffect, useState } from 'react';
import { View, Text, Image, StyleSheet, ActivityIndicator } from 'react-native';
import { supabase } from '../lib/supabase';

export default function CurrentScreen() {
  const [currentPhoto, setCurrentPhoto] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Neuestes Foto laden
    loadCurrentPhoto();

    // Realtime: Wenn neues Foto hochgeladen wird → automatisch aktualisieren
    const subscription = supabase
      .channel('photos')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'photos' }, 
        () => loadCurrentPhoto()
      )
      .subscribe();

    return () => { subscription.unsubscribe(); };
  }, []);

  async function loadCurrentPhoto() {
    const { data } = await supabase
      .from('photos')
      .select('*, users(username)')
      .order('taken_at', { ascending: false })
      .limit(1)
      .single();

    setCurrentPhoto(data);
    setLoading(false);
  }

  if (loading) return <ActivityIndicator style={{ flex: 1 }} color="#FF3B30" />;

  return (
    <View style={styles.container}>
      {currentPhoto ? (
        <>
          <Image source={{ uri: currentPhoto.storage_url }} style={styles.photo} />
          <Text style={styles.username}>@{currentPhoto.users?.username}</Text>
          <Text style={styles.location}>{currentPhoto.city}, {currentPhoto.country}</Text>
        </>
      ) : (
        <Text style={styles.empty}>Noch kein Foto – sei der Erste!</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: '80%', resizeMode: 'cover' },
  username: { color: '#fff', fontSize: 18, marginTop: 10, fontWeight: 'bold' },
  location: { color: '#888', fontSize: 14 },
  empty: { color: '#fff', fontSize: 16 },
});
```

---

## Phase 5 – Queue & Push Logic

### 5.1 Firebase Projekt erstellen (für Push)
1. Gehe zu https://console.firebase.google.com
2. Klicke **"Projekt hinzufügen"**
3. Name: `one-app`
4. Google Analytics: kann deaktiviert werden
5. Klicke dich durch bis das Projekt erstellt ist

**Für Android:**
- Klicke auf Android-Icon
- Package Name: `com.deinname.oneapp`
- `google-services.json` herunterladen → in Projektordner ablegen

**Für iOS:**
- Klicke auf iOS-Icon
- Bundle ID: `com.deinname.oneapp`
- `GoogleService-Info.plist` herunterladen → in Projektordner ablegen

### 5.2 Push Notifications einrichten
Erstelle `src/lib/notifications.ts`:
```typescript
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { supabase } from './supabase';

// Wie Notifications angezeigt werden
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function registerForPushNotifications(userId: string) {
  if (!Device.isDevice) {
    console.log('Push nur auf echten Geräten verfügbar');
    return;
  }

  // Berechtigung anfragen
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    alert('Push-Benachrichtigungen wurden nicht erlaubt!');
    return;
  }

  // Expo Push Token holen
  const token = (await Notifications.getExpoPushTokenAsync()).data;

  // Token in Datenbank speichern
  await supabase
    .from('users')
    .update({ device_token: token })
    .eq('id', userId);

  return token;
}
```

### 5.3 Queue Logic und Push-Versand

Die Warteschlange wird transaktional durch die RPCs in `supabase/migrations` gesteuert. Push-Nachrichten werden dabei in `push_outbox` vorgemerkt und von der Edge Function `push-outbox-dispatch` versendet. Push-Tokens sind nur in der RLS-geschuetzten Tabelle `push_tokens` gespeichert und koennen vom Client ausschliesslich ueber `register_push_token` aktualisiert werden.

Deployment aus dem Ordner `one-app`:

```powershell
npx supabase login
npx supabase link --project-ref evtqswcjkpleoianiztd
npx supabase db push
npx supabase functions deploy push-outbox-dispatch
```

`SUPABASE_URL` und `SUPABASE_SERVICE_ROLE_KEY` stehen der deployten Function automatisch zur Verfuegung. Falls Expo Push Security aktiviert ist, muss zusaetzlich `EXPO_ACCESS_TOKEN` als Function-Secret gesetzt werden.

Der Client stoesst den Dispatcher nach jedem Queue-RPC an. Der naechste Queue-Refresh holt offene Nachrichten nach, falls ein Aufruf wegen eines Netzfehlers ausfaellt. Der Dispatcher claimt maximal 25 Nachrichten pro Lauf, verwirft nach 30 Sekunden abgelaufene Queue-Benachrichtigungen, entsperrt haengende Claims nach fuenf Minuten und versucht temporaere Fehler mit exponentiellem Backoff bis zu sechs Mal erneut. Expo-Tokens mit `DeviceNotRegistered` werden automatisch entfernt.

Der Datenbankjob `one-app-process-queue-timeouts` laeuft alle 10 Sekunden. Er setzt abgelaufene Benachrichtigungen und aktive Slots serverseitig auf `expired` und aktiviert danach atomar den naechsten wartenden Benutzer. Die Verarbeitung funktioniert damit auch dann, wenn keine App geoeffnet ist. Der taegliche Job `one-app-clean-cron-history` begrenzt die Laufhistorie auf 24 Stunden.

Foto-Uploads verwenden den deterministischen Objektpfad `userId/slotId.jpg` und koennen bei einem Netzwerkfehler sicher wiederholt werden. Vor dem Foto-Commit prueft die Datenbank, dass das Storage-Objekt existiert und zum Benutzer sowie Slot gehoert. Pro Slot ist hoechstens ein Foto erlaubt. Bei einer verlorenen Serverantwort loescht der Client das Objekt nur, wenn kein Foto-Commit gefunden wird.

Realtime-Abonnements bestehen nur fuer den gerade sichtbaren Tab. Beim Tabwechsel entfernt der Client den jeweiligen Supabase-Channel vollstaendig. Dadurch entstehen keine mehrfachen Queue-Refreshes oder dauerhaft wachsenden Channel-Listen.

Automatisierte Client-Tests laufen im Ordner `one-app` mit `npm test`. Die read-only Datenbank-Vertragstests fuer Queue, RLS, Cron und Upload-Integritaet laufen mit `npm run test:db` gegen die JWT-geschuetzte Function `database-contracts`. `npm run test:all` fuehrt beide Suiten nacheinander aus. Mit Docker kann dieselbe Schemaabsicherung zusaetzlich als pgTAP-Suite ueber `npm run test:db:local` ausgefuehrt werden.

Im Konto-Tab kann ein Gast seine bestehende Benutzer-ID mit E-Mail und Passwort sichern. Dadurch bleiben Fotos und Queue-Historie am selben Konto. Die Anmeldung mit einem bestehenden Konto wechselt bewusst zu dessen Benutzer-ID. Nach dem Abmelden erstellt die App automatisch ein neues Gastkonto. Jeder Auth-Wechsel baut die Tabs neu auf, damit kein Screen mit einer veralteten Benutzer-ID weiterarbeitet.

Der folgende Abschnitt dokumentiert nur noch den urspruenglichen Prototyp und darf nicht produktiv eingesetzt werden.

<details>
<summary>Veralteter process-queue-Prototyp</summary>

Diese Funktion lief auf dem Server und steuerte die Warteschlange.

1. Im Supabase Dashboard: Links auf **"Edge Functions"**
2. Klicke **"New Function"**
3. Name: `process-queue`
4. Füge diesen Code ein:

```typescript
// Supabase Edge Function: process-queue
// Wird aufgerufen wenn ein Slot beendet wird

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req) => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  // Aktiven Slot als completed markieren
  const { slotId } = await req.json();
  
  await supabase
    .from('slots')
    .update({ status: 'completed', ended_at: new Date().toISOString() })
    .eq('id', slotId);

  await supabase
    .from('queue')
    .update({ status: 'completed' })
    .eq('status', 'active');

  // Nächsten User in Queue finden
  const now = new Date();
  const currentHour = now.getUTCHours();

  const { data: nextUser } = await supabase
    .from('queue')
    .select('*, users(device_token, active_from, active_until, timezone)')
    .eq('status', 'waiting')
    .order('position', { ascending: true })
    .limit(1)
    .single();

  if (!nextUser) {
    return new Response(JSON.stringify({ message: 'Queue leer' }), { status: 200 });
  }

  // Expired time setzen (60 Sekunden zum Öffnen)
  const expiresAt = new Date(Date.now() + 60 * 1000);
  
  await supabase
    .from('queue')
    .update({
      status: 'notified',
      notified_at: new Date().toISOString(),
      expires_at: expiresAt.toISOString(),
    })
    .eq('id', nextUser.id);

  // Push Notification senden (via Expo Push API)
  if (nextUser.users?.device_token) {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: nextUser.users.device_token,
        title: '📸 Du bist dran!',
        body: 'Du hast 60 Sekunden um die App zu öffnen.',
        data: { type: 'YOUR_TURN', queueId: nextUser.id },
        sound: 'default',
        badge: 1,
      }),
    });
  }

  return new Response(JSON.stringify({ success: true }), { status: 200 });
});
```

</details>

5. Klicke **"Deploy"**

---

## Phase 6 – Kamera & Foto-Upload

### 6.1 Kamera Screen
Erstelle `src/screens/CameraScreen.tsx`:
```typescript
import React, { useState, useRef, useEffect } from 'react';
import { View, TouchableOpacity, Text, StyleSheet, Alert } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { supabase } from '../lib/supabase';

export default function CameraScreen({ route, navigation }: any) {
  const { slotId, userId } = route.params;
  const [permission, requestPermission] = useCameraPermissions();
  const [timeLeft, setTimeLeft] = useState(30);
  const cameraRef = useRef<CameraView>(null);

  // Countdown
  useEffect(() => {
    if (timeLeft <= 0) {
      Alert.alert('Zeit abgelaufen!', 'Dein Slot ist abgelaufen.');
      navigation.goBack();
      return;
    }
    const timer = setTimeout(() => setTimeLeft(t => t - 1), 1000);
    return () => clearTimeout(timer);
  }, [timeLeft]);

  async function takePicture() {
    if (!cameraRef.current) return;

    const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 });
    
    // Stadt holen (kein GPS, nur Stadtname)
    let city = 'Unbekannt';
    let country = '';
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({});
        const [address] = await Location.reverseGeocodeAsync(loc.coords);
        city = address.city || address.subregion || 'Unbekannt';
        country = address.isoCountryCode || '';
      }
    } catch {}

    // Foto zu Supabase hochladen
    const fileName = `${userId}/${Date.now()}.jpg`;
    const response = await fetch(photo.uri);
    const blob = await response.blob();

    const { error: uploadError } = await supabase.storage
      .from('photos')
      .upload(fileName, blob, { contentType: 'image/jpeg' });

    if (uploadError) {
      Alert.alert('Fehler', 'Foto konnte nicht hochgeladen werden.');
      return;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('photos')
      .getPublicUrl(fileName);

    // Foto in Datenbank speichern
    await supabase.from('photos').insert({
      slot_id: slotId,
      user_id: userId,
      storage_url: publicUrl,
      city,
      country,
    });

    // Slot abschliessen (Edge Function triggern)
    await supabase.functions.invoke('process-queue', {
      body: { slotId },
    });

    navigation.navigate('Aktuell');
  }

  if (!permission?.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>Kamera-Zugriff benötigt</Text>
        <TouchableOpacity onPress={requestPermission} style={styles.button}>
          <Text style={styles.buttonText}>Zugriff erlauben</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView ref={cameraRef} style={styles.camera}>
        {/* Timer oben */}
        <View style={styles.timerContainer}>
          <Text style={[styles.timer, timeLeft <= 10 && styles.timerRed]}>
            {timeLeft}s
          </Text>
        </View>

        {/* Auslöser unten */}
        <View style={styles.controls}>
          <TouchableOpacity onPress={takePicture} style={styles.captureButton} />
        </View>
      </CameraView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  camera: { flex: 1 },
  timerContainer: { alignItems: 'center', marginTop: 50 },
  timer: { fontSize: 48, fontWeight: 'bold', color: '#fff' },
  timerRed: { color: '#FF3B30' },
  controls: { position: 'absolute', bottom: 50, width: '100%', alignItems: 'center' },
  captureButton: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: '#fff', borderWidth: 4, borderColor: '#888',
  },
  text: { color: '#fff', fontSize: 18, textAlign: 'center', marginBottom: 20 },
  button: { backgroundColor: '#FF3B30', padding: 15, borderRadius: 10 },
  buttonText: { color: '#fff', fontSize: 16 },
});
```

---

## Phase 7 – Monetarisierung (RevenueCat + IAP)

**Implementierter Sicherheitsaufbau:** Der Client zeigt ausschliesslich die von RevenueCat gelieferten Produkte und Preise an. Ein erfolgreicher Store-Kauf veraendert die Queue nicht direkt. Die JWT-freie Edge Function `revenuecat-webhook` akzeptiert nur Requests mit dem separaten `REVENUECAT_WEBHOOK_SECRET` und schreibt pro RevenueCat-Event hoechstens eine Kaufgutschrift. Der authentifizierte Client kann nur eigene Gutschriften lesen und ueber `redeem_purchase` einloesen. Queueverschiebungen und Zeitverlaengerungen laufen dabei unter demselben Advisory Lock wie die restliche Queue.

Kaeufe sind nur fuer ein mit E-Mail und Passwort gesichertes Konto freigeschaltet. RevenueCat verwendet exakt die Supabase-User-ID als App User ID. Dadurch bleiben Gastdaten beim UID-erhaltenden Account-Upgrade bestehen und Store-Kaeufe dauerhaft demselben Konto zugeordnet.

### 7.1 RevenueCat einrichten
1. Gehe zu https://www.revenuecat.com
2. Konto erstellen (kostenlos)
3. Projekt `ONE-APP` anlegen
4. Android-App mit Paket-ID `com.enaff.oneapp` verbinden
5. App Store Connect und Google Play Console fuer Live-Kaeufe verbinden

### 7.2 Produkte anlegen

**In App Store Connect** (https://appstoreconnect.apple.com):
- Neues In-App-Kauf: `skip_one` → CHF 0.99
- Neues In-App-Kauf: `skip_top` → CHF 4.99
- Neues In-App-Kauf: `extend_30s` → CHF 0.99

**In RevenueCat:**
- Alle drei Produkte als Consumables anlegen; keine Entitlements zuordnen
- Im aktiven `default`-Offering die Custom-Packages `skip_one`, `skip_top` und `extend_30s` mit den gleichnamigen Produkten verknuepfen
- Den oeffentlichen Plattform-SDK-Key in der jeweiligen EAS-Build-Umgebung hinterlegen

Der RevenueCat Test Store, das aktive Offering und die Android-App sind eingerichtet. Fuer Live-Kaeufe muessen die drei Produkte noch in Google Play Console und App Store Connect erstellt und mit den bestehenden RevenueCat-Packages verknuepft werden.

### 7.3 RevenueCat installieren
```bash
npx expo install react-native-purchases
```

Die App erwartet folgende oeffentliche Build-Variablen:

```text
EXPO_PUBLIC_REVENUECAT_IOS_API_KEY=appl_...
EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY=goog_...
```

Der Webhook zeigt auf `https://evtqswcjkpleoianiztd.supabase.co/functions/v1/revenuecat-webhook`. In RevenueCat muss der Authorization-Header `Bearer <REVENUECAT_WEBHOOK_SECRET>` gesetzt werden. Derselbe zufaellige Secret-Wert wird einmalig mit `supabase secrets set REVENUECAT_WEBHOOK_SECRET=...` in Supabase hinterlegt. Echte Kauefe benoetigen einen Expo Development Build; Expo Go verwendet nur RevenueCats Preview API Mode.

### 7.4 Veralteter Prototyp (nicht verwenden)

Der folgende fruehe Entwurf manipuliert Queuepositionen direkt im Client und ist nur als historische Projektnotiz erhalten. Produktiv gelten ausschliesslich `src/lib/purchases.ts`, `revenuecat-webhook` und `redeem_purchase`.
```typescript
// In src/lib/purchases.ts
import Purchases from 'react-native-purchases';
import { supabase } from './supabase';

export async function initRevenueCat(userId: string) {
  Purchases.configure({ apiKey: 'DEIN_REVENUECAT_API_KEY' });
  await Purchases.logIn(userId);
}

export async function skipOnePosition(userId: string, currentPosition: number) {
  try {
    // Kauf auslösen
    const offerings = await Purchases.getOfferings();
    const pkg = offerings.current?.availablePackages.find(p => p.identifier === 'skip_one');
    
    if (!pkg) throw new Error('Produkt nicht gefunden');
    
    const { customerInfo } = await Purchases.purchasePackage(pkg);

    if (customerInfo.entitlements.active['skip_one']) {
      // Position in Datenbank aktualisieren
      await supabase
        .from('queue')
        .update({ position: currentPosition - 1 })
        .eq('user_id', userId);

      // Alle anderen nach hinten schieben
      await supabase.rpc('shift_queue_positions', {
        p_user_id: userId,
        p_new_position: currentPosition - 1,
      });

      // Kauf loggen
      await supabase.from('purchases').insert({
        user_id: userId,
        type: 'skip_one',
        amount_chf: 0.99,
      });
    }
  } catch (error: any) {
    if (!error.userCancelled) {
      throw error;
    }
  }
}
```

---

## Phase 8 – App Store einreichen

### 8.1 Expo Build Service (EAS)
```bash
# EAS CLI installieren
npm install -g eas-cli

# Einloggen
eas login

# Build konfigurieren
eas build:configure
```

### 8.2 app.json konfigurieren
```json
{
  "expo": {
    "name": "ONE",
    "slug": "one-app",
    "version": "1.0.0",
    "ios": {
      "bundleIdentifier": "com.deinname.oneapp",
      "buildNumber": "1"
    },
    "android": {
      "package": "com.deinname.oneapp",
      "versionCode": 1
    },
    "plugins": [
      ["expo-camera", { "cameraPermission": "ONE benötigt Kamerazugriff zum Fotografieren." }],
      ["expo-location", { "locationWhenInUsePermission": "ONE bestimmt nur deine Stadt, nicht deinen genauen Standort." }],
      ["expo-notifications", { "sounds": ["./assets/notification.wav"] }]
    ]
  }
}
```

### 8.3 Build erstellen
```bash
# iOS Build (benötigt Apple Developer Account: CHF 99/Jahr)
eas build --platform ios

# Android Build
eas build --platform android
```

### 8.4 Einreichen
```bash
# iOS → App Store Connect
eas submit --platform ios

# Android → Google Play
eas submit --platform android
```

---

## Kosten-Zusammenfassung

| Was | Anbieter | Kosten |
|-----|----------|--------|
| Backend & Datenbank | Supabase (Frankfurt) | CHF 0–25/Monat |
| Push Notifications | Firebase | Gratis |
| In-App Purchases | RevenueCat | Gratis bis CHF 2'500/Monat |
| Analytics | PostHog EU | Gratis |
| Domain | Infomaniak | ~CHF 2/Monat |
| Apple Developer | Apple | CHF 99/Jahr |
| Google Play | Google | CHF 25 einmalig |
| **Total Start** | | **~CHF 130 erstes Jahr** |

---

## Nächste Schritte (Kurzversion)

1. [ ] Node.js installieren
2. [ ] Expo Projekt erstellen (`npx create-expo-app one-app`)
3. [ ] Supabase Projekt in Frankfurt erstellen
4. [ ] SQL Schema einspielen (siehe Phase 3.3)
5. [ ] App auf Handy testen via Expo Go
6. [ ] Kamera-Screen bauen
7. [ ] Queue Logic als Edge Function deployen
8. [ ] Push Notifications testen
9. [ ] RevenueCat einrichten
10. [ ] App Store einreichen

---

*Erstellt: April 2026 | Stack: Expo · Supabase · Firebase · RevenueCat*
