import React, { useState } from 'react';
import {
    StyleSheet, View, Text, Image, TouchableOpacity,
    ActivityIndicator, ScrollView, Alert,
} from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import { Grayscale, ColorMatrix, grayscale, contrast, concatColorMatrices } from 'react-native-color-matrix-image-filters';
import { ScanFilter, ScanPage } from '../src/types/scan';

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
    disabled: '#adb5bd',
};

interface ImageEditorProps {
    page: ScanPage;
    onSave: (updated: ScanPage) => void;
    onCancel: () => void;
}

export default function ImageEditor({ page, onSave, onCancel }: ImageEditorProps) {
    const [currentUri, setCurrentUri] = useState(page.uri);
    const [filter, setFilter] = useState<ScanFilter>(page.filter);
    const [processing, setProcessing] = useState(false);

    const handleRotate = async (deg: 90 | -90) => {
        if (processing) return;
        setProcessing(true);
        try {
            const result = await ImageManipulator.manipulateAsync(
                currentUri,
                [{ rotate: deg }],
                { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG }
            );
            setCurrentUri(result.uri);
        } catch {
            Alert.alert('Fehler', 'Drehen fehlgeschlagen.');
        } finally {
            setProcessing(false);
        }
    };

    const handleCropSquare = async () => {
        if (processing) return;
        setProcessing(true);
        try {
            const info = await ImageManipulator.manipulateAsync(currentUri, [], {});
            const { width, height } = info;
            const side = Math.min(width, height);
            const originX = (width - side) / 2;
            const originY = (height - side) / 2;
            const result = await ImageManipulator.manipulateAsync(
                currentUri,
                [{ crop: { originX, originY, width: side, height: side } }],
                { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG }
            );
            setCurrentUri(result.uri);
        } catch {
            Alert.alert('Fehler', 'Zuschneiden fehlgeschlagen.');
        } finally {
            setProcessing(false);
        }
    };

    const handleSave = () => {
        onSave({ ...page, uri: currentUri, filter });
    };

    const renderPreview = () => {
        const imgEl = (
            <Image
                source={{ uri: currentUri }}
                style={styles.previewImage}
                resizeMode="contain"
            />
        );
        if (filter === 'grayscale') {
            return (
                <Grayscale>
                    {imgEl}
                </Grayscale>
            );
        }
        if (filter === 'blackAndWhite') {
            return (
                <ColorMatrix matrix={concatColorMatrices(grayscale(), contrast(10))}>
                    {imgEl}
                </ColorMatrix>
            );
        }
        return imgEl;
    };

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
            {/* Preview */}
            <View style={styles.previewContainer}>
                {processing && (
                    <View style={styles.processingOverlay}>
                        <ActivityIndicator size="large" color={PALETTE.primary} />
                    </View>
                )}
                {renderPreview()}
            </View>

            {/* Filter chips */}
            <Text style={styles.sectionLabel}>Filter</Text>
            <View style={styles.chipRow}>
                {(['color', 'grayscale', 'blackAndWhite'] as ScanFilter[]).map((f) => {
                    const selected = filter === f;
                    return (
                        <TouchableOpacity
                            key={f}
                            style={[styles.chip, selected && styles.chipSelected]}
                            onPress={() => setFilter(f)}
                            activeOpacity={0.7}
                        >
                            <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                                {f === 'color' ? 'Farbe' : f === 'grayscale' ? 'Graustufen' : 'S/W'}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* Rotate & crop */}
            <Text style={styles.sectionLabel}>Bearbeiten</Text>
            <View style={styles.editRow}>
                <TouchableOpacity
                    style={[styles.editButton, processing && styles.editButtonDisabled]}
                    onPress={() => handleRotate(-90)}
                    disabled={processing}
                    activeOpacity={0.7}
                >
                    <Text style={styles.editButtonText}>◁ 90°</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.editButton, processing && styles.editButtonDisabled]}
                    onPress={() => handleRotate(90)}
                    disabled={processing}
                    activeOpacity={0.7}
                >
                    <Text style={styles.editButtonText}>90° ▷</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.editButton, processing && styles.editButtonDisabled]}
                    onPress={handleCropSquare}
                    disabled={processing}
                    activeOpacity={0.7}
                >
                    <Text style={styles.editButtonText}>□ Quadrat</Text>
                </TouchableOpacity>
            </View>

            {/* Action buttons */}
            <View style={styles.actionRow}>
                <TouchableOpacity style={styles.cancelButton} onPress={onCancel} activeOpacity={0.7}>
                    <Text style={styles.cancelButtonText}>Abbrechen</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.saveButton, processing && styles.saveButtonDisabled]}
                    onPress={handleSave}
                    disabled={processing}
                    activeOpacity={0.7}
                >
                    <Text style={styles.saveButtonText}>Speichern</Text>
                </TouchableOpacity>
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: PALETTE.bg },
    content: { padding: 16, gap: 12 },

    previewContainer: {
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        height: 320,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
        position: 'relative',
        borderWidth: 1,
        borderColor: PALETTE.border,
    },
    previewImage: { width: '100%', height: '100%' },
    processingOverlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(243, 241, 236, 0.72)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1,
    },

    sectionLabel: {
        fontSize: 12,
        color: PALETTE.textMuted,
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginTop: 8,
    },
    chipRow: { flexDirection: 'row', gap: 8 },
    chip: {
        paddingHorizontal: 13,
        paddingVertical: 6,
        borderRadius: 18,
        backgroundColor: PALETTE.surfaceSoft,
        borderWidth: 1,
        borderColor: PALETTE.border,
    },
    chipSelected: {
        backgroundColor: PALETTE.primary,
        borderColor: PALETTE.primary,
    },
    chipText: {
        fontSize: 13,
        color: PALETTE.textMain,
        fontWeight: '500',
    },
    chipTextSelected: {
        color: '#ffffff',
        fontWeight: '600',
    },

    editRow: {
        flexDirection: 'row',
        gap: 8,
    },
    editButton: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 10,
        backgroundColor: PALETTE.surfaceSoft,
        borderWidth: 1,
        borderColor: PALETTE.border,
        alignItems: 'center',
    },
    editButtonDisabled: {
        opacity: 0.4,
    },
    editButtonText: {
        fontSize: 13,
        fontWeight: '600',
        color: PALETTE.textMain,
    },

    actionRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 4,
    },
    cancelButton: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 12,
        backgroundColor: PALETTE.surfaceSoft,
        borderWidth: 1,
        borderColor: PALETTE.border,
        alignItems: 'center',
    },
    cancelButtonText: {
        fontSize: 15,
        fontWeight: '600',
        color: PALETTE.textMuted,
    },
    saveButton: {
        flex: 2,
        paddingVertical: 12,
        borderRadius: 12,
        backgroundColor: PALETTE.primary,
        alignItems: 'center',
    },
    saveButtonDisabled: {
        opacity: 0.5,
    },
    saveButtonText: {
        fontSize: 15,
        fontWeight: '700',
        color: '#ffffff',
    },
});