# Phase 4 — Erfassung & Upload Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dokumentenscanner mit Multi-Page-Review, PDF-Export via expo-print, Upload-Fortschrittsanzeige mit Retry, und Share Intent Integration (iOS/Android).

**Architecture:** `react-native-document-scanner-plugin` übernimmt Kamera + native Perspektivkorrektur; gescannte Seiten + ihr Filter-State leben in einem module-level `scanStore`; `pagesToPdf` baut daraus ein base64-eingebettetes HTML und ruft `Print.printToFileAsync` auf; `upload.tsx` liest entweder den Store (Scan), URL-Params (Share) oder den bestehenden Picker; `expo-share-intent` tritt in `_layout.tsx` nach Auth-Auflösung in Kraft.

**Tech Stack:** Expo SDK 58, React Native 0.88, TypeScript strict, Expo Router, `react-native-document-scanner-plugin`, `expo-image-picker`, `expo-image-manipulator`, `expo-share-intent`, `react-native-color-matrix-image-filters`, `expo-print` (bereits installiert)

**Spec:** `docs/superpowers/specs/2026-11-24-phase4-scan-upload-design.md`

## Global Constraints

- TypeScript strict mode — keine `any` ohne expliziten Kommentar, kein `!` ohne Begründung
- Farben, Abstände, Schriftgrößen folgen dem bestehenden Theme: Primary `#228be6`, Background `#f4f6f8`, Text `#212529`, Secondary `#6c757d`, Error `#fa5252`, Card `#ffffff`, Border `#dee2e6`
- Alle Strings auf Deutsch (UI-Copy wie im Rest der App)
- Expo Router Dateibasiertes Routing — keine `react-navigation`-Importe
- `uploadDocument` sendet gegen `POST ${_baseUrl}/documents/post_document/` mit `Authorization: Token ${_token}`
- Native Build erforderlich: `npx expo prebuild` vor dem ersten Start, danach `expo run:android` / `expo run:ios`
- `croppedImageQuality: 85` beim Scan (OCR-sicher + komprimiert)
- `MAX_RETRIES = 2`, Backoff: 1 s / 2 s, nur bei `network_error` (nicht bei HTTP 4xx)
- `pagesToPdf` lädt Bilder per `FileSystem.readAsStringAsync(uri, { encoding: Base64 })` als `data:image/jpeg;base64,...`, um `file://`-Blockierung in WebView (Android/iOS) zu umgehen
- CSS-Seitenumbruch: `.page:not(:last-child) { page-break-after: always; }` + `@page { margin: 0; }` (kein trailing blank page)
- `resetShareIntent()` sofort nach Navigation aufrufen

## Review Focus

1. **Cold-start Share Intent vor Auth-Auflösung** → `useEffect` in `RootGate` muss `[authState, hasShareIntent, shareIntent]` als Deps haben; feuert erneut wenn Auth zu `authenticated` wechselt. Test in Task 8: TypeScript erzwingt dep-Array via ESLint (manuell prüfen).
2. **Scanner gibt leeres Array zurück (Nutzer bricht ab)** → `if (!scannedImages || scannedImages.length === 0) return;` muss vor dem Append stehen. Test in Task 6: TypeScript-Narrowing-Prüfung.
3. **Share Intent mit einzelner PDF-Datei** → darf NICHT durch `pagesToPdf`; Weiche ist `mimeType === 'application/pdf'`. Test in Task 8: expliziter Branch mit TypeScript.
4. **Upload Retry darf nicht bei HTTP 4xx feuern** → Retry-Loop muss bei `message.startsWith('HTTP')` breaken. Test in Task 7: TypeScript-Assertion auf Error-Message.
5. **pagesToPdf mit einer einzigen Seite** → kein Seitenumbruch (Regel greift nur auf `not(:last-child)`); manuell prüfen: Ausgabe-PDF hat exakt 1 Seite ohne Leerseite am Ende.

---

## Task 1: Abhängigkeiten & app.json

**Files:**
- Modify: `mobile/app.json`
- Run: `npm install` (kein eigenes File, aber Output landet in `package.json` / `package-lock.json`)

