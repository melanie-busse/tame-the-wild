# Phase 4 — Erfassung & Upload: Design Spec

**Datum:** 2026-11-24
**App:** TameTheWild Mobile (Expo SDK 58, React Native 0.88, TypeScript strict)
**Ziel:** Dokumentenscanner + Multi-Page-Scan + PDF-Export + Upload-Progress + Share Intent

---

## 1. Überblick & Scope

Phase 4 ergänzt die bestehende App um vier zusammenhängende Subsysteme:

| Subsystem | Kernfunktion |
|---|---|
| **Scanner-Flow** | Kamera-Capture via `react-native-document-scanner-plugin` (native edge detection, Perspektivkorrektur, native Filter) |
| **Scan-Review** | Mehrere Seiten verwalten, Einzelseiten bearbeiten (Crop/Rotate via `expo-image-manipulator`, Filter via native Scanner-Modi oder `react-native-color-matrix-image-filters`) |
| **PDF-Export & Upload** | Seiten per `expo-print`'s `printToFileAsync` zu einem PDF zusammenführen; Upload gegen `POST /api/documents/post_document/` mit XHR-Fortschrittsanzeige und Retry |
| **Share Intent** | App erscheint im systemweiten Teilen-Menü (iOS Share Sheet, Android Intent Filter) via `expo-share-intent`; Cold-Start-safe mit Auth-Gate |

**Nicht in Scope:**
- Offline-Queue / Background-Sync
- OCR-Trigger nach Upload
- Barcode-Erkennung

---

## 2. Neue Abhängigkeiten

```jsonc
// Zu installieren:
"react-native-document-scanner-plugin": "^1.x",
"expo-image-picker": "~16.x",       // SDK 58 kompatibel
"expo-image-manipulator": "~13.x",  // nur Crop/Rotate
"expo-share-intent": "^3.x",
"react-native-color-matrix-image-filters": "^4.x"  // Grayscale/B&W in ImageEditor

// Bereits installiert (kein Änderungsbedarf):
"expo-print",         // printToFileAsync → PDF
"expo-document-picker",
"expo-file-system"
```

> **Native Build erforderlich:** `npx expo prebuild` einmalig ausführen, danach `expo run:android` / `expo run:ios`. Expo Go wird für Phase 4 nicht unterstützt.

---

## 3. `app.json` Erweiterungen

```jsonc
{
  "expo": {
    "plugins": [
      "expo-router",
      "expo-status-bar",
      "expo-image",
      "expo-secure-store",
      // NEU:
      ["react-native-document-scanner-plugin", {}],
      ["expo-image-picker", {
        "photosPermission": "TameTheWild benötigt Zugriff auf deine Fotos, um Dokumente zu importieren.",
        "cameraPermission": "TameTheWild benötigt Kamerazugriff zum Scannen von Dokumenten."
      }],
      ["expo-share-intent", {
        "iosActivationRules": {
          "NSExtensionActivationSupportsWebURLWithMaxCount": 0,
          "NSExtensionActivationSupportsImageWithMaxCount": 10,
          "NSExtensionActivationSupportsMovieWithMaxCount": 0,
          "NSExtensionActivationSupportsFileWithMaxCount": 10
        },
        "androidIntentFilters": ["image/*", "application/pdf"]
      }]
    ],
    "ios": {
      "supportsTablet": true,
      "infoPlist": {
        "NSCameraUsageDescription": "TameTheWild benötigt Kamerazugriff zum Scannen von Dokumenten.",
        "NSPhotoLibraryUsageDescription": "TameTheWild benötigt Zugriff auf deine Fotos, um Dokumente zu importieren."
      }
    },
    "android": {
      // bestehende android-Konfiguration bleibt unverändert
    }
  }
}
```

---

## 4. Dateistruktur

```
app/
  scan.tsx                        # NEU: Scanner-Flow-Screen
  upload.tsx                      # ERWEITERT: Progress-Bar, Accept-Params

components/
  ScanPageList.tsx                # NEU: Seiten-Thumbnails, Reorder, Delete
  ImageEditor.tsx                 # NEU: Crop/Rotate + Filter für eine Seite

src/
  services/
    api.ts                        # ERWEITERT: uploadDocument mit onProgress-Callback
  hooks/
    useShareIntent.ts             # NEU: expo-share-intent Wrapper Hook

app/
  _layout.tsx                     # ERWEITERT: Share-Intent Cold-Start-Handling
```

---

## 5. Scanner-Flow (`app/scan.tsx`)

### 5.1 Zustand & Schritte

```
Step 1: CAPTURE  — DocumentScanner läuft, Nutzer scannt Seiten nacheinander
Step 2: REVIEW   — ScanPageList zeigt alle gescannten Seiten
(optional) Step 3: EDIT — ImageEditor für eine ausgewählte Seite
Step 4: Weiter   — navigiert zu /upload mit Seiten-URIs als Params
```

