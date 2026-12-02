import React from 'react';
import {
    StyleSheet, View, Text, Image, ScrollView,
    TouchableOpacity,
} from 'react-native';
import { ScanPage } from '../src/types/scan';

const PALETTE = {
    bg: '#f3f1ec',
    surface: '#ffffff',
    surfaceSoft: '#f7f5f0',
    border: '#e5e2dc',
    primary: '#1f6f78',
    primarySoft: '#e3f0ee',
    primaryText: '#165259',
    sageSoft: '#e8f0e6',
    textMain: '#1f292b',
    textMuted: '#647072',
    error: '#c92a2a',
    errorSoft: '#fff5f5',
    errorBorder: '#ffc9c9',
    disabled: '#adb5bd',
};

interface ScanPageListProps {
    pages: ScanPage[];
    onMove: (fromIndex: number, direction: 'up' | 'down') => void;
    onDelete: (id: string) => void;
    onEdit: (page: ScanPage) => void;
    onAddPage: () => void;
    onContinue: () => void;
}

export default function ScanPageList({
                                         pages,
                                         onMove,
                                         onDelete,
                                         onEdit,
                                         onAddPage,
                                         onContinue,
                                     }: ScanPageListProps) {
    return (
        <View style={styles.container}>
            <ScrollView contentContainerStyle={styles.list}>
                {pages.map((page, index) => (
                    <View key={page.id} style={styles.card}>
                        <Image source={{ uri: page.uri }} style={styles.thumbnail} resizeMode="cover" />

                        <View style={styles.cardMeta}>
                            <Text style={styles.pageNumber}>Seite {index + 1}</Text>
                            {page.filter !== 'color' && (
                                <Text style={styles.filterBadge}>
                                    {page.filter === 'grayscale' ? 'Graustufen' : 'S/W'}
                                </Text>
                            )}
                        </View>

                        <View style={styles.cardActions}>
                            <TouchableOpacity
                                style={[styles.iconButton, index === 0 && styles.iconButtonDisabled]}
                                onPress={() => onMove(index, 'up')}
                                disabled={index === 0}
                                activeOpacity={0.6}
                            >
                                <Text style={[styles.iconButtonText, index === 0 && styles.iconButtonTextDisabled]}>▲</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.iconButton, index === pages.length - 1 && styles.iconButtonDisabled]}
                                onPress={() => onMove(index, 'down')}
                                disabled={index === pages.length - 1}
                                activeOpacity={0.6}
                            >
                                <Text style={[styles.iconButtonText, index === pages.length - 1 && styles.iconButtonTextDisabled]}>▼</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.iconButton}
                                onPress={() => onEdit(page)}
                                activeOpacity={0.6}
                            >
                                <Text style={styles.iconButtonText}>✎</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[
                                    styles.iconButton,
                                    styles.deleteButton,
                                    pages.length === 1 && styles.deleteButtonDisabled,
                                ]}
                                onPress={() => onDelete(page.id)}
                                disabled={pages.length === 1}
                                activeOpacity={0.6}
                            >
                                <Text style={[
                                    styles.iconButtonText,
                                    styles.deleteButtonText,
                                    pages.length === 1 && styles.iconButtonTextDisabled,
                                ]}>
                                    ✕
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                ))}
            </ScrollView>

            <View style={styles.footer}>
                <TouchableOpacity style={styles.addButton} onPress={onAddPage} activeOpacity={0.7}>
                    <Text style={styles.addButtonText}>+ Seite hinzufügen</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.continueButton, pages.length === 0 && styles.continueButtonDisabled]}
                    onPress={onContinue}
                    disabled={pages.length === 0}
                    activeOpacity={0.7}
                >
                    <Text style={styles.continueButtonText}>Weiter →</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: PALETTE.bg },
    list: { padding: 16, gap: 12, paddingBottom: 12 },

    card: {
        backgroundColor: PALETTE.surface,
        borderRadius: 12,
        padding: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderWidth: 1,
        borderColor: PALETTE.border,
        shadowColor: PALETTE.textMain,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 6,
        elevation: 2,
    },
    thumbnail: {
        width: 72,
        height: 96,
        borderRadius: 8,
        backgroundColor: PALETTE.sageSoft,
        borderWidth: 1,
        borderColor: PALETTE.border,
    },
    cardMeta: { flex: 1, gap: 6 },
    pageNumber: { fontSize: 14, fontWeight: '600', color: PALETTE.textMain },
    filterBadge: {
        fontSize: 11,
        color: PALETTE.primaryText,
        backgroundColor: PALETTE.primarySoft,
        borderWidth: 1,
        borderColor: PALETTE.border,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
        alignSelf: 'flex-start',
        fontWeight: '600',
    },
    cardActions: { flexDirection: 'column', gap: 5 },
    iconButton: {
        width: 32,
        height: 32,
        borderRadius: 8,
        backgroundColor: PALETTE.surfaceSoft,
        borderWidth: 1,
        borderColor: PALETTE.border,
        justifyContent: 'center',
        alignItems: 'center',
    },
    iconButtonDisabled: {
        backgroundColor: PALETTE.bg,
        opacity: 0.45,
    },
    iconButtonText: { fontSize: 14, color: PALETTE.textMain, fontWeight: '500' },
    iconButtonTextDisabled: { color: PALETTE.disabled },
    deleteButton: {
        backgroundColor: PALETTE.errorSoft,
        borderColor: PALETTE.errorBorder,
    },
    deleteButtonDisabled: {
        backgroundColor: PALETTE.bg,
        borderColor: PALETTE.border,
        opacity: 0.45,
    },
    deleteButtonText: { color: PALETTE.error },

    footer: {
        flexDirection: 'row',
        gap: 12,
        padding: 16,
        backgroundColor: PALETTE.surface,
        borderTopWidth: 1,
        borderTopColor: PALETTE.border,
    },
    addButton: {
        flex: 1,
        backgroundColor: PALETTE.surfaceSoft,
        borderRadius: 10,
        paddingVertical: 13,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: PALETTE.border,
    },
    addButtonText: { fontSize: 14, color: PALETTE.primaryText, fontWeight: '600' },
    continueButton: {
        flex: 1,
        backgroundColor: PALETTE.primary,
        borderRadius: 10,
        paddingVertical: 13,
        alignItems: 'center',
    },
    continueButtonDisabled: { backgroundColor: PALETTE.disabled },
    continueButtonText: { fontSize: 14, color: '#ffffff', fontWeight: '600' },
});