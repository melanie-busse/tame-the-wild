import React, { useState } from 'react';
import {
    StyleSheet, Text, View, TextInput, TouchableOpacity,
    ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
    Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchToken, normalizeBaseUrl } from '../src/services/auth';
import { useAuth } from '../src/context/AuthContext';

const PALETTE = {
    bg: '#f3f1ec',
    surface: '#ffffff',
    surfaceSoft: '#f7f5f0',
    border: '#e5e2dc',
    primary: '#1f6f78',
    primarySoft: '#e3f0ee',
    textMain: '#1f292b',
    textMuted: '#647072',
    placeholder: '#8f9a9c',
    error: '#c92a2a',
    errorSoft: '#fff5f5',
    errorBorder: '#ffc9c9',
    disabled: '#adb5bd',
};

export default function LoginScreen() {
    const auth = useAuth();
    const [serverUrl, setServerUrl] = useState('');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const canSubmit = Boolean(serverUrl.trim() && username.trim() && password.trim() && !submitting);

    const handleLogin = async () => {
        setError(null);
        setSubmitting(true);
        try {
            const token = await fetchToken(serverUrl.trim(), username.trim(), password);
            auth.login(normalizeBaseUrl(serverUrl.trim()), token);
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : '';
            if (msg === 'invalid_credentials') {
                setError('Benutzername oder Passwort falsch.');
            } else {
                setError('Server nicht erreichbar. URL prüfen.');
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <KeyboardAvoidingView
                style={styles.keyboardView}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
                <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
                    <View style={styles.card}>
                        <View style={styles.logoBadge}>
                            <Image
                                source={require('../assets/images/westie-logo.png')}
                                style={styles.logo}
                                resizeMode="contain"
                            />
                        </View>

                        <Text style={styles.title}>TameTheWild</Text>
                        <Text style={styles.subtitle}>Paperless-ngx verbinden</Text>

                        <Text style={styles.label}>Server-URL</Text>
                        <TextInput
                            style={styles.input}
                            value={serverUrl}
                            onChangeText={setServerUrl}
                            placeholder="https://paperless.example.com"
                            placeholderTextColor={PALETTE.placeholder}
                            keyboardType="url"
                            autoCapitalize="none"
                            autoCorrect={false}
                            editable={!submitting}
                        />

                        <Text style={styles.label}>Benutzername</Text>
                        <TextInput
                            style={styles.input}
                            value={username}
                            onChangeText={setUsername}
                            placeholder="admin"
                            placeholderTextColor={PALETTE.placeholder}
                            autoCapitalize="none"
                            autoCorrect={false}
                            editable={!submitting}
                        />

                        <Text style={styles.label}>Passwort</Text>
                        <TextInput
                            style={styles.input}
                            value={password}
                            onChangeText={setPassword}
                            placeholder="••••••••"
                            placeholderTextColor={PALETTE.placeholder}
                            secureTextEntry
                            editable={!submitting}
                            onSubmitEditing={canSubmit ? handleLogin : undefined}
                            returnKeyType="done"
                        />

                        <TouchableOpacity
                            style={[styles.button, !canSubmit && styles.buttonDisabled]}
                            onPress={handleLogin}
                            disabled={!canSubmit}
                            activeOpacity={0.8}
                        >
                            {submitting
                                ? <ActivityIndicator color="#ffffff" />
                                : <Text style={styles.buttonText}>Anmelden</Text>
                            }
                        </TouchableOpacity>

                        {error && (
                            <View style={styles.errorBox}>
                                <Text style={styles.errorText}>{error}</Text>
                            </View>
                        )}
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: PALETTE.bg },
    keyboardView: { flex: 1 },
    scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
    card: {
        backgroundColor: PALETTE.surface,
        borderRadius: 16,
        padding: 24,
        borderWidth: 1,
        borderColor: PALETTE.border,
        shadowColor: PALETTE.textMain,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 10,
        elevation: 2,
    },
    logoBadge: {
        width: 68,
        height: 68,
        borderRadius: 20,
        backgroundColor: PALETTE.primarySoft,
        borderWidth: 1,
        borderColor: PALETTE.border,
        alignSelf: 'center',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 14,
    },
    logo: { width: 46, height: 46 },
    title: {
        fontSize: 26,
        fontWeight: '700',
        color: PALETTE.textMain,
        textAlign: 'center',
        marginBottom: 4,
    },
    subtitle: {
        fontSize: 14,
        color: PALETTE.textMuted,
        textAlign: 'center',
        marginBottom: 24,
    },
    label: {
        fontSize: 12,
        color: PALETTE.textMuted,
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginBottom: 6,
        marginTop: 16,
    },
    input: {
        backgroundColor: PALETTE.surfaceSoft,
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 11,
        fontSize: 15,
        color: PALETTE.textMain,
        borderWidth: 1,
        borderColor: PALETTE.border,
    },
    button: {
        marginTop: 24,
        backgroundColor: PALETTE.primary,
        borderRadius: 10,
        paddingVertical: 14,
        alignItems: 'center',
    },
    buttonDisabled: { backgroundColor: PALETTE.disabled },
    buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
    errorBox: {
        marginTop: 14,
        backgroundColor: PALETTE.errorSoft,
        borderWidth: 1,
        borderColor: PALETTE.errorBorder,
        borderRadius: 10,
        paddingVertical: 10,
        paddingHorizontal: 12,
    },
    errorText: {
        color: PALETTE.error,
        fontSize: 14,
        fontWeight: '500',
        textAlign: 'center',
    },
});