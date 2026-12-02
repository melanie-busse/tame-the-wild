import React, { useEffect, useState } from 'react';
import {
    Modal, View, Text, TextInput, TouchableOpacity,
    ScrollView, ActivityIndicator, Alert, StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
    Document, Correspondent, Tag,
    fetchCorrespondentsList, fetchTagsList, patchDocument, createTag,
} from '../src/services/api';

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
    disabled: '#adb5bd',
};

export interface SavedFields {
    title: string;
    created: string;
    correspondent: string;
    correspondentId: number | null;
    tags: string[];
    tagIds: number[];
}

interface Props {
    visible: boolean;
    document: Document;
    onClose: () => void;
    onSaved: (fields: SavedFields) => void;
}

export default function EditDocumentModal({ visible, document, onClose, onSaved }: Props) {
    const [title, setTitle] = useState('');
    const [date, setDate] = useState('');
    const [correspondentId, setCorrespondentId] = useState<number | null>(null);
    const [tagIds, setTagIds] = useState<number[]>([]);

    const [correspondents, setCorrespondents] = useState<Correspondent[]>([]);
    const [availableTags, setAvailableTags] = useState<Tag[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [newTagName, setNewTagName] = useState('');
    const [creatingTag, setCreatingTag] = useState(false);

    useEffect(() => {
        if (!visible) return;

        setTitle(document.title);
        setDate(document.created);
        setCorrespondentId(document.correspondentId ?? null);
        setTagIds(document.tagIds ?? []);

        setLoading(true);
        Promise.all([fetchCorrespondentsList(), fetchTagsList()])
            .then(([corrs, tgs]) => {
                setCorrespondents(corrs);
                setAvailableTags(tgs);
            })
            .catch(() => Alert.alert('Fehler', 'Optionen konnten nicht geladen werden.'))
            .finally(() => setLoading(false));
    }, [visible, document]);

    const handleCreateTag = async () => {
        const name = newTagName.trim();
        if (!name) return;
        setCreatingTag(true);
        try {
            const newTag = await createTag(name);
            setAvailableTags(prev => [...prev, newTag]);
            setTagIds(prev => [...prev, newTag.id]);
            setNewTagName('');
        } catch {
            Alert.alert('Fehler', `Tag „${name}" konnte nicht angelegt werden.`);
        } finally {
            setCreatingTag(false);
        }
    };

    const toggleTag = (id: number) => {
        setTagIds(prev =>
            prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]
        );
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await patchDocument(document.id, {
                title,
                created: date,
                correspondent: correspondentId,
                tags: tagIds,
            });
            onSaved({
                title,
                created: date,
                correspondent: correspondents.find(c => c.id === correspondentId)?.name ?? 'Kein Absender',
                correspondentId,
                tags: availableTags.filter(t => tagIds.includes(t.id)).map(t => t.name),
                tagIds,
            });
            onClose();
        } catch {
            Alert.alert('Fehler', 'Speichern fehlgeschlagen. Bitte prüfe die Verbindung.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
            <SafeAreaView style={styles.container}>

                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity onPress={onClose} disabled={saving}>
                        <Text style={styles.cancelText}>Abbrechen</Text>
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Metadaten bearbeiten</Text>
                    <TouchableOpacity onPress={handleSave} disabled={saving || loading}>
                        {saving
                            ? <ActivityIndicator size="small" color={PALETTE.primary} />
                            : <Text style={[styles.saveText, loading && styles.disabledText]}>Speichern</Text>
                        }
                    </TouchableOpacity>
                </View>

                <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

                    {/* Titel */}
                    <Text style={styles.label}>Titel</Text>
                    <TextInput
                        style={styles.input}
                        value={title}
                        onChangeText={setTitle}
                        placeholder="Dokumenttitel"
                        placeholderTextColor={PALETTE.placeholder}
                    />

                    {/* Datum */}
                    <Text style={styles.label}>Datum (JJJJ-MM-TT)</Text>
                    <TextInput
                        style={styles.input}
                        value={date}
                        onChangeText={setDate}
                        placeholder="2024-01-15"
                        placeholderTextColor={PALETTE.placeholder}
                        keyboardType="numbers-and-punctuation"
                    />

                    {loading ? (
                        <View style={styles.loadingBox}>
                            <ActivityIndicator color={PALETTE.primary} />
                            <Text style={styles.loadingText}>Lade Optionen…</Text>
                        </View>
                    ) : (
                        <>
                            {/* Korrespondent — Einzel-Auswahl */}
                            <Text style={styles.label}>Korrespondent</Text>
                            <View style={styles.chipRow}>
                                <TouchableOpacity
                                    style={[styles.chip, correspondentId === null && styles.chipSelected]}
                                    onPress={() => setCorrespondentId(null)}
                                >
                                    <Text style={[styles.chipText, correspondentId === null && styles.chipTextSelected]}>
                                        Keiner
                                    </Text>
                                </TouchableOpacity>
                                {correspondents.map(c => {
                                    const selected = correspondentId === c.id;
                                    return (
                                        <TouchableOpacity
                                            key={c.id}
                                            style={[styles.chip, selected && styles.chipSelected]}
                                            onPress={() => setCorrespondentId(c.id)}
                                        >
                                            <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                                                {c.name}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>

                            {/* Tags — Multi-Auswahl */}
                            <Text style={styles.label}>Tags</Text>
                            {availableTags.length > 0 && (
                                <View style={styles.chipRow}>
                                    {availableTags.map(t => {
                                        const selected = tagIds.includes(t.id);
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
                            )}

                            {/* Neues Tag anlegen */}
                            <View style={styles.newTagRow}>
                                <TextInput
                                    style={styles.newTagInput}
                                    value={newTagName}
                                    onChangeText={setNewTagName}
                                    placeholder="Neues Tag hinzufügen…"
                                    placeholderTextColor={PALETTE.placeholder}
                                    onSubmitEditing={handleCreateTag}
                                    returnKeyType="done"
                                    editable={!creatingTag}
                                />
                                <TouchableOpacity
                                    style={[
                                        styles.newTagButton,
                                        (!newTagName.trim() || creatingTag) && styles.newTagButtonDisabled,
                                    ]}
                                    onPress={handleCreateTag}
                                    disabled={!newTagName.trim() || creatingTag}
                                >
                                    {creatingTag
                                        ? <ActivityIndicator size="small" color="#ffffff" />
                                        : <Text style={styles.newTagButtonText}>+</Text>
                                    }
                                </TouchableOpacity>
                            </View>
                        </>
                    )}
                </ScrollView>
            </SafeAreaView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: PALETTE.bg },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: PALETTE.surface,
        borderBottomWidth: 1,
        borderBottomColor: PALETTE.border,
    },
    headerTitle: { fontSize: 16, fontWeight: '600', color: PALETTE.textMain },
    cancelText: { fontSize: 15, color: PALETTE.textMuted },
    saveText: { fontSize: 15, color: PALETTE.primary, fontWeight: '600' },
    disabledText: { color: PALETTE.disabled },
    content: { padding: 16, paddingBottom: 40 },
    label: {
        fontSize: 12,
        color: PALETTE.textMuted,
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginTop: 20,
        marginBottom: 8,
    },
    input: {
        backgroundColor: PALETTE.surface,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 11,
        fontSize: 15,
        color: PALETTE.textMain,
        borderWidth: 1,
        borderColor: PALETTE.border,
    },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 20,
        backgroundColor: PALETTE.surface,
        borderWidth: 1,
        borderColor: PALETTE.border,
    },
    chipSelected: {
        backgroundColor: PALETTE.primary,
        borderColor: PALETTE.primary,
    },
    chipText: { fontSize: 13, color: PALETTE.textMain, fontWeight: '500' },
    chipTextSelected: { color: '#ffffff', fontWeight: '600' },
    loadingBox: { alignItems: 'center', marginTop: 32, gap: 8 },
    loadingText: { fontSize: 14, color: PALETTE.textMuted },
    newTagRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 8 },
    newTagInput: {
        flex: 1,
        backgroundColor: PALETTE.surface,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 9,
        fontSize: 14,
        color: PALETTE.textMain,
        borderWidth: 1,
        borderColor: PALETTE.border,
    },
    newTagButton: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: PALETTE.primary,
        justifyContent: 'center',
        alignItems: 'center',
    },
    newTagButtonDisabled: { backgroundColor: PALETTE.disabled },
    newTagButtonText: { color: '#ffffff', fontSize: 22, lineHeight: 26, fontWeight: '400' },
});