**Interfaces:**
- Produces: alle 5 neuen Pakete im `node_modules`, app.json mit korrekten Plugin-Einträgen

- [ ] **Step 1: Pakete installieren**

```bash
cd mobile
npm install react-native-document-scanner-plugin expo-image-picker expo-image-manipulator expo-share-intent react-native-color-matrix-image-filters
```

- [ ] **Step 2: app.json Plugins erweitern**

Im `"plugins"`-Array nach `"expo-secure-store"` einfügen:

```jsonc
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
```

Im `"ios"`-Block `"infoPlist"` ergänzen:

```jsonc
"infoPlist": {
  "NSCameraUsageDescription": "TameTheWild benötigt Kamerazugriff zum Scannen von Dokumenten.",
  "NSPhotoLibraryUsageDescription": "TameTheWild benötigt Zugriff auf deine Fotos, um Dokumente zu importieren."
}
```

- [ ] **Step 3: Prebuild ausführen**

```bash
npx expo prebuild --clean
```

Erwartet: `android/` und `ios/` Verzeichnisse ohne Fehler generiert.

- [ ] **Step 4: TypeScript-Check**

```bash
npx tsc --noEmit
```

Erwartet: 0 Fehler (neue Pakete haben eigene Typen).

---

## Task 2: Shared Types, scanStore & pagesToPdf

**Files:**
- Create: `src/types/scan.ts`
- Create: `src/stores/scanStore.ts`
- Create: `src/utils/pagesToPdf.ts`

**Interfaces:**
- Produces:
  - `ScanFilter: 'color' | 'grayscale' | 'blackAndWhite'`
  - `ScanPage: { id: string; uri: string; filter: ScanFilter }`
  - `setScanPages(pages: ScanPage[]): void`
  - `getScanPages(): ScanPage[]`
  - `clearScanPages(): void`
  - `pagesToPdf(pages: ScanPage[]): Promise<string>` — gibt `file://` URI zum PDF zurück

- [ ] **Step 1: `src/types/scan.ts` erstellen**

```typescript
export type ScanFilter = 'color' | 'grayscale' | 'blackAndWhite';

export interface ScanPage {
    id: string;
    uri: string;
    filter: ScanFilter;
}
```

- [ ] **Step 2: `src/stores/scanStore.ts` erstellen**

Drei exportierte Funktionen ohne Klassen oder Closures: `setScanPages`, `getScanPages`, `clearScanPages`. State lebt in einem module-level `let _pages: ScanPage[]`.

- [ ] **Step 3: `src/utils/pagesToPdf.ts` erstellen**

Signatur: `export async function pagesToPdf(pages: ScanPage[]): Promise<string>`

Implementierungsschritte:
1. Für jede Seite: `await FileSystem.readAsStringAsync(page.uri, { encoding: FileSystem.EncodingType.Base64 })` → `base64`
2. `filterCss`: `'grayscale' → 'filter:grayscale(1);'` / `'blackAndWhite' → 'filter:grayscale(1) contrast(10);'` / `'color' → ''`
3. `<div class="page"><img src="data:image/jpeg;base64,${base64}" style="width:100%;height:100%;object-fit:contain;${filterCss}"/></div>`
4. HTML-Template:
   ```
   @page { margin: 0; }
   body { margin: 0; padding: 0; }
   .page { width: 210mm; height: 297mm; display: flex; align-items: center; justify-content: center; }
   .page:not(:last-child) { page-break-after: always; }
   img { max-width: 100%; max-height: 100%; }
   ```
5. `const { uri } = await Print.printToFileAsync({ html, base64: false });`
6. Return `uri`

- [ ] **Step 4: TypeScript-Check**

```bash
npx tsc --noEmit
```

Erwartet: 0 Fehler.

---

## Task 3: `uploadDocument` — onProgress Callback

**Files:**
- Modify: `src/services/api.ts:226-258`

