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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useFocusEffect } from 'expo-router';
import { fetchPaperlessDocuments } from '../../src/services/api';
import { PALETTE } from '../../src/theme/palette';

interface TileItem {
    tag: string;
    count: number;
    isAll: boolean;
}

export default function HomeScreen() {
    const router = useRouter();
    const [totalCount, setTotalCount] = useState(0);
    const [tags, setTags] = useState<string[]>([]);
    const [tagCounts, setTagCounts] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');

    useFocusEffect(
        useCallback(() => {
            let active = true;
            setLoading(true);
            fetchPaperlessDocuments()
                .then(docs => {
                    if (!active) return;
                    setTotalCount(docs.length);
                    const counts: Record<string, number> = {};
                    for (const doc of docs) {
                        for (const tag of doc.tags) {
                            counts[tag] = (counts[tag] ?? 0) + 1;
                        }
                    }
                    setTagCounts(counts);
                    setTags(Object.keys(counts).sort((a, b) => a.localeCompare(b)));
                })
                .catch(() => {/* non-fatal */})
                .finally(() => { if (active) setLoading(false); });
            return () => { active = false; };
        }, [])
    );

    const handleSearch = () => {
        const q = searchQuery.trim();
        if (q.length === 0) {
            router.push('/documents?tag=Alle');
        } else {
            router.push(`/documents?tag=Alle&q=${encodeURIComponent(q)}`);
        }
    };

    const handleTilePress = (tag: string) => {
        router.push(`/documents?tag=${encodeURIComponent(tag)}`);
    };

    const tiles: TileItem[] = [
        { tag: 'Alle', count: totalCount, isAll: true },
        ...tags.map(tag => ({ tag, count: tagCounts[tag] ?? 0, isAll: false })),
    ];

    const renderTile: ListRenderItem<TileItem> = ({ item, index }) => {
        const isOdd = index % 2 !== 0;
        return (
            <TouchableOpacity
                style={[
                    styles.tile,
                    item.isAll ? styles.tileAll : styles.tileTag,
                    isOdd && styles.tileRight,
                ]}
                onPress={() => handleTilePress(item.tag)}
                activeOpacity={0.75}
            >
                <Text
                    style={[styles.tileTag_, item.isAll ? styles.tileTagTextAll : styles.tileTagTextNormal]}
                    numberOfLines={2}
                >
                    {item.isAll ? 'Alle' : `#${item.tag}`}
                </Text>
                <Text style={[styles.tileCount, item.isAll ? styles.tileCountAll : styles.tileCountNormal]}>
                    {item.count} {item.count === 1 ? 'Dokument' : 'Dokumente'}
                </Text>
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
            <StatusBar style="dark" />

            {/* Header */}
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
                            <Text style={styles.scanButtonText} numberOfLines={1}>📷 Scannen</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.uploadButton}
                            onPress={() => router.push('/upload')}
                            activeOpacity={0.75}
                        >
                            <Text style={styles.uploadButtonText} numberOfLines={1}>+ Hochladen</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                <Text style={styles.headerSubtitle}>
                    {loading
                        ? 'Lade Dokumente vom Server…'
                        : `${totalCount} Dokumente vom Server geladen`}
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
                        onSubmitEditing={handleSearch}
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

            {/* Kachel-Grid */}
            <FlatList
                data={tiles}
                renderItem={renderTile}
                keyExtractor={item => item.tag}
                numColumns={2}
                columnWrapperStyle={styles.row}
                contentContainerStyle={styles.gridContainer}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={
                    loading
                        ? <Text style={styles.emptyText}>Verbindung zu Paperless wird aufgebaut…</Text>
                        : undefined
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

    // Header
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

    // Suchleiste
    searchContainer: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        backgroundColor: PALETTE.surface,
        borderBottomWidth: 1,
        borderBottomColor: PALETTE.border,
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

    // Grid
    gridContainer: {
        padding: 12,
        paddingBottom: 24,
    },
    row: {
        justifyContent: 'space-between',
    },
    tile: {
        flex: 1,
        marginBottom: 10,
        borderRadius: 14,
        padding: 16,
        minHeight: 90,
        justifyContent: 'space-between',
    },
    tileRight: {
        marginLeft: 10,
    },
    tileAll: {
        backgroundColor: PALETTE.primary,
    },
    tileTag: {
        backgroundColor: PALETTE.surface,
        borderWidth: 1,
        borderColor: PALETTE.border,
    },
    // text styles — named to avoid collision with the `tag` data prop
    tileTag_: {
        fontSize: 15,
        fontWeight: '700',
        marginBottom: 8,
    },
    tileTagTextAll: {
        color: '#ffffff',
    },
    tileTagTextNormal: {
        color: PALETTE.textMain,
    },
    tileCount: {
        fontSize: 12,
        fontWeight: '500',
    },
    tileCountAll: {
        color: 'rgba(255,255,255,0.8)',
    },
    tileCountNormal: {
        color: PALETTE.textMuted,
    },

    emptyText: {
        textAlign: 'center',
        color: PALETTE.textMuted,
        marginTop: 40,
        fontSize: 15,
    },
});