### 5.2 `DocumentScanner`-Integration

```typescript
import DocumentScanner from 'react-native-document-scanner-plugin';

// Scan einer einzelnen Seite
const { scannedImages } = await DocumentScanner.scanDocument({
  maxNumDocuments: 1,          // ein Aufruf = eine Seite
  croppedImageQuality: 85,     // 85% JPEG-Qualität: OCR-sicher, komprimiert
});
// scannedImages: string[]  — file:// URIs zu JPEG-Dateien im Cache-Dir
```

**Filtersteuerung:** Der native Scanner bietet je nach Plugin-Version eine `colorMode`-Option (Original, Grayscale, BlackAndWhite) direkt beim Scan. **Zu verifizieren während Implementierung:** Falls `react-native-document-scanner-plugin` v1.x `colorMode` nicht als JS-Option exponiert, wird die Filterauswahl ausschließlich über CSS-Filter im HTML-Template (Abschnitt 7.2 / 8) realisiert. Diese wird als auswählbarer Modus vor dem Scan-Start angeboten (sofern native API verfügbar).

### 5.3 TypeScript-Interfaces

```typescript
export interface ScanPage {
  id: string;        // uuid oder Date.now().toString()
  uri: string;       // file:// URI zum gescannten JPEG
  filter: ScanFilter;
}

export type ScanFilter = 'color' | 'grayscale' | 'blackAndWhite';
```

### 5.4 Fallback: Galerie-Import

Über einen "Aus Galerie" Button:
```typescript
import * as ImagePicker from 'expo-image-picker';
const result = await ImagePicker.launchImageLibraryAsync({
  mediaTypes: ImagePicker.MediaTypeOptions.Images,
  allowsMultipleSelection: true,
  quality: 0.85,
});
```
Ausgewählte Bilder werden als `ScanPage`-Objekte in die Review-Liste eingefügt.

---

## 6. Scan-Review (`components/ScanPageList.tsx`)

- Horizontale oder vertikale ScrollView mit Thumbnail-Karten (ca. 120×160 dp)
- Jede Karte hat: Thumbnail, Seitennummer, Löschen-Button (✕), Bearbeiten-Button (✎)
- "Seite hinzufügen"-Button ruft erneut `DocumentScanner.scanDocument` auf und appended die neue Seite
- Reihenfolge ändern: Up/Down-Pfeiltasten pro Seite (kein Drag & Drop — siehe Abschnitt 13)
- Mindestens eine Seite erforderlich, damit "Weiter" aktiv ist

---

## 7. Bildbearbeitung (`components/ImageEditor.tsx`)

### 7.1 Crop & Rotate

```typescript
import * as ImageManipulator from 'expo-image-manipulator';

const result = await ImageManipulator.manipulateAsync(
  uri,
  [{ rotate: 90 }],      // oder { crop: { ... } }
  { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG }
);
```

### 7.2 Filter (Grayscale / B&W)

Da `expo-image-manipulator` keine Farbfilter unterstützt, werden Filter auf zwei Wegen angeboten:

**Weg 1 (bevorzugt):** Beim Re-Scan einer Seite den nativen `colorMode`-Parameter des DocumentScanners setzen.

**Weg 2 (Post-Scan im ImageEditor):** `react-native-color-matrix-image-filters` für nicht-destruktives Rendering in der Vorschau; beim PDF-Export wird das gefilterte Bild via `ImageManipulator` als neue Datei gerendert, indem ein temporärer Off-Screen-Snapshot gemacht wird — oder alternativ wird die Filter-Information als CSS-Klasse im HTML-Template des `printToFileAsync`-Aufrufs gesetzt (`filter: grayscale(1)` / `filter: contrast(10) grayscale(1)`).

**Implementierungsempfehlung:** CSS-Filter im HTML-Template ist der robusteste Weg ohne zusätzliche Off-Screen-Render-Komplexität.

---

## 8. PDF-Generierung mit `expo-print`

```typescript
import * as Print from 'expo-print';

async function pagesToPdf(pages: ScanPage[]): Promise<string> {
  const imgTags = pages.map(page => {
    const filterCss = page.filter === 'grayscale'
      ? 'filter: grayscale(1);'
      : page.filter === 'blackAndWhite'
        ? 'filter: grayscale(1) contrast(10);'
        : '';
    return `
      <div class="page">
        <img src="${page.uri}" style="width:100%; height:100%; object-fit:contain; ${filterCss}"/>
      </div>`;
  }).join('\n');

  const html = `<!DOCTYPE html><html><head><style>
    body { margin: 0; padding: 0; }
    .page {
      width: 210mm; height: 297mm;
      display: flex; align-items: center; justify-content: center;
      page-break-after: always;
    }
    img { max-width: 100%; max-height: 100%; }
  </style></head><body>${imgTags}</body></html>`;

  const { uri } = await Print.printToFileAsync({ html, base64: false });
  return uri;  // file:// URI zum temporären PDF
}
```