**Interfaces:**
- Consumes: bestehende Signatur (7 Positional-Params)
- Produces: `uploadDocument(uri, filename, mimeType, title?, correspondentId?, tagIds?, storagePathId?, onProgress?): Promise<void>` — `onProgress: (percent: number) => void` als 8. optionaler Param; bestehende Aufrufer bleiben unverändert

- [ ] **Step 1: Signatur um `onProgress` erweitern**

8. Param nach `storagePathId`: `onProgress?: (percent: number) => void`

- [ ] **Step 2: XHR `upload.onprogress` Handler einfügen**

Direkt nach `xhr.open(...)`:
```typescript
xhr.upload.onprogress = (e) => {
    if (e.lengthComputable) {
        onProgress?.(Math.round((e.loaded / e.total) * 100));
    }
};
```

- [ ] **Step 3: TypeScript-Check + Rückwärtskompatibilität prüfen**

```bash
npx tsc --noEmit
```

Erwartet: 0 Fehler; `app/upload.tsx` kompiliert weiterhin (7-Arg-Aufruf bleibt gültig).

---

## Task 4: ScanPageList Komponente

**Files:**
- Create: `components/ScanPageList.tsx`

**Interfaces:**
- Consumes: `ScanPage` aus `src/types/scan.ts`
- Produces:
  ```typescript
  interface ScanPageListProps {
      pages: ScanPage[];
      onMove: (fromIndex: number, direction: 'up' | 'down') => void;
      onDelete: (id: string) => void;
      onEdit: (page: ScanPage) => void;
      onAddPage: () => void;
      onContinue: () => void;
  }
  export default function ScanPageList(props: ScanPageListProps): JSX.Element
  ```

- [ ] **Step 1: Komponente erstellen**

ScrollView (vertikal) mit Karten pro Seite. Jede Karte (100 % Breite, Höhe ~100 dp):
- `<Image source={{ uri: page.uri }}` (80×80 dp Thumbnail, `borderRadius: 6`)
- Seitenzahl (1-basiert)
- Up-Button (▲) → `onMove(index, 'up')`, disabled wenn `index === 0`
- Down-Button (▼) → `onMove(index, 'down')`, disabled wenn `index === pages.length - 1`
- Bearbeiten-Button (✎) → `onEdit(page)`
- Löschen-Button (✕) → `onDelete(page.id)`, disabled wenn `pages.length === 1`

Unterhalb der Liste: "Seite hinzufügen +" Button + "Weiter →" Button (disabled wenn `pages.length === 0`).

- [ ] **Step 2: TypeScript-Check**

```bash
npx tsc --noEmit
```

Erwartet: 0 Fehler.

---

## Task 5: ImageEditor Komponente

**Files:**
- Create: `components/ImageEditor.tsx`

**Interfaces:**
- Consumes: `ScanPage` aus `src/types/scan.ts`; `expo-image-manipulator`; `react-native-color-matrix-image-filters`
- Produces:
  ```typescript
  interface ImageEditorProps {
      page: ScanPage;
      onSave: (updated: ScanPage) => void;
      onCancel: () => void;
  }
  export default function ImageEditor(props: ImageEditorProps): JSX.Element
  ```

- [ ] **Step 1: Lokale State-Initialisierung**

```typescript
const [currentUri, setCurrentUri] = useState(props.page.uri);
const [filter, setFilter] = useState<ScanFilter>(props.page.filter);
const [rotating, setRotating] = useState(false);
```

- [ ] **Step 2: Rotate- und Crop-Handler implementieren**

`handleRotate(deg: 90 | -90)`: Ruft `ImageManipulator.manipulateAsync(currentUri, [{ rotate: deg }], { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG })` auf, setzt `currentUri` auf `result.uri`. `rotating`-Flag verhindert Doppelklick.

`handleCropSquare()`: Liest Bildgröße via `ImageManipulator.manipulateAsync(currentUri, [], {})` (kein Effekt, gibt aber `width`/`height` zurück), berechnet `side = Math.min(width, height)`, ruft dann `manipulateAsync(currentUri, [{ crop: { originX: (width-side)/2, originY: (height-side)/2, width: side, height: side } }], { compress: 0.85, format: SaveFormat.JPEG })` auf.

