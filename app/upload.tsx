import React, { useState, useEffect } from 'react';
import {
    StyleSheet, Text, View, TextInput,
    TouchableOpacity, ActivityIndicator, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import {
    uploadDocument,
    fetchCorrespondentsList, fetchTagsList, fetchStorageLocations,
    Correspondent, Tag, StorageLocation,
} from '../src/services/api';
import { getScanPages, clearScanPages } from '../src/stores/scanStore';
import { pagesToPdf } from '../src/utils/pagesToPdf';

const MAX_RETRIES = 2;

const PALETTE = {
    bg: '#f3f1ec',
    surface: '#ffffff',
    surfaceSoft: '#f7f5f0',
    border: '#e5e2dc',
    primary: '#1f6f78',
    primarySoft: '#e3f0ee',
    primaryText: '#165259',
    textMain: '#1f292b',
    textMuted: '#647072',
    placeholder: '#8f9a9c',
    error: '#c92a2a',
    errorSoft: '#fff5f5',
    errorBorder: '#ffc9c9',
    warning: '#d9480f',
    success: '#2b8a3e',
    disabled: '#adb5bd',
};

export default function UploadScreen() {
    const router = useRouter();
    const { source, fileUri: sharedFileUri, mimeType: sharedMimeType } = useLocalSearchParams<{
        source?: string;
        fileUri?: string;
        mimeType?: string;
    }>();

    // file
    const [fileUri, setFileUri] = useState<string | null>(null);
    const [fileName, setFileName] = useState('');
    const [fileMime, setFileMime] = useState('application/pdf');
    const [title, setTitle] = useState('');

    // metadata selections
    const [correspondentId, setCorrespondentId] = useState<number | null>(null);
    const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
    const [storagePathId, setStoragePathId] = useState<number | null>(null);

    // master data
    const [correspondents, setCorrespondents] = useState<Correspondent[]>([]);
    const [tags, setTags] = useState<Tag[]>([]);
    const [storagePaths, setStoragePaths] = useState<StorageLocation[]>([]);
    const [masterDataLoading, setMasterDataLoading] = useState(true);
    const [masterDataError, setMasterDataError] = useState<string | null>(null);

    // upload state
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [uploadSuccess, setUploadSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [cachedPdfUri, setCachedPdfUri] = useState<string | null>(null);

    useEffect(() => {
        if (source === 'share' && sharedFileUri) {
            const rawName = decodeURIComponent(sharedFileUri).split('/').pop() ?? '';
            const derivedName = rawName.length > 0
                ? rawName
                : (sharedMimeType === 'application/pdf' ? 'dokument.pdf' : 'bild.jpg');
            setFileUri(sharedFileUri);
            setFileMime(sharedMimeType ?? 'application/pdf');
            setFileName(derivedName);
            setTitle(derivedName.replace(/\.[^.]+$/, ''));
        }
    }, [source, sharedFileUri, sharedMimeType]);

    useEffect(() => {
        Promise.all([
            fetchCorrespondentsList(),
            fetchTagsList(),
            fetchStorageLocations(),
        ])
            .then(([c, t, s]) => {
                setCorrespondents(c);
                setTags(t);
                setStoragePaths(s);
            })
            .catch(() => setMasterDataError('Stammdaten konnten nicht geladen werden.'))
            .finally(() => setMasterDataLoading(false));
    }, []);

    const handlePickFile = async () => {
        const result = await DocumentPicker.getDocumentAsync({
            type: '*/*',
            copyToCacheDirectory: true,
        });
        if (result.canceled) return;
        const asset = result.assets[0];
        const mime = asset.mimeType ?? '';
        const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
        if (!allowed.includes(mime) && !mime.startsWith('image/')) {
            setError('Nur PDF- und Bilddateien (JPEG, PNG) sind erlaubt.');
            return;
        }
        setFileUri(asset.uri);
        setFileName(asset.name);
        setFileMime(mime || 'application/pdf');
        setTitle(asset.name.replace(/\.(pdf|jpe?g|png)$/i, ''));
        setError(null);
    };

    const toggleTag = (id: number) => {
        setSelectedTagIds(prev =>
            prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]
        );
    };

    const handleUpload = async () => {
        let uri = fileUri;
        let mime = fileMime;
        let name = fileName;

        if (source === 'scan') {
            setUploading(true);
            setUploadProgress(0);
            setError(null);
            if (cachedPdfUri) {
                uri = cachedPdfUri;
                mime = 'application/pdf';
                name = `scan-${Date.now()}.pdf`;
            } else {
                const scanPages = getScanPages();
                if (scanPages.length === 0) {
                    setUploading(false);
                    setError('Keine gescannten Seiten vorhanden.');
                    return;
                }
                if (scanPages.length === 1 && scanPages[0].mimeType) {
                    const page = scanPages[0];
                    const mimeType = page.mimeType;
                    if (!mimeType) return;
                    const ext = mimeType === 'image/png' ? 'png' : 'jpg';
                    uri = page.uri;
                    mime = mimeType;
                    name = `scan-${Date.now()}.${ext}`;
                } else {
                    try {
                        uri = await pagesToPdf(scanPages);
                        mime = 'application/pdf';
                        name = `scan-${Date.now()}.pdf`;
                        setCachedPdfUri(uri);
                    } catch {
                        setUploading(false);
                        setError('PDF-Erstellung fehlgeschlagen. Bitte erneut versuchen.');
                        return;
                    }
                }
            }
        } else {
            if (!uri || !name) return;
            setUploading(true);
            setUploadProgress(0);
            setError(null);
        }

        let lastError: Error | null = null;

        for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
            if (attempt > 0) {
                await new Promise<void>(r => setTimeout(r, attempt * 1000));
            }
            try {
                await uploadDocument(
                    uri!,
                    name,
                    mime,
                    title || name,
                    correspondentId,
                    selectedTagIds,
                    storagePathId,
                    (pct) => setUploadProgress(pct),
                );
                setUploading(false);
                setUploadSuccess(true);
                clearScanPages();
                return;
            } catch (e) {
                lastError = e instanceof Error ? e : new Error(String(e));
                if (!lastError.message.startsWith('network_error')) break;
            }
        }

        setUploading(false);
        const msg = lastError?.message.startsWith('HTTP')
            ? `Server-Fehler: ${lastError.message}`
            : 'Netzwerkfehler – bitte Verbindung prüfen.';
        setError(msg);
    };

    const handleReset = () => {
        setUploadSuccess(false);
        setFileUri(null);
        setFileName('');
        setTitle('');
        setFileMime('application/pdf');
        setCachedPdfUri(null);
        setUploadProgress(0);
        setError(null);
    };

    const fileReady = source === 'scan'
        ? getScanPages().length > 0
        : fileUri !== null;

    const scanPages = source === 'scan' ? getScanPages() : [];
    const scanPageCount = scanPages.length;
    const isSingleImageScan = scanPageCount === 1 && !!scanPages[0]?.mimeType;

    return (
        <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

                {uploadSuccess ? (
                    <View style={styles.successCard}>
                        <Text style={styles.successIcon}>✓</Text>
                        <Text style={styles.successText}>Dokument erfolgreich hochgeladen.</Text>
                        <TouchableOpacity style={styles.secondaryButton} onPress={handleReset} activeOpacity={0.75}>
                            <Text style={styles.secondaryButtonText}>Weitere Datei hochladen</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.doneButton} onPress={() => router.replace('/(tabs)')} activeOpacity={0.75}>
                            <Text style={styles.uploadButtonText}>Zu den Dokumenten</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <>
                        {source === 'scan' ? (
                            <View style={styles.fileCard}>
                                <Text style={styles.fileCardLabel}>Gescannte Seiten</Text>
                                <Text style={styles.fileCardName}>
                                    {isSingleImageScan
                                        ? '1 Seite wird direkt als Bild übertragen'
                                        : `${scanPageCount} Seite${scanPageCount !== 1 ? 'n' : ''} werden als PDF exportiert`}
                                </Text>
                            </View>
                        ) : (
                            <TouchableOpacity style={styles.pickButton} onPress={handlePickFile} activeOpacity={0.75}>
                                <Text style={styles.pickButtonText}>📎  Datei auswählen</Text>
                            </TouchableOpacity>
                        )}

                        {fileReady && (
                            <>
                                {source !== 'scan' && fileUri && (
                                    <View style={styles.fileCard}>
                                        <Text style={styles.fileCardLabel}>Ausgewählte Datei</Text>
                                        <Text style={styles.fileCardName} numberOfLines={2}>{fileName}</Text>
                                    </View>
                                )}

                                <Text style={styles.fieldLabel}>Dokumenttitel</Text>
                                <TextInput
                                    style={styles.input}
                                    value={title}
                                    onChangeText={setTitle}
                                    placeholder="Titel eingeben…"
                                    placeholderTextColor={PALETTE.placeholder}
                                    editable={!uploading}
                                    returnKeyType="done"
                                />

                                {masterDataLoading ? (
                                    <View style={styles.mdLoading}>
                                        <ActivityIndicator size="small" color={PALETTE.primary} />
                                        <Text style={styles.mdLoadingText}>Stammdaten werden geladen…</Text>
                                    </View>
                                ) : (
                                    <>
                                        {masterDataError && (
                                            <Text style={styles.mdErrorText}>{masterDataError} Upload ist trotzdem möglich.</Text>
                                        )}

                                        {correspondents.length > 0 && (
                                            <>
                                                <Text style={styles.fieldLabel}>Absender (optional)</Text>
                                                <View style={styles.chipRow}>
                                                    <TouchableOpacity
                                                        style={[styles.chip, correspondentId === null && styles.chipSelected]}
                                                        onPress={() => setCorrespondentId(null)}
                                                    >
                                                        <Text style={[styles.chipText, correspondentId === null && styles.chipTextSelected]}>
                                                            Kein Absender
                                                        </Text>
                                                    </TouchableOpacity>
                                                    {correspondents.map(c => (
                                                        <TouchableOpacity
                                                            key={c.id}
                                                            style={[styles.chip, correspondentId === c.id && styles.chipSelected]}
                                                            onPress={() => setCorrespondentId(correspondentId === c.id ? null : c.id)}
                                                        >
                                                            <Text style={[styles.chipText, correspondentId === c.id && styles.chipTextSelected]}>
                                                                {c.name}
                                                            </Text>
                                                        </TouchableOpacity>
                                                    ))}
                                                </View>
                                            </>
                                        )}

                                        {tags.length > 0 && (
                                            <>
                                                <Text style={styles.fieldLabel}>Tags (optional, Mehrfachauswahl)</Text>
                                                <View style={styles.chipRow}>
                                                    {tags.map(t => {
                                                        const selected = selectedTagIds.includes(t.id);
                                                        return (
                                                            <TouchableOpacity
                                                                key={t.id}
                                                                style={[styles.chip, selected && styles.chipSelected]}
                                                                onPress={() => toggleTag(t.id)}
                                                            >
                                                                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                                                                    #{t.name}
                                                                </Text>
                                                            </TouchableOpacity>
                                                        );
                                                    })}
                                                </View>
                                            </>
                                        )}

                                        {storagePaths.length > 0 && (
                                            <>
                                                <Text style={styles.fieldLabel}>Speicherort (optional)</Text>
                                                <View style={styles.chipRow}>
                                                    <TouchableOpacity
                                                        style={[styles.chip, storagePathId === null && styles.chipSelected]}
                                                        onPress={() => setStoragePathId(null)}
                                                    >
                                                        <Text style={[styles.chipText, storagePathId === null && styles.chipTextSelected]}>
                                                            Standard
                                                        </Text>
                                                    </TouchableOpacity>
                                                    {storagePaths.map(s => (
                                                        <TouchableOpacity
                                                            key={s.id}
                                                            style={[styles.chip, storagePathId === s.id && styles.chipSelected]}
                                                            onPress={() => setStoragePathId(storagePathId === s.id ? null : s.id)}
                                                        >
                                                            <Text style={[styles.chipText, storagePathId === s.id && styles.chipTextSelected]}>
                                                                {s.name}
                                                            </Text>
                                                        </TouchableOpacity>
                                                    ))}
                                                </View>
                                            </>
                                        )}
                                    </>
                                )}

                                {uploading && (
                                    <>
                                        <View style={styles.progressBarTrack}>
                                            <View style={[styles.progressBarFill, { width: `${uploadProgress}%` as `${number}%` }]} />
                                        </View>
                                        <Text style={styles.progressText}>{uploadProgress} %</Text>
                                    </>
                                )}

                                {error && (
                                    <>
                                        <Text style={styles.errorText}>{error}</Text>
                                        <TouchableOpacity
                                            style={styles.retryButton}
                                            onPress={handleUpload}
                                            activeOpacity={0.75}
                                        >
                                            <Text style={styles.retryButtonText}>Erneut versuchen</Text>
                                        </TouchableOpacity>
                                    </>
                                )}

                                {!error && (
                                    <TouchableOpacity
                                        style={[styles.uploadButton, uploading && styles.uploadButtonDisabled]}
                                        onPress={handleUpload}
                                        disabled={uploading}
                                        activeOpacity={0.75}
                                    >
                                        {uploading
                                            ? <ActivityIndicator size="small" color="#ffffff" />
                                            : <Text style={styles.uploadButtonText}>Hochladen</Text>
                                        }
                                    </TouchableOpacity>
                                )}
                            </>
                        )}
                    </>
                )}

            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: PALETTE.bg },
    content: { padding: 20 },

    pickButton: {
        backgroundColor: PALETTE.surface, borderRadius: 12, paddingVertical: 48,
        alignItems: 'center', borderWidth: 2, borderColor: PALETTE.border, borderStyle: 'dashed',
    },
    pickButtonText: { fontSize: 16, color: PALETTE.primaryText, fontWeight: '600' },

    fileCard: {
        marginTop: 20, backgroundColor: PALETTE.primarySoft, borderRadius: 10,
        padding: 14, borderLeftWidth: 4, borderLeftColor: PALETTE.primary,
    },
    fileCardLabel: {
        fontSize: 11, color: PALETTE.primaryText, fontWeight: '600',
        textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 4,
    },
    fileCardName: { fontSize: 14, color: PALETTE.textMain, fontWeight: '500' },

    fieldLabel: {
        fontSize: 12, color: PALETTE.textMuted, fontWeight: '600',
        textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 20, marginBottom: 8,
    },
    input: {
        backgroundColor: PALETTE.surface, borderRadius: 8, paddingHorizontal: 14,
        paddingVertical: 11, fontSize: 15, color: PALETTE.textMain,
        borderWidth: 1, borderColor: PALETTE.border,
    },

    mdLoading: { flexDirection: 'row', alignItems: 'center', marginTop: 20, gap: 10 },
    mdLoadingText: { fontSize: 14, color: PALETTE.textMuted },
    mdErrorText: { marginTop: 12, fontSize: 13, color: PALETTE.warning },

    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
        paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20,
        backgroundColor: PALETTE.surface, borderWidth: 1, borderColor: PALETTE.border,
    },
    chipSelected: { backgroundColor: PALETTE.primary, borderColor: PALETTE.primary },
    chipText: { fontSize: 13, color: PALETTE.textMain, fontWeight: '500' },
    chipTextSelected: { color: '#ffffff', fontWeight: '600' },

    progressBarTrack: {
        height: 6, backgroundColor: PALETTE.border, borderRadius: 3,
        marginTop: 16, overflow: 'hidden',
    },
    progressBarFill: { height: 6, backgroundColor: PALETTE.primary, borderRadius: 3 },
    progressText: { fontSize: 12, color: PALETTE.textMuted, textAlign: 'center', marginTop: 4 },

    errorText: { marginTop: 12, fontSize: 14, color: PALETTE.error },
    retryButton: {
        marginTop: 12, backgroundColor: PALETTE.errorSoft, borderRadius: 10,
        paddingVertical: 12, alignItems: 'center',
        borderWidth: 1, borderColor: PALETTE.errorBorder,
    },
    retryButtonText: { color: PALETTE.error, fontSize: 14, fontWeight: '600' },

    uploadButton: {
        marginTop: 24, backgroundColor: PALETTE.primary, borderRadius: 10,
        paddingVertical: 14, alignItems: 'center',
    },
    uploadButtonDisabled: { backgroundColor: PALETTE.disabled },
    uploadButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },

    successCard: {
        marginTop: 40, alignItems: 'center', gap: 16,
    },
    successIcon: { fontSize: 48, color: PALETTE.success },
    successText: { fontSize: 16, color: PALETTE.textMain, fontWeight: '600', textAlign: 'center' },
    secondaryButton: {
        width: '100%', backgroundColor: PALETTE.primarySoft, borderRadius: 10,
        paddingVertical: 13, alignItems: 'center',
    },
    secondaryButtonText: { color: PALETTE.primaryText, fontSize: 15, fontWeight: '600' },
    doneButton: {
        width: '100%', backgroundColor: PALETTE.primary, borderRadius: 10,
        paddingVertical: 14, paddingHorizontal: 20, alignItems: 'center',
    },
});