import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import RootNavigator from './src/navigation/RootNavigator';
import { VehicleProvider } from './src/context/VehicleContext';
import { FavoritesProvider } from './src/context/FavoritesContext';
import { PostChargeGraceProvider } from './src/context/PostChargeGraceContext';
import { ChargingProvider } from './src/context/ChargingContext';
import { WalletProvider } from './src/context/WalletContext';
import { SavedTripsProvider } from './src/context/SavedTripsContext';
import { ThemeProvider } from './src/hooks/useAppTheme';

interface ErrorBoundaryState {
    error: Error | null;
}

/** Catches uncaught render errors so the app displays a recoverable message instead of silently closing. */
class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
    state: ErrorBoundaryState = { error: null };

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { error };
    }

    render() {
        if (this.state.error) {
            return (
                <View style={errorStyles.container}>
                    <Text style={errorStyles.title}>Something went wrong</Text>
                    <Text style={errorStyles.message}>{this.state.error.message}</Text>
                    <Pressable style={errorStyles.button} onPress={() => this.setState({ error: null })}>
                        <Text style={errorStyles.buttonText}>Try again</Text>
                    </Pressable>
                </View>
            );
        }
        return this.props.children;
    }
}

const errorStyles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
        backgroundColor: '#FFFFFF',
    },
    title: {
        fontSize: 18,
        fontWeight: '700',
        color: '#111827',
        marginBottom: 8,
    },
    message: {
        fontSize: 14,
        color: '#4B5563',
        textAlign: 'center',
        marginBottom: 20,
    },
    button: {
        backgroundColor: '#111827',
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 10,
    },
    buttonText: {
        color: '#FFFFFF',
        fontWeight: '600',
        fontSize: 14,
    },
});

export default function App() {
    return (
        <SafeAreaProvider>
            <ThemeProvider>
                <VehicleProvider>
                    <WalletProvider>
                        <FavoritesProvider>
                            <SavedTripsProvider>
                                <ChargingProvider>
                                    <PostChargeGraceProvider>
                                        <AppErrorBoundary>
                                            <RootNavigator />
                                        </AppErrorBoundary>
                                    </PostChargeGraceProvider>
                                </ChargingProvider>
                            </SavedTripsProvider>
                        </FavoritesProvider>
                    </WalletProvider>
                </VehicleProvider>
            </ThemeProvider>
        </SafeAreaProvider>
    );
}
