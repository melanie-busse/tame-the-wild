# Master Data Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a bottom tab navigation and a Stammdaten screen that lists Tags, DocumentTypes and StorageLocations from Paperless-ngx, with inline tag creation.

**Architecture:** Expo Router's nested layout system: a new `(tabs)` group holds the tab navigator, containing the existing home screen and the new master-data screen. The root stack keeps `document/[id]` so the detail screen renders full-screen without a tab bar. API functions and types are added to the existing `src/services/api.ts`.

**Tech Stack:** Expo Router 58, React Native 0.88, TypeScript 6, existing `src/services/api.ts`

**Spec:** Chat design agreed 2026-11-18 (no written spec file)

## Global Constraints

- Expo SDK 58, Expo Router 58 — use `expo-router` Tab navigator, not `@react-navigation`
- All API calls use `BASE_URL` and `API_TOKEN` from `src/services/api.ts`
- TypeScript strict; no `any` in new code except API response mapping
- Follow existing visual style: `#228be6` blue, `#f4f6f8` background, `#ffffff` cards, border-radius 14

## Review Focus

- Tab bar must NOT appear on `document/[id]` detail screen (it lives in the root stack, not the tabs group — verify after restructure)
- `fetchStorageLocations` hits `/api/storage_locations/` — Paperless uses `storage_paths` not `storage_locations`; verify endpoint name before shipping
- New tag created on master-data screen must survive a re-mount (list re-fetches on focus, not just on mount)
- Empty states for all three sections when API returns zero items
- Error state when API fetch fails (network down) — show inline message, not unhandled rejection

---

### Task 1: API types and fetch functions for DocumentType and StorageLocation

**Files:**
- Modify: `src/services/api.ts`

**Interfaces:**
- Produces:
  - `export interface DocumentType { id: number; name: string }`
  - `export interface StorageLocation { id: number; name: string }`
  - `export async function fetchDocumentTypes(): Promise<DocumentType[]>`
  - `export async function fetchStorageLocations(): Promise<StorageLocation[]>`

- [ ] **Step 1: Verify the storage paths endpoint**

Run in browser or curl (with token):
```
GET {BASE_URL}/api/storage_paths/
```
Confirm it returns `{ results: [{ id, name }] }`. If the path is different, use the correct one in Step 3.

- [ ] **Step 2: Add types and functions to `src/services/api.ts`**

After the existing `Tag` interface, add:
```ts
export interface DocumentType { id: number; name: string }
export interface StorageLocation { id: number; name: string }
```

Add two functions using the existing `fetchAll` + map pattern (same as `fetchCorrespondentsList`):
- `fetchDocumentTypes()` → GET `/document_types/`
- `fetchStorageLocations()` → GET `/storage_paths/` (adjust if Step 1 showed a different path)

- [ ] **Step 3: TypeScript check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add src/services/api.ts
git commit -m "feat: add DocumentType and StorageLocation types and fetch functions"
```

---

### Task 2: Restructure navigation — introduce (tabs) group

**Files:**
- Modify: `app/_layout.tsx`
- Create: `app/(tabs)/_layout.tsx`
- Move: `app/index.tsx` → `app/(tabs)/index.tsx`

**Interfaces:**
- Consumes: existing `app/index.tsx` (move, no changes to content)
- Produces: tab navigator with two tabs: `index` (Dokumente) and `master-data` (Stammdaten)

- [ ] **Step 1: Create `app/(tabs)/_layout.tsx`**

```tsx
import { Tabs } from 'expo-router';