- [ ] **Step 3: Vorschau mit Filter-Wrapping**

```typescript
// Grayscale-Wrapper aus react-native-color-matrix-image-filters:
import { Grayscale } from 'react-native-color-matrix-image-filters';
```

Conditional Rendering:
- `filter === 'color'` → `<Image source={{ uri: currentUri }} />`
- `filter === 'grayscale'` → `<Grayscale><Image source={{ uri: currentUri }} /></Grayscale>`
- `filter === 'blackAndWhite'` → `<Grayscale amount={1}><Image source={{ uri: currentUri }} /></Grayscale>` mit `contrast`-Styling oder `ColorMatrixFilter` falls Grayscale+Kontrast nicht direkt verfügbar

> **Hinweis:** API von `react-native-color-matrix-image-filters` v4.x während Implementierung gegen tatsächliche Exporte prüfen. Falls kein passender Kontrast-Wrapper existiert, genügt `<Grayscale>` für beide Grau-Modi als visueller Hinweis; der echte Kontrast wird per CSS im PDF erzeugt.

- [ ] **Step 4: Filter-Chips + Action Buttons**

Drei Chips (Farbe / Graustufen / S/W), aktiver Chip mit `backgroundColor: '#228be6'`.
Darunter: Rotate-Buttons (◁ 90° / 90° ▷) + "□ Quadratisch zuschneiden" Button + Abbrechen + Speichern.
"Speichern" ruft `props.onSave({ ...props.page, uri: currentUri, filter })` auf.

- [ ] **Step 5: TypeScript-Check**

```bash
npx tsc --noEmit
```

Erwartet: 0 Fehler.

---

## Task 6: `app/scan.tsx` — Scanner-Flow-Screen

**Files:**
- Create: `app/scan.tsx`
- Modify: `app/_layout.tsx` — `scan` Route im Stack registrieren

**Interfaces:**
- Consumes: `DocumentScanner` aus `react-native-document-scanner-plugin`; `ImagePicker` aus `expo-image-picker`; `ScanPageList`, `ImageEditor`; `setScanPages` aus `src/stores/scanStore`
- Produces: navigiert zu `/upload?source=scan` nach `setScanPages(pages)`

- [ ] **Step 1: Screen-Skeleton + Step-Enum anlegen**

```typescript
type ScanStep = 'REVIEW' | 'EDIT';
```

State: `pages: ScanPage[]`, `step: ScanStep` (initial `'REVIEW'`), `editingPage: ScanPage | null`.

- [ ] **Step 2: `handleScanPage` implementieren**

```typescript
const handleScanPage = async () => {
    const { scannedImages } = await DocumentScanner.scanDocument({
        maxNumDocuments: 1,
        croppedImageQuality: 85,
    });
    if (!scannedImages || scannedImages.length === 0) return; // Review Focus #2
    const newPage: ScanPage = {
        id: Date.now().toString(),
        uri: scannedImages[0],
        filter: 'color',
    };
    setPages(prev => [...prev, newPage]);
};
```

Permission-Fehler (throws): `Alert.alert('Kamera nicht verfügbar', 'Bitte Kamerazugriff in den Einstellungen erlauben.', [{ text: 'OK' }])`.

- [ ] **Step 3: `handleGalleryImport` implementieren**

```typescript
const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsMultipleSelection: true,
    quality: 0.85,
});
```

Bei `result.canceled`: return. Ausgewählte Assets als `ScanPage`-Objekte (filter: `'color'`) an `pages` appenden.
Permission denied: Alert analog zu Step 2.

- [ ] **Step 4: `handleContinue` implementieren**

```typescript
setScanPages(pages);
router.push('/upload?source=scan');
```

- [ ] **Step 4a: `handleMove` und `handleDelete` implementieren**

```typescript
const handleMove = (fromIndex: number, direction: 'up' | 'down') => {
    setPages(prev => {
        const next = [...prev];
        const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1;
        [next[fromIndex], next[toIndex]] = [next[toIndex], next[fromIndex]];
        return next;
    });
};

const handleDelete = (id: string) => {
    setPages(prev => prev.filter(p => p.id !== id));
};
```

