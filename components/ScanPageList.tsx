import React from 'react';
import {
    StyleSheet, View, Text, Image, ScrollView,
    TouchableOpacity,
} from 'react-native';
import { ScanPage } from '../src/types/scan';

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
                                style={[styles.iconButton, styles.deleteButton, pages.length === 1 && styles.iconButtonDisabled]}
                                onPress={() => onDelete(page.id)}
                                disabled={pages.length === 1}
                                activeOpacity={0.6}
                            >
                                <Text style={[styles.iconButtonText, styles.deleteButtonText, pages.length === 1 && styles.iconButtonTextDisabled]}>✕</Text>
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
    container: { flex: 1, backgroundColor: '#f4f6f8' },
    list: { padding: 16, gap: 12, paddingBottom: 8 },

    card: {
        backgroundColor: '#ffffff',
        borderRadius: 12,
        padding: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
        elevation: 2,
    },
    thumbnail: { width: 72, height: 96, borderRadius: 6, backgroundColor: '#dee2e6' },
    cardMeta: { flex: 1, gap: 4 },
    pageNumber: { fontSize: 14, fontWeight: '600', color: '#212529' },
    filterBadge: {
        fontSize: 11, color: '#1971c2', backgroundColor: '#e7f5ff',
        paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
        alignSelf: 'flex-start', fontWeight: '600',
    },
    cardActions: { flexDirection: 'column', gap: 4 },
    iconButton: {
        width: 32, height: 32, borderRadius: 8,
        backgroundColor: '#f1f3f5', justifyContent: 'center', alignItems: 'center',
    },
    iconButtonDisabled: { backgroundColor: '#f8f9fa', opacity: 0.4 },
    iconButtonText: { fontSize: 14, color: '#495057' },
    iconButtonTextDisabled: { color: '#adb5bd' },
    deleteButton: { backgroundColor: '#fff5f5' },
    deleteButtonText: { color: '#fa5252' },

    footer: {
        flexDirection: 'row', gap: 12, padding: 16,
        backgroundColor: '#ffffff', borderTopWidth: 1, borderTopColor: '#dee2e6',
    },
    addButton: {
        flex: 1, backgroundColor: '#f1f3f5', borderRadius: 10,
        paddingVertical: 13, alignItems: 'center',
        borderWidth: 1, borderColor: '#dee2e6',
    },
    addButtonText: { fontSize: 14, color: '#228be6', fontWeight: '600' },
    continueButton: {
        flex: 1, backgroundColor: '#228be6', borderRadius: 10,
        paddingVertical: 13, alignItems: 'center',
    },
    continueButtonDisabled: { backgroundColor: '#adb5bd' },
    continueButtonText: { fontSize: 14, color: '#ffffff', fontWeight: '600' },
});
