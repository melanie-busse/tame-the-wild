import React, { useState, useCallback } from 'react';
import {
    StyleSheet,
    Text,
    View,
    FlatList,
    TouchableOpacity,
    TextInput,
    ListRenderItem,
    Image,
    ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useFocusEffect } from 'expo-router';
import { Document, fetchPaperlessDocuments } from '../../src/services/api';

const PALETTE = {
    bg: '#f3f1ec',
    surface: '#ffffff',
    surfaceSoft: '#f7f5f0',
    border: '#e5e2dc',
    primary: '#1f6f78',
    primarySoft: '#e3f0ee',
    primaryText: '#165259',
    sageSoft: '#e8f0e6',
    sageText: '#356844',
    textMain: '#1f292b',
    textMuted: '#647072',
    placeholder: '#8f9a9c',
};

export default function HomeScreen() {
    const router = useRouter();
    const [documents, setDocuments] = useState<Document[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

    useFocusEffect(
        useCallback(() => {
            let active = true;
            setLoading(true);
            fetchPaperlessDocuments()
                .then(docs => {
                    if (active) setDocuments(docs);
                })
                .catch(() => {/* non-fatal */})
                .finally(() => {
                    if (active) setLoading(false);
                });
            return () => {
                active = false;
            };
        }, [])
    );

    const allTags = Array.from(new Set(documents.flatMap(doc => doc.tags)));
    const categories = ['Alle', ...allTags];

    const filteredDocuments = documents.filter(doc => {
        const q = searchQuery.toLowerCase();
        const matchesSearch =
            doc.title.toLowerCase().includes(q) ||
            doc.correspondent.toLowerCase().includes(q) ||
            doc.tags.some(tag => tag.toLowerCase().includes(q));

        const matchesCategory =
            selectedCategory && selectedCategory !== 'Alle'
                ? doc.tags.some(tag => tag.toLowerCase() === selectedCategory.toLowerCase())
                : true;

        return matchesSearch && matchesCategory;
    });

    const renderDocumentItem: ListRenderItem<Document> = ({ item }) => {
        const isImageDoc =
            item.mime_type?.startsWith('image/') ||
            ['jpg', 'jpeg', 'png', 'webp'].includes(item.document_type.toLowerCase());

        return (
            <TouchableOpacity
                style={styles.card}
                onPress={() => router.push(`/document/${item.id}`)}
                activeOpacity={0.75}
            >
                <View style={styles.cardHeader}>
                    <Text style={styles.title} numberOfLines={1}>
                        {item.title}
                    </Text>
                    <Text
                        style={[styles.typeTag, isImageDoc ? styles.typeTagImage : styles.typeTagPdf]}
                        numberOfLines={1}
                    >
                        {item.document_type}
                    </Text>
                </View>

                <View style={styles.metaContainer}>
                    <Text style={styles.subtext} numberOfLines={1}>
                        🏢 {item.correspondent}
                    </Text>
                    <Text style={styles.subtext}>📅 {item.created}</Text>
                </View>

                {item.tags.length > 0 && (
                    <View style={styles.tagContainer}>
                        {item.tags.map((tag, index) => (
                            <View key={`${item.id}-${tag}-${index}`} style={styles.tagPill}>
                                <Text style={styles.tagText}>#{tag}</Text>
                            </View>
                        ))}
                    </View>
                )}
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
            <StatusBar style="dark" />

            {/* Header mit Westie-Logo links */}
            <View style={styles.headerContainer}>
                <View style={styles.headerTopRow}>
                    <View style={styles.headerLeftGroup}>
                        <View style={styles.logoBadge}>
                            <Image
                                source={require('../../assets/images/westie-logo.png')}
                                style={styles.logoImage}
                            />
                        </View>
                        <Text style={styles.headerTitle} numberOfLines={1}>
                            TameTheWild
                        </Text>
                    </View>

                    <View style={styles.headerButtons}>
                        <TouchableOpacity
                            style={styles.scanButton}
                            onPress={() => router.push('/scan')}
                            activeOpacity={0.75}
                        >
                            <Text style={styles.scanButtonText} numberOfLines={1}>
                                📷 Scannen
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.uploadButton}
                            onPress={() => router.push('/upload')}
                            activeOpacity={0.75}
                        >
                            <Text style={styles.uploadButtonText} numberOfLines={1}>
                                + Hochladen
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>

                <Text style={styles.headerSubtitle}>
                    {loading
                        ? 'Lade Dokumente vom Server…'
                        : `${documents.length} Dokumente vom Server geladen`}
                </Text>
            </View>

            {/* Suchleiste */}
            <View style={styles.searchContainer}>
                <View style={styles.searchBox}>
                    <Text style={styles.searchIcon}>🔍</Text>
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Suche nach Titel, Absender, Tags…"
                        placeholderTextColor={PALETTE.placeholder}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        returnKeyType="search"
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity
                            onPress={() => setSearchQuery('')}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                            <Text style={styles.clearButtonText}>✕</Text>
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {/* Horizontal scrollbare Tag-Chips */}
            <View style={styles.filterContainer}>
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipScrollContent}
                    keyboardShouldPersistTaps="handled"
                >
                    {categories.map(item => {
                        const isSelected =
                            selectedCategory === item || (item === 'Alle' && !selectedCategory);
                        return (
                            <TouchableOpacity
                                key={item}
                                style={[styles.chip, isSelected && styles.chipSelected]}
                                onPress={() => setSelectedCategory(item)}
                                activeOpacity={0.75}
                            >
                                <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                                    {item === 'Alle' ? 'Alle' : `#${item}`}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>
            </View>

            {/* Dokumentenliste */}
            <FlatList
                data={filteredDocuments}
                renderItem={renderDocumentItem}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.listContainer}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={
                    <Text style={styles.emptyText}>
                        {loading
                            ? 'Verbindung zu Paperless wird aufgebaut…'
                            : 'Keine passenden Dokumente gefunden.'}
                    </Text>
                }
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: PALETTE.bg,
    },

    headerContainer: {
        paddingHorizontal: 16,
        paddingTop: 14,
        paddingBottom: 10,
        backgroundColor: PALETTE.surface,
    },
    headerTopRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8,
    },
    headerLeftGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        flexShrink: 1,
    },
    logoBadge: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: PALETTE.primarySoft,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: PALETTE.border,
    },
    logoImage: {
        width: '100%',
        height: '100%',
        resizeMode: 'cover',
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: PALETTE.textMain,
        flexShrink: 1,
    },
    headerSubtitle: {
        fontSize: 12,
        color: PALETTE.textMuted,
        marginTop: 3,
        marginLeft: 46,
    },
    headerButtons: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        flexShrink: 0,
    },
    scanButton: {
        backgroundColor: PALETTE.primarySoft,
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 7,
    },
    scanButtonText: {
        color: PALETTE.primaryText,
        fontSize: 13,
        fontWeight: '600',
    },
    uploadButton: {
        backgroundColor: PALETTE.primary,
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 7,
    },
    uploadButtonText: {
        color: '#ffffff',
        fontSize: 13,
        fontWeight: '600',
    },

    searchContainer: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        backgroundColor: PALETTE.surface,
    },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: PALETTE.surfaceSoft,
        borderWidth: 1,
        borderColor: PALETTE.border,
        borderRadius: 10,
        paddingHorizontal: 12,
        gap: 8,
    },
    searchIcon: {
        fontSize: 14,
    },
    searchInput: {
        flex: 1,
        paddingVertical: 9,
        fontSize: 14,
        color: PALETTE.textMain,
    },
    clearButtonText: {
        fontSize: 14,
        color: PALETTE.textMuted,
        fontWeight: '600',
        paddingHorizontal: 4,
    },

    filterContainer: {
        backgroundColor: PALETTE.surface,
        paddingTop: 4,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: PALETTE.border,
    },
    chipScrollContent: {
        paddingHorizontal: 16,
        gap: 8,
    },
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

    listContainer: {
        padding: 16,
        paddingBottom: 24,
    },
    card: {
        backgroundColor: PALETTE.surface,
        padding: 15,
        borderRadius: 14,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: PALETTE.border,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
        gap: 8,
    },
    title: {
        fontSize: 16,
        fontWeight: '600',
        color: PALETTE.textMain,
        flex: 1,
    },
    typeTag: {
        fontSize: 11,
        fontWeight: '600',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
        textTransform: 'lowercase',
    },
    typeTagPdf: {
        backgroundColor: PALETTE.primarySoft,
        color: PALETTE.primaryText,
    },
    typeTagImage: {
        backgroundColor: PALETTE.sageSoft,
        color: PALETTE.sageText,
    },
    metaContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8,
    },
    subtext: {
        fontSize: 13,
        color: PALETTE.textMuted,
        flexShrink: 1,
    },
    tagContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        marginTop: 10,
    },
    tagPill: {
        backgroundColor: PALETTE.surfaceSoft,
        borderWidth: 1,
        borderColor: PALETTE.border,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 10,
    },
    tagText: {
        color: PALETTE.textMuted,
        fontSize: 11,
        fontWeight: '500',
    },
    emptyText: {
        textAlign: 'center',
        color: PALETTE.textMuted,
        marginTop: 40,
        fontSize: 15,
    },
});