Das resultierende PDF wird direkt an den Upload-Screen übergeben.

---

## 9. Upload-Screen-Erweiterungen (`app/upload.tsx`)

### 9.1 Navigation-Params

```typescript
// Expo Router search params (string-serialisiert):
// ?source=scan&pages=uri1,uri2,...   → PDF erzeugen, dann hochladen
// ?source=picker                     → bestehender Datei-Picker-Flow
// ?source=share&fileUri=...&mimeType=...  → Share Intent
```

### 9.2 Upload-Fortschritt

```typescript
// api.ts – uploadDocument bekommt optionalen onProgress-Callback:
export async function uploadDocument(
  uri: string,
  filename: string,
  mimeType: string,
  options?: {
    title?: string;
    correspondentId?: number;
    tagIds?: number[];
    storagePathId?: number;
    onProgress?: (percent: number) => void;
  }
): Promise<void>

// XHR-Integration:
xhr.upload.onprogress = (e) => {
  if (e.lengthComputable) {
    options?.onProgress?.(Math.round((e.loaded / e.total) * 100));
  }
};
```

**UI:** Lineare Progress-Bar mit Prozentanzeige unter dem Upload-Button. Bei Erfolg: grüne Bestätigung + "Weitere Datei hochladen"- und "Zu Dokumenten"-Buttons. Bei Fehler: roter Fehlertext + Retry-Button.

### 9.3 Retry-Logik

```typescript
const MAX_RETRIES = 2;
// Nur bei Netzwerkfehlern (kein HTTP 4xx) automatisch retry mit exponential backoff:
// 1s, 2s — danach manueller Retry-Button
```

---

## 10. Share Intent (`src/hooks/useShareIntent.ts` + `app/_layout.tsx`)

### 10.1 Hook

```typescript
import { useShareIntentContext } from 'expo-share-intent';

export function useShareIntent() {
  const { hasShareIntent, shareIntent, resetShareIntent, error } = useShareIntentContext();
  return { hasShareIntent, shareIntent, resetShareIntent, error };
}
```

### 10.2 Cold-Start-Handling in `_layout.tsx`

```
App startet → AuthContext lädt Credentials
  ├─ unauthenticated → LoginScreen (Share Intent wird nach Login aufgelöst)
  ├─ needs_biometric → LockScreen (Share Intent wird nach Unlock aufgelöst)
  └─ authenticated →
       └─ hasShareIntent?
            ├─ yes → router.replace('/upload?source=share&fileUri=...&mimeType=...')
            └─ no  → normaler Tab-Navigator
```

`expo-share-intent` liefert `shareIntent.files[0].path` und `shareIntent.files[0].mimeType`.

**Wichtig:** `resetShareIntent()` nach Navigation aufrufen, damit der Intent nicht beim nächsten App-Start erneut feuert.

### 10.3 `app.json` Share-Intent Plugin

Bereits in Abschnitt 3 definiert. Für iOS wird ein `ShareExtension`-Target automatisch durch das Plugin generiert; für Android werden Intent-Filter im Manifest eingetragen.

---

## 11. Navigation-Erweiterungen

```
(tabs)/index.tsx  — FAB oder Button "Scannen" → router.push('/scan')
app/scan.tsx      — nach Fertigstellung → router.push('/upload?source=scan&pages=...')
app/upload.tsx    — "Zurück" navigiert je nach source zurück
```

Der bestehende "Datei wählen" Upload-Button in `(tabs)/index.tsx` bleibt erhalten und navigiert zu `/upload?source=picker`.

---

## 12. Fehlerbehandlung

| Szenario | Verhalten |
|---|---|
| Scanner-Permission verweigert | Alert mit Hinweis auf Einstellungen + Fallback auf Galerie |
| Scanner gibt leeres Array zurück | Toast / Alert "Scan abgebrochen" |
| Galerie-Permission verweigert | Alert mit Hinweis auf Einstellungen |
| `printToFileAsync` schlägt fehl | Alert "PDF-Erstellung fehlgeschlagen", Retry-Button |
| Upload Netzwerkfehler | Automatisch bis 2× retry, dann manueller Retry-Button |
| Upload 4xx (Server-Fehler) | Fehlermeldung ohne automatischen Retry |
| Share Intent ohne Auth | Intent wird nach Login/Unlock aufgelöst |

---

## 13. Nicht-Ziele (explizit ausgeschlossen)

- `expo-camera` — weggelassen (doppelte Kamera-Konfiguration vermeiden)
- `pdf-lib` — weggelassen (expo-print reicht, kein JS-Thread-Memory-Druck)
- Offline-Queue / Background-Sync
- Drag & Drop Reordering (Up/Down-Buttons für MVP)
