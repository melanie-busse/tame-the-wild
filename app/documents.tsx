import React, { useState, useCallback } from 'react';
import {
    StyleSheet,
    Text,
    View,
    FlatList,
    TouchableOpacity,
    TextInput,
    ListRenderItem,
    ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Document, fetchPaperlessDocuments } from '../src/services/api';
import { PALETTE } from '../src/theme/palette';

export default function DocumentsScreen() {
    const router = useRouter();
    const params = useLocalSearchParams<{ tag?: string; q?: string }>();

    const initialTag = params.tag ?? 'Alle';
    const initialQuery = params.q ?? '';

    const [documents, setDocuments] = useState<Document[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState(initialQuery);
    const [selectedTag, setSelectedTag] = useState(initialTag);

    useFocusEffect(
        useCallback(() => {
            let active = true;
            setLoading(true);
            fetchPaperlessDocuments()
                .then(docs => { if (active) setDocuments(docs); })
                .catch(() => {/* non-fatal */})
                .finally(() => { if (active) setLoading(false); });
            return () => { active = false; };
        }, [])
    );

    const allTags = Array.from(new Set(documents.flatMap(doc => doc.tags))).sort((a, b) =>
        a.localeCompare(b)
    );
    const categories = ['Alle', ...allTags];

    const filteredDocuments = documents.filter(doc => {
        const q = searchQuery.toLowerCase();
        const matchesSearch =
            q.length === 0 ||
            doc.title.toLowerCase().includes(q) ||
            doc.correspondent.toLowerCase().includes(q) ||
            doc.tags.some(tag => tag.toLowerCase().includes(q));

        const matchesTag =
            selectedTag === 'Alle'
                ? true
                : doc.tags.some(tag => tag.toLowerCase() === selectedTag.toLowerCase());

        return matchesSearch && matchesTag;
    });

    const screenTitle =
        selectedTag === 'Alle' ? 'Alle Dokumente' : `#${selectedTag}`;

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
                    <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
                    <Text
                        style={[styles.typeTag, isImageDoc ? styles.typeTagImage : styles.typeTagPdf]}
                        numberOfLines={1}
                    >
                        {item.document_type}
                    </Text>
                </View>

                <View style={styles.metaContainer}>
                    <Text style={styles.subtext} numberOfLines={1}>🏢 {item.correspondent}</Text>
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
        <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
            <StatusBar style="dark" />

            {/* Screenname als Subheader unterhalb Stack-Header */}
            <View style={styles.subHeader}>
                <Text style={styles.subHeaderTitle}>{screenTitle}</Text>
                <Text style={styles.subHeaderCount}>
                    {loading ? '…' : `${filteredDocuments.length} Dokumente`}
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
                        const isSelected = selectedTag === item;
                        return (
                            <TouchableOpacity
                                key={item}
                                style={[styles.chip, isSelected && styles.chipSelected]}
                                onPress={() => setSelectedTag(item)}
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

    subHeader: {
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 6,
        backgroundColor: PALETTE.surface,
        flexDirection: 'row',
        alignItems: 'baseline',
        gap: 8,
    },
    subHeaderTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: PALETTE.textMain,
        flexShrink: 1,
    },
    subHeaderCount: {
        fontSize: 13,
        color: PALETTE.textMuted,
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
    cardTitle: {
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
