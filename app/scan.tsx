import React, { useState } from 'react';
import {
    StyleSheet, View, Text, TouchableOpacity,
    ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import DocumentScanner, { ScanDocumentResponseStatus } from 'react-native-document-scanner-plugin';
import * as ImagePicker from 'expo-image-picker';
import ScanPageList from '../components/ScanPageList';
import ImageEditor from '../components/ImageEditor';
import { ScanPage } from '../src/types/scan';
import { setScanPages } from '../src/stores/scanStore';

type ScanStep = 'REVIEW' | 'EDIT';

const PALETTE = {
    bg: '#f3f1ec',
    surface: '#ffffff',
    border: '#e5e2dc',
    primary: '#1f6f78',
    primarySoft: '#e3f0ee',
    primaryText: '#165259',
    textMain: '#1f292b',
    textMuted: '#647072',
};

export default function ScanScreen() {
    const router = useRouter();
    const [pages, setPages] = useState<ScanPage[]>([]);
    const [step, setStep] = useState<ScanStep>('REVIEW');
    const [editingPage, setEditingPage] = useState<ScanPage | null>(null);
    const [scanning, setScanning] = useState(false);

    const handleScanPage = async () => {
        if (scanning) return;
        setScanning(true);
        try {
            const response = await DocumentScanner.scanDocument({
                maxNumDocuments: 1,
                croppedImageQuality: 85,
            });
            if (
                response.status === ScanDocumentResponseStatus.Cancel ||
                !response.scannedImages ||
                response.scannedImages.length === 0
            ) {
                return;
            }
            const newPage: ScanPage = {
                id: Date.now().toString(),
                uri: response.scannedImages[0],
                filter: 'color',
            };
            setPages(prev => [...prev, newPage]);
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : '';
            if (msg.toLowerCase().includes('permission')) {
                Alert.alert(
                    'Kamera nicht verfügbar',
                    'Bitte Kamerazugriff in den Einstellungen erlauben.',
                    [{ text: 'OK' }]
                );
            } else {
                Alert.alert('Scan fehlgeschlagen', 'Bitte erneut versuchen.');
            }
        } finally {
            setScanning(false);
        }
    };

    const handleGalleryImport = async () => {
        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsMultipleSelection: true,
                quality: 0.85,
            });
            if (result.canceled) return;
            const newPages: ScanPage[] = result.assets.map((asset) => ({
                id: Date.now().toString() + Math.random().toString(36).slice(2),
                uri: asset.uri,
                filter: 'color' as const,
                mimeType: asset.mimeType ?? 'image/jpeg',
            }));
            setPages(prev => [...prev, ...newPages]);
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : '';
            if (msg.toLowerCase().includes('permission')) {
                Alert.alert(
                    'Fotozugriff nicht erlaubt',
                    'Bitte Fotozugriff in den Einstellungen erlauben.',
                    [{ text: 'OK' }]
                );
            }
        }
    };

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

    const handleContinue = () => {
        if (pages.length === 0) return;
        setScanPages(pages);
        router.push('/upload?source=scan');
    };

    if (step === 'EDIT' && editingPage) {
        return (
            <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
                <ImageEditor
                    page={editingPage}
                    onSave={(updated) => {
                        setPages(prev => prev.map(p => p.id === updated.id ? updated : p));
                        setEditingPage(null);
                        setStep('REVIEW');
                    }}
                    onCancel={() => {
                        setEditingPage(null);
                        setStep('REVIEW');
                    }}
                />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
            {pages.length === 0 ? (
                <View style={styles.emptyState}>
                    {scanning ? (
                        <ActivityIndicator size="large" color={PALETTE.primary} />
                    ) : (
                        <>
                            <Text style={styles.emptyTitle}>Dokument scannen</Text>
                            <Text style={styles.emptySubtitle}>
                                Scanne dein Dokument oder importiere ein Bild aus der Galerie.
                            </Text>
                            <TouchableOpacity style={styles.scanButton} onPress={handleScanPage} activeOpacity={0.75}>
                                <Text style={styles.scanButtonText}>📷  Jetzt scannen</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.galleryButton} onPress={handleGalleryImport} activeOpacity={0.75}>
                                <Text style={styles.galleryButtonText}>🖼  Aus Galerie importieren</Text>
                            </TouchableOpacity>
                        </>
                    )}
                </View>
            ) : (
                <View style={styles.reviewContainer}>
                    <View style={styles.reviewHeader}>
                        <Text style={styles.reviewTitle}>{pages.length} Seite{pages.length !== 1 ? 'n' : ''}</Text>
                        <TouchableOpacity onPress={handleGalleryImport} activeOpacity={0.75}>
                            <Text style={styles.galleryLink}>Aus Galerie</Text>
                        </TouchableOpacity>
                    </View>
                    <ScanPageList
                        pages={pages}
                        onMove={handleMove}
                        onDelete={handleDelete}
                        onEdit={(page) => {
                            setEditingPage(page);
                            setStep('EDIT');
                        }}
                        onAddPage={handleScanPage}
                        onContinue={handleContinue}
                    />
                </View>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: PALETTE.bg },

    emptyState: {
        flex: 1, justifyContent: 'center', alignItems: 'center',
        paddingHorizontal: 32, gap: 16,
    },
    emptyTitle: { fontSize: 22, fontWeight: '700', color: PALETTE.textMain, textAlign: 'center' },
    emptySubtitle: { fontSize: 15, color: PALETTE.textMuted, textAlign: 'center', lineHeight: 22 },
    scanButton: {
        width: '100%', backgroundColor: PALETTE.primary, borderRadius: 12,
        paddingVertical: 16, alignItems: 'center', marginTop: 8,
    },
    scanButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
    galleryButton: {
        width: '100%', backgroundColor: PALETTE.surface, borderRadius: 12,
        paddingVertical: 16, alignItems: 'center',
        borderWidth: 1, borderColor: PALETTE.border,
    },
    galleryButtonText: { color: PALETTE.primaryText, fontSize: 16, fontWeight: '600' },

    reviewContainer: { flex: 1 },
    reviewHeader: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        paddingHorizontal: 16, paddingVertical: 12,
        backgroundColor: PALETTE.surface, borderBottomWidth: 1, borderBottomColor: PALETTE.border,
    },
    reviewTitle: { fontSize: 16, fontWeight: '700', color: PALETTE.textMain },
    galleryLink: { fontSize: 14, color: PALETTE.primaryText, fontWeight: '600' },
});