- [ ] **Step 5: Render-Logik**

- `step === 'REVIEW'`: `<ScanPageList pages={pages} onAddPage={handleScanPage} onContinue={handleContinue} onMove={handleMove} onDelete={handleDelete} onEdit={(p) => { setEditingPage(p); setStep('EDIT'); }} />`
- `step === 'EDIT'`: `<ImageEditor page={editingPage!} onSave={(updated) => { setPages(prev => prev.map(p => p.id === updated.id ? updated : p)); setStep('REVIEW'); }} onCancel={() => setStep('REVIEW')} />`

Header: "Dokument scannen" (im Stack-Header), Back-Button navigiert zu vorheriger Seite falls `pages.length === 0`, sonst Alert ("Scan verwerfen?").

- [ ] **Step 6: `scan` Route in `_layout.tsx` registrieren**

Im `<Stack>` Block:
```tsx
<Stack.Screen name="scan" options={{ title: 'Dokument scannen' }} />
```

- [ ] **Step 7: TypeScript-Check**

```bash
npx tsc --noEmit
```

Erwartet: 0 Fehler.

---

## Task 7: `app/upload.tsx` — Progress, Retry, Scan/Share Sources

**Files:**
- Modify: `app/upload.tsx`

**Interfaces:**
- Consumes: `getScanPages`, `clearScanPages` aus `src/stores/scanStore`; `pagesToPdf` aus `src/utils/pagesToPdf`; erweitertes `uploadDocument` (8 Params inkl. `onProgress`)
- Produces: upload.tsx mit `source`-Param-Handling, Progress-Bar, Retry, Success-State

- [ ] **Step 1: Neue Imports + State hinzufügen**

Neue Imports: `useLocalSearchParams` (expo-router), `getScanPages`, `clearScanPages`, `pagesToPdf`.

Neuer State:
```typescript
const [uploadProgress, setUploadProgress] = useState(0);
const [uploadSuccess, setUploadSuccess] = useState(false);
```

- [ ] **Step 2: `source`-Param lesen + initialen File-State befüllen**

```typescript
const { source, fileUri: sharedFileUri, mimeType: sharedMimeType } = useLocalSearchParams<{
    source?: string; fileUri?: string; mimeType?: string;
}>();
```

In einem `useEffect([])`:
- `source === 'scan'`: `const pages = getScanPages(); if (pages.length > 0) { setFileUri(null); setFileName(''); /* PDF wird in handleUpload erzeugt */ }` — pages werden im Upload-Flow gehalten, nicht direkt gesetzt
- `source === 'share'`: `setFileUri(sharedFileUri ?? null); setFileMime(sharedMimeType ?? 'application/pdf'); setFileName('geteilte-datei.pdf');`
- sonst: kein Effekt (bestehender Picker-Flow)

> **Für `source=scan`**: PDF-Generierung erfolgt lazy in `handleUpload` (nicht beim Mount), um langsame Geräte nicht zu blockieren. Scan-Seiten werden über `getScanPages()` abgerufen.

- [ ] **Step 3: Progress-Bar UI einbauen**

Nach dem Upload-Button, nur wenn `uploading`:

```tsx
<View style={styles.progressBarTrack}>
    <View style={[styles.progressBarFill, { width: `${uploadProgress}%` }]} />
</View>
<Text style={styles.progressText}>{uploadProgress} %</Text>
```

Styles: `progressBarTrack: { height: 6, backgroundColor: '#dee2e6', borderRadius: 3, marginTop: 12, overflow: 'hidden' }`, `progressBarFill: { height: 6, backgroundColor: '#228be6', borderRadius: 3 }`, `progressText: { fontSize: 12, color: '#6c757d', textAlign: 'center', marginTop: 4 }`.

- [ ] **Step 4: Success-State UI einbauen**

Wenn `uploadSuccess`:

```tsx
<View style={styles.successCard}>
    <Text style={styles.successText}>Dokument erfolgreich hochgeladen.</Text>
    <TouchableOpacity onPress={() => { setUploadSuccess(false); setFileUri(null); setTitle(''); }} style={styles.secondaryButton}>
        <Text style={styles.secondaryButtonText}>Weitere Datei hochladen</Text>
    </TouchableOpacity>
    <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={styles.uploadButton}>
        <Text style={styles.uploadButtonText}>Zu den Dokumenten</Text>
    </TouchableOpacity>
</View>
```

- [ ] **Step 5: `handleUpload` mit Retry + Progress + Scan-Source umschreiben**

```typescript
const MAX_RETRIES = 2;

const handleUpload = async () => {
    let uri = fileUri;
    let mime = fileMime;
    let name = fileName;

    // Scan-Source: PDF on demand
    if (source === 'scan') {
        const pages = getScanPages();
        if (pages.length === 0) { setError('Keine gescannten Seiten vorhanden.'); return; }
        setUploading(true);
        setError(null);
        try {
            uri = await pagesToPdf(pages);
            mime = 'application/pdf';
            name = `scan-${Date.now()}.pdf`;
            clearScanPages();
        } catch {
            setUploading(false);
            setError('PDF-Erstellung fehlgeschlagen. Bitte erneut versuchen.');
            return;
        }
    } else {
        if (!uri || !name) return;
        setUploading(true);
        setError(null);
    }

    setUploadProgress(0);
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        if (attempt > 0) await new Promise(r => setTimeout(r, attempt * 1000));
        try {
            await uploadDocument(
                uri!, name, mime,
                title || name,
                correspondentId, selectedTagIds, storagePathId,
                (pct) => setUploadProgress(pct),
            );
            setUploading(false);
            setUploadSuccess(true);
            return;
        } catch (e) {
            lastError = e instanceof Error ? e : new Error(String(e));
            if (!lastError.message.startsWith('network_error')) break; // Review Focus #4: kein Retry bei HTTP 4xx
        }
    }

    setUploading(false);
    const msg = lastError?.message.startsWith('HTTP')
        ? `Server-Fehler: ${lastError.message}`
        : 'Netzwerkfehler – bitte Verbindung prüfen.';
    setError(msg);
};
```

- [ ] **Step 6: "Datei auswählen"-Button für `source=scan` ausblenden**

Wenn `source === 'scan'`, Picker-Button und `fileUri`-basierte UI ersetzen durch eine Info-Karte:

```tsx
{source === 'scan' ? (
    <View style={styles.fileCard}>
        <Text style={styles.fileCardLabel}>Gescannte Seiten</Text>
        <Text style={styles.fileCardName}>{getScanPages().length} Seite(n) werden als PDF exportiert</Text>
    </View>
) : (
    <TouchableOpacity style={styles.pickButton} onPress={handlePickFile} ...>
        ...
    </TouchableOpacity>
)}
```

- [ ] **Step 7: TypeScript-Check**

```bash
npx tsc --noEmit
```

Erwartet: 0 Fehler.

---

## Task 8: Share Intent + _layout.tsx + Scan-Button in Home

**Files:**
- Create: `src/hooks/useShareIntent.ts`
- Modify: `app/_layout.tsx`
- Modify: `app/(tabs)/index.tsx`

**Interfaces:**
- Consumes: `useShareIntentContext` aus `expo-share-intent`; `pagesToPdf`, `ScanPage` für Multi-Image-Share; `getScanPages` / `setScanPages` / `clearScanPages` nicht nötig hier (pages direkt konstruiert)
- Produces: Share Intent löst nach Auth in `/upload?source=share&fileUri=...&mimeType=application/pdf` auf; Home-Screen hat "Scannen"-Button

- [ ] **Step 1: `src/hooks/useShareIntent.ts` erstellen**

```typescript
import { useShareIntentContext } from 'expo-share-intent';

export function useShareIntent() {
    return useShareIntentContext();
}
```

- [ ] **Step 2: `ShareIntentProvider` in `_layout.tsx` hinzufügen**

```typescript
import { ShareIntentProvider } from 'expo-share-intent';
```

`RootLayout` wrappen:
```tsx
<SafeAreaProvider>
    <ShareIntentProvider>
        <AuthProvider>
            <RootGate />
        </AuthProvider>
    </ShareIntentProvider>
</SafeAreaProvider>
```

- [ ] **Step 3: Share-Intent-Routing in `RootGate` einfügen**

```typescript
import { useShareIntent } from '../src/hooks/useShareIntent';
import { pagesToPdf } from '../src/utils/pagesToPdf';
// ...

function RootGate() {
    const { authState } = useAuth();
    const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntent();
    const router = useRouter();

    useEffect(() => {
        if (authState !== 'authenticated' || !hasShareIntent || !shareIntent) return;
        const files = shareIntent.files ?? [];
        if (files.length === 0) { resetShareIntent(); return; }

        const allPdfs = files.every(f => f.mimeType === 'application/pdf');

        if (allPdfs && files.length === 1) {
            // Einzelnes PDF direkt durchreichen (Review Focus #3)
            resetShareIntent();
            router.replace(
                `/upload?source=share&fileUri=${encodeURIComponent(files[0].path)}&mimeType=application/pdf`
            );
        } else {
            // Bilder (oder mehrere Dateien) → pagesToPdf
            const pages: ScanPage[] = files.map((f, i) => ({
                id: String(i),
                uri: f.path,
                filter: 'color' as ScanFilter,
            }));
            pagesToPdf(pages)
                .then(pdfUri => {
                    resetShareIntent();
                    router.replace(
                        `/upload?source=share&fileUri=${encodeURIComponent(pdfUri)}&mimeType=application/pdf`
                    );
                })
                .catch(() => {
                    resetShareIntent();
                    Alert.alert('Fehler', 'Geteilte Dateien konnten nicht verarbeitet werden.');
                });
        }
    }, [authState, hasShareIntent, shareIntent]); // Review Focus #1: beide deps
    // ...
}
```

- [ ] **Step 4: `scan` Route im Stack sicherstellen** (falls in Task 6 noch nicht erfolgt)

Prüfen ob `<Stack.Screen name="scan" options={{ title: 'Dokument scannen' }} />` im Stack-Block von `_layout.tsx` vorhanden; falls nicht, einfügen.

- [ ] **Step 5: "Scannen"-Button in `app/(tabs)/index.tsx` hinzufügen**

Im `headerTopRow`, neben dem bestehenden `uploadButton`:

```tsx
<View style={{ flexDirection: 'row', gap: 8 }}>
    <TouchableOpacity style={styles.scanButton} onPress={() => router.push('/scan')} activeOpacity={0.7}>
        <Text style={styles.scanButtonText}>📷 Scannen</Text>
    </TouchableOpacity>
    <TouchableOpacity style={styles.uploadButton} onPress={() => router.push('/upload')} activeOpacity={0.7}>
        <Text style={styles.uploadButtonText}>+ Hochladen</Text>
    </TouchableOpacity>
</View>
```

Style `scanButton`: `backgroundColor: '#f1f3f5', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7`, `scanButtonText`: `color: '#228be6', fontSize: 14, fontWeight: '600'`.

- [ ] **Step 6: TypeScript-Check**

```bash
npx tsc --noEmit
```

Erwartet: 0 Fehler.

- [ ] **Step 7: Manueller Smoke-Test auf Gerät / Simulator**

Prüfen:
1. Kamera-Permission-Dialog erscheint beim ersten Scan-Start
2. Scan erzeugt Thumbnail in ScanPageList
3. ImageEditor: Rotate speichert neues URI, Filter-Chip ändert Vorschau
4. "Weiter" in Scan navigiert zu Upload-Screen mit korrekter Seitenanzeige
5. Upload-Progress-Bar zeigt Fortschritt
6. Share Intent: PDF aus Mail-App → TameTheWild öffnet direkt Upload-Screen
7. Share Intent bei geschlossener App: nach Biometric-Unlock landet App im Upload-Screen
