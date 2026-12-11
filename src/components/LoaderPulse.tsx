import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useAppTheme } from '../hooks/useAppTheme';

type Pt = readonly [number, number];

function lottieBezierToSvgPath(v: readonly Pt[], i: readonly Pt[], o: readonly Pt[]): string {
    if (v.length === 0) return '';
    let d = `M${v[0][0].toFixed(3)} ${v[0][1].toFixed(3)}`;
    for (let k = 0; k < v.length; k++) {
        const next = (k + 1) % v.length;
        const cp1x = v[k][0] + o[k][0];
        const cp1y = v[k][1] + o[k][1];
        const cp2x = v[next][0] + i[next][0];
        const cp2y = v[next][1] + i[next][1];
        d += ` C${cp1x.toFixed(3)} ${cp1y.toFixed(3)},${cp2x.toFixed(3)} ${cp2y.toFixed(3)},${v[next][0].toFixed(3)} ${v[next][1].toFixed(3)}`;
    }
    return `${d} Z`;
}

const BOLT_PATHS = [
    {
        v: [
            [7.58696, 7.97896],
            [9.15386, 8.56076],
            [10.0604, 9.13126],
            [10.2692, 9.75096],
            [10.0256, 10.5061],
            [8.20286, 13.7073],
            [6.82506, 16.1564],
            [5.56006, 18.5064],
            [14.7793, 7.96606],
            [14.7808, 7.96456],
            [14.7861, 7.95856],
            [14.8209, 7.91846],
        ] as const,
        i: [
            [0, 0],
            [0, 0],
            [-0.24294, -0.2845],
            [0.0197, -0.2331],
            [0.1331, -0.2346],
            [0.6053, -1.0684],
            [0.457, -0.8179],
            [0, 0],
            [-3.0385, 3.54324],
            [0, 0],
            [-0.0015, 0.0022],
            [0, 0],
        ] as const,
        o: [
            [0, 0],
            [0.3496, 0.1158],
            [0.1513, 0.1778],
            [-0.0227, 0.26864],
            [-0.60684, 1.0675],
            [-0.4623, 0.8148],
            [0, 0],
            [3.1633, -3.4342],
            [0, 0],
            [0, 0],
            [0, 0],
            [0, 0],
        ] as const,
    },
    {
        v: [
            [9.77565, 10.5274],
            [8.20875, 9.9456],
            [7.30225, 9.3751],
            [7.09345, 8.7555],
            [7.33715, 8.0004],
            [9.15975, 4.79916],
            [10.5375, 2.35002],
            [11.8034, 0.0],
            [2.58409, 10.5403],
            [2.58258, 10.5418],
            [2.57728, 10.5479],
            [2.54248, 10.588],
        ] as const,
        i: [
            [0, 0],
            [0, 0],
            [0.2429, 0.2845],
            [-0.0196, 0.233],
            [-0.1332, 0.2345],
            [-0.6053, 1.06833],
            [-0.4569, 0.8179],
            [0, 0],
            [3.03856, -3.5432],
            [0, 0],
            [0.00152, -0.0023],
            [0, 0],
        ] as const,
        o: [
            [0, 0],
            [-0.3496, -0.1158],
            [-0.1513, -0.1778],
            [0.0227, -0.2686],
            [0.6067, -1.0676],
            [0.4623, -0.81486],
            [0, 0],
            [-3.16345, 3.43424],
            [0, 0],
            [0, 0],
            [0, 0],
            [0, 0],
        ] as const,
    },
    {
        v: [
            [9.15533, 0.518398],
            [9.16813, 0.504018],
            [8.29883, 0.513098],
            [8.67103, 0.504018],
            [9.15533, 0.518398],
        ] as const,
        i: [
            [0, 0],
            [0, 0],
            [0.2867, -0.01589],
            [-0.1248, 0],
            [-0.1604, -0.00908],
        ] as const,
        o: [
            [0, 0],
            [-0.2928, -0.01059],
            [0.1233, -0.0053],
            [0.1627, 0],
            [0, 0],
        ] as const,
    },
];

/**
 * Exact native-driven SVG reproduction of the "Loader Pulse" Lottie animation
 * (200x200 stage, 30fps / 60 frames = 2s loop, scale 300% <-> 600%, opacity 0 <-> 1).
 */
export function LoaderPulse({ color }: { color?: string }) {
    const { colors, isDark } = useAppTheme();
    const fill = color ?? (isDark ? colors.primary : '#273A92');
    const progress = useRef(new Animated.Value(0)).current;

    const svgPaths = useMemo(
        () => BOLT_PATHS.map((p) => lottieBezierToSvgPath(p.v, p.i, p.o)),
        [],
    );

    useEffect(() => {
        const ease = Easing.bezier(0.5, 0, 0.5, 1);
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(progress, {
                    toValue: 1,
                    duration: 1000,
                    easing: ease,
                    useNativeDriver: true,
                }),
                Animated.timing(progress, {
                    toValue: 0,
                    duration: 1000,
                    easing: ease,
                    useNativeDriver: true,
                }),
            ]),
        );
        loop.start();
        return () => loop.stop();
    }, [progress]);

    const scale = progress.interpolate({
        inputRange: [0, 1],
        outputRange: [3, 6],
    });

    return (
        <View style={styles.stage}>
            <Animated.View style={{ opacity: progress, transform: [{ scale }] }}>
                <Svg width={18} height={18.5} viewBox="-0.33 0 18 18.5">
                    {svgPaths.map((d, idx) => (
                        <Path key={idx} d={d} fill={fill} />
                    ))}
                </Svg>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    stage: {
        width: 200,
        height: 200,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
