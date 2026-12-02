# TameTheWild (Expo App)

A mobile React Native / Expo application connecting to an existing [Paperless-ngx](https://docs.paperless-ngx.com/) document management system.

---

## 🎯 Project Goal
The goal of this project is to build a user-friendly, high-performance mobile app for iOS and Android that lets you search, view, upload, and manage documents from Paperless-ngx on the go.

---

## 🛠 Tech Stack

- **Framework:** React Native with [Expo](https://expo.dev/)
- **UI & Layout:** React Native Components, Flexbox, React Native Paper *(optional)*
- **Navigation:** React Navigation (Stack & Tabs) *(planned)*
- **State Management / Data Fetching:** React Hooks (`useState`, `useEffect`), Fetch API / Axios *(planned)*
- **Backend API:** Paperless-ngx REST API

---

## 🚀 Features & Roadmap

### Phase 1: MVP & UI Foundation (Current Status)
- [ ] Set up initial Expo project
- [ ] Display document list with mock data (`FlatList`)
- [ ] Search and filter bar (dummy UI)
- [ ] Detail view for a selected document (metadata preview)

### Phase 2: Authentication & API Integration
- [ ] Login screen for entering server URL and API token
- [ ] Secure storage of credentials (`expo-secure-store`)
- [ ] Live data fetching from Paperless-ngx (`GET /api/documents/`)
- [ ] Server-side search & pagination for documents

### Phase 3: Document Management & PDF Preview
- [ ] View OCR text and PDF files (`react-native-pdf` or WebView)
- [ ] Edit metadata (title, date, tags, correspondents)
- [ ] Master data view (tags, document types, storage paths)

### Phase 4: Capture & Upload (Mobile Features)
- [ ] Camera integration for scanning documents (`expo-camera` / Document Scanner)
- [ ] Automatic cropping and image enhancement
- [ ] Upload functionality (`POST /api/documents/post_document/`)
- [ ] Share-sheet integration (open PDFs from other apps directly in Paperless)

---

<div style="page-break-before: always; break-before: page;"></div>

<h2>📂 Project Structure (Planned)</h2>

```text
├── assets/             # Images, fonts & static files
├── src/
│   ├── api/            # Paperless API client & token management
│   ├── components/     # Reusable UI components (Card, Tag, Button)
│   ├── screens/        # Main screens (HomeScreen, DetailScreen, UploadScreen, LoginScreen)
│   ├── navigation/     # React Navigation setup
│   └── mock/           # Test data for offline development
├── App.js              # Application entry point
├── README.md           # Project planning & documentation
└── package.json
```

---

## 🏃‍♂️ Quick Start (Development)

1. **Clone the repository & install dependencies:**
   ```bash
   npm install
   ```

2. **Start the development server:**
   ```bash
   npx expo start
   ```

3. **Scan the QR code with the Expo Go app or run it in a simulator/emulator.**