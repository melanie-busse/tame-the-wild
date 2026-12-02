import { Tabs } from 'expo-router';
import { Text } from 'react-native';

export default function TabLayout() {
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: '#1f6f78',
                tabBarInactiveTintColor: '#647072',
                tabBarStyle: {
                    backgroundColor: '#ffffff',
                    borderTopColor: '#e5e2dc',
                    borderTopWidth: 1,
                },
            }}
        >
            <Tabs.Screen
                name="index"
                options={{
                    title: 'Dokumente',
                    tabBarIcon: ({ color }) => <Text style={{ fontSize: 18, color }}>📄</Text>,
                }}
            />
            <Tabs.Screen
                name="master-data"
                options={{
                    title: 'Stammdaten',
                    tabBarIcon: ({ color }) => <Text style={{ fontSize: 18, color }}>🗂️</Text>,
                }}
            />
        </Tabs>
    );
}