import React from 'react';
import { StyleSheet, View } from 'react-native';
import LottieView from 'lottie-react-native';
import { useAppTheme } from '../hooks/useAppTheme';

/**
 * Plays the bundled assets/loader_pulse.json Lottie animation centered on the loader stage.
 */
export function LoaderPulse({ size = 200, color }: { size?: number; color?: string }) {
    const { colors, isDark } = useAppTheme();
    const tint = color ?? (isDark ? colors.primary : undefined);

    return (
        <View style={[styles.stage, { width: size, height: size }]}>
            <LottieView
                source={require('../../assets/loader_pulse.json')}
                autoPlay
                loop
                colorFilters={tint ? [{ keypath: 'Loader', color: tint }] : undefined}
                style={styles.lottie}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    stage: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    lottie: {
        width: '100%',
        height: '100%',
    },
});
