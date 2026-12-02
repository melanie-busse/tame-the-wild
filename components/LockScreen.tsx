import React, { useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../src/context/AuthContext';

const PALETTE = {
    bg: '#f3f1ec',
    surface: '#ffffff',
    border: '#e5e2dc',
    primary: '#1f6f78',
    primarySoft: '#e3f0ee',
    textMain: '#1f292b',
    textMuted: '#647072',
    error: '#c92a2a',
    errorSoft: '#fff5f5',
    errorBorder: '#ffc9c9',
};

export default function LockScreen() {
    const { biometricAvailable, unlockBiometric, logout } = useAuth();

    // Auto-trigger biometric prompt once on mount (only if available)
    useEffect(() => {
        if (biometricAvailable) {
            unlockBiometric();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.content}>
                <View style={styles.card}>
                    <View style={styles.logoBadge}>
                        <Image
                            source={require('../assets/images/westie-logo.png')}
                            style={styles.logo}
                            resizeMode="contain"
                        />
                    </View>

                    <Text style={styles.title}>TameTheWild</Text>
                    <Text style={styles.subtitle}>App ist gesperrt</Text>

                    {biometricAvailable ? (
                        <>
                            <TouchableOpacity
                                style={styles.unlockButton}
                                onPress={unlockBiometric}
                                activeOpacity={0.8}
                            >
                                <Text style={styles.unlockText}>Entsperren</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.logoutButton}
                                onPress={logout}
                                activeOpacity={0.8}
                            >
                                <Text style={styles.logoutText}>Abmelden</Text>
                            </TouchableOpacity>
                        </>
                    ) : (
                        <>
                            <View style={styles.infoBox}>
                                <Text style={styles.unavailableText}>
                                    Keine Bildschirmsperre eingerichtet.{'\n'}
                                    Bitte richte eine Geräte-PIN oder Biometrie ein, um die App zu entsperren.
                                </Text>
                            </View>
                            <TouchableOpacity
                                style={styles.logoutButton}
                                onPress={logout}
                                activeOpacity={0.8}
                            >
                                <Text style={styles.logoutText}>Abmelden</Text>
                            </TouchableOpacity>
                        </>
                    )}
                </View>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: PALETTE.bg },
    content: { flex: 1, justifyContent: 'center', padding: 24 },
    card: {
        backgroundColor: PALETTE.surface,
        borderRadius: 16,
        padding: 24,
        alignItems: 'center',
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
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 14,
    },
    logo: { width: 46, height: 46 },
    title: {
        fontSize: 26,
        fontWeight: '700',
        color: PALETTE.textMain,
        marginBottom: 4,
    },
    subtitle: {
        fontSize: 15,
        color: PALETTE.textMuted,
        marginBottom: 32,
    },
    unlockButton: {
        width: '100%',
        backgroundColor: PALETTE.primary,
        borderRadius: 10,
        paddingVertical: 14,
        alignItems: 'center',
        marginBottom: 12,
    },
    unlockText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
    logoutButton: {
        width: '100%',
        backgroundColor: PALETTE.errorSoft,
        borderRadius: 10,
        paddingVertical: 14,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: PALETTE.errorBorder,
    },
    logoutText: { color: PALETTE.error, fontSize: 15, fontWeight: '600' },
    infoBox: {
        width: '100%',
        backgroundColor: PALETTE.bg,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: PALETTE.border,
        padding: 14,
        marginBottom: 24,
    },
    unavailableText: {
        fontSize: 14,
        color: PALETTE.textMuted,
        textAlign: 'center',
        lineHeight: 21,
    },
});