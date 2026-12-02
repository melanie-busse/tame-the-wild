import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View, Alert } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ShareIntentProvider } from 'expo-share-intent';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import LoginScreen from '../components/LoginScreen';
import LockScreen from '../components/LockScreen';
import { useShareIntent } from '../src/hooks/useShareIntent';
import { pagesToPdf } from '../src/utils/pagesToPdf';
import type { ScanPage } from '../src/types/scan';

function RootGate() {
    const { authState } = useAuth();
    const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntent();
    const router = useRouter();
    const [shareProcessing, setShareProcessing] = useState(false);

    // Handle share intent after authentication resolves (Review Focus #1)
    useEffect(() => {
        if (authState !== 'authenticated' || !hasShareIntent || !shareIntent) return;

        const files = shareIntent.files ?? [];
        if (files.length === 0) {
            resetShareIntent();
            return;
        }

        if (files.length === 1) {
            // Review Focus #3: single file (PDF or image) — pass through directly without pagesToPdf (I2 fix)
            const file = files[0];
            resetShareIntent();
            router.replace(
                `/upload?source=share&fileUri=${encodeURIComponent(file.path)}&mimeType=${encodeURIComponent(file.mimeType)}`
            );
        } else {
            // Multiple files — combine images into one PDF; ignore any PDFs mixed in (convert all to images)
            setShareProcessing(true);
            const pages: ScanPage[] = files.map((f, i) => ({
                id: String(i),
                uri: f.path,
                filter: 'color',
            }));
            pagesToPdf(pages)
                .then(pdfUri => {
                    setShareProcessing(false);
                    resetShareIntent();
                    router.replace(
                        `/upload?source=share&fileUri=${encodeURIComponent(pdfUri)}&mimeType=application%2Fpdf`
                    );
                })
                .catch(() => {
                    setShareProcessing(false);
                    resetShareIntent();
                    // Navigate to home so user is not stranded (C2 fix)
                    router.replace('/(tabs)');
                    Alert.alert('Fehler', 'Geteilte Dateien konnten nicht verarbeitet werden.');
                });
        }
    }, [authState, hasShareIntent, shareIntent]); // eslint-disable-line react-hooks/exhaustive-deps

    if (authState === 'loading' || shareProcessing) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f4f6f8' }}>
                <ActivityIndicator size="large" color="#228be6" />
            </View>
        );
    }

    if (authState === 'unauthenticated') {
        return <LoginScreen />;
    }

    if (authState === 'needs_biometric') {
        return <LockScreen />;
    }

    return (
        <Stack
            screenOptions={{
                headerStyle: { backgroundColor: '#ffffff' },
                headerTintColor: '#212529',
                headerTitleStyle: { fontWeight: 'bold' },
            }}
        >
            <Stack.Screen
                name="(tabs)"
                options={{ headerShown: false }}
            />
            <Stack.Screen
                name="document/[id]"
                options={{ title: 'Dokumentdetails' }}
            />
            <Stack.Screen
                name="upload"
                options={{ title: 'Dokument hochladen' }}
            />
            <Stack.Screen
                name="scan"
                options={{ title: 'Dokument scannen' }}
            />
            <Stack.Screen
                name="documents"
                options={{ title: 'Dokumente' }}
            />
        </Stack>
    );
}

export default function RootLayout() {
    return (
        <SafeAreaProvider>
            <ShareIntentProvider>
                <AuthProvider>
                    <RootGate />
                </AuthProvider>
            </ShareIntentProvider>
        </SafeAreaProvider>
    );
}