export default function TabLayout() {
    return (
        <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: '#228be6' }}>
            <Tabs.Screen name="index" options={{ title: 'Dokumente', tabBarIcon: ... }} />
            <Tabs.Screen name="master-data" options={{ title: 'Stammdaten', tabBarIcon: ... }} />
        </Tabs>
    );
}
```

Use text emoji as icons (`tabBarIcon` with `<Text>`), or leave icon undefined — keep it simple.

- [ ] **Step 2: Move `app/index.tsx` to `app/(tabs)/index.tsx`**

Copy the file content exactly. Delete `app/index.tsx`.

- [ ] **Step 3: Update `app/_layout.tsx`**

Replace the `index` Stack.Screen entry with `(tabs)`:
```tsx
<Stack.Screen name="(tabs)" options={{ headerShown: false }} />
```
Keep `document/[id]` as-is.

- [ ] **Step 4: Verify app still starts and home screen shows**

Run: `npx expo start` (or `r` in running metro)
Expected: app loads, documents list visible, tab bar visible at bottom with two tabs

- [ ] **Step 5: Verify tab bar absent on detail screen**

Navigate to any document detail. Expected: no tab bar visible.

- [ ] **Step 6: TypeScript check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 7: Commit**

```bash
git add app/_layout.tsx app/(tabs)/_layout.tsx app/(tabs)/index.tsx
git rm app/index.tsx
git commit -m "feat: introduce (tabs) navigation group, move home screen into tabs"
```

---

### Task 3: Master data screen

**Files:**
- Create: `app/(tabs)/master-data.tsx`

**Interfaces:**
- Consumes:
  - `fetchTagsList(): Promise<Tag[]>` from `src/services/api.ts`
  - `createTag(name: string): Promise<Tag>` from `src/services/api.ts`
  - `fetchDocumentTypes(): Promise<DocumentType[]>` from Task 1
  - `fetchStorageLocations(): Promise<StorageLocation[]>` from Task 1

- [ ] **Step 1: Create `app/(tabs)/master-data.tsx` with three sections**

Screen structure:
```
<SafeAreaView>
  <ScrollView>
    Section: Tags
      - chip list of all tags
      - new-tag TextInput + + button (same pattern as EditDocumentModal)
    Section: Dokumententypen
      - flat list of names, read-only
    Section: Speicherorte
      - flat list of names, read-only
  </ScrollView>
</SafeAreaView>
```

State:
```ts
const [tags, setTags] = useState<Tag[]>([])
const [documentTypes, setDocumentTypes] = useState<DocumentType[]>([])
const [storageLocations, setStorageLocations] = useState<StorageLocation[]>([])
const [loading, setLoading] = useState(true)
const [error, setError] = useState<string | null>(null)
const [newTagName, setNewTagName] = useState('')
const [creatingTag, setCreatingTag] = useState(false)
```

Data loading: use `useFocusEffect` from `expo-router` (re-fetches on every tab focus) wrapping `Promise.all([fetchTagsList(), fetchDocumentTypes(), fetchStorageLocations()])`. On error set `error` state and show inline message.

Tag creation: same logic as `EditDocumentModal.handleCreateTag` — call `createTag`, append to `tags`, clear input.

Section header style: uppercase label, `#adb5bd`, same as `metaLabel` in detail screen.

Each item row: white card, name text, `#495057`. Tags shown as chips (same chip style as EditDocumentModal). DocumentTypes and StorageLocations shown as simple rows with a subtle left border or just padded text.

Empty state per section: italic `#adb5bd` text "Keine Einträge vorhanden".

- [ ] **Step 2: TypeScript check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 3: Verify screen renders all three sections**

Open app → tap "Stammdaten" tab. Expected: three labelled sections, data loaded from API, spinner while loading.

- [ ] **Step 4: Verify new tag creation**

Type a new tag name → tap `+`. Expected: tag appears in chips list, input cleared.

- [ ] **Step 5: Verify re-fetch on tab focus**

Create a tag in master-data, navigate to documents, return to master-data. Expected: new tag still present (re-fetched).

- [ ] **Step 6: Commit**

```bash
git add app/(tabs)/master-data.tsx
git commit -m "feat: add master data screen with Tags, DocumentTypes and StorageLocations"
```
