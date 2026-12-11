import React, { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';
import { ThemedText } from './ThemedText';
import { FONT_FAMILIES } from '../constants/Tokens';
import { useAppTheme } from '../hooks/useAppTheme';

export interface SessionSocGraphProps {
    startSoc: number;
    endSoc: number;
    compact?: boolean;
    accentColor?: string;
    startLabel?: string;
    endLabel?: string;
}

/**
 * Compact start-to-end State-of-Charge progress curve matching the Home live session graph,
 * rendered cleanly at the bottom of session cards and receipts with no arrow icons or text arrows.
 */
export function SessionSocGraph({
    startSoc,
    endSoc,
    compact = false,
    accentColor,
    startLabel,
    endLabel,
}: SessionSocGraphProps) {
    const { colors } = useAppTheme();
    const rawId = useId();
    const gradId = `socFill_${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const [chartW, setChartW] = useState(0);

    const s = Math.max(0, Math.min(100, Math.round(startSoc)));
    const e = Math.max(s, Math.min(100, Math.round(endSoc)));
    const accent = accentColor ?? colors.success;
    const chartH = compact ? 38 : 46;
    const padX = 6;
    const padV = compact ? 7 : 8;

    const usableW = Math.max(1, chartW - padX * 2);
    const usableH = Math.max(1, chartH - padV * 2);
    const xOfSoc = (p: number) => padX + (Math.max(0, Math.min(100, p)) / 100) * usableW;
    const yOfSoc = (p: number) => chartH - padV - (Math.max(0, Math.min(100, p)) / 100) * usableH;

    const startX = xOfSoc(s);
    const startY = yOfSoc(s);
    const endX = e === s ? Math.min(chartW - padX, startX + 4) : Math.max(startX + 6, xOfSoc(e));
    const endY = yOfSoc(e);
    const midX = (startX + endX) / 2;

    const lineD = `M${startX.toFixed(1)} ${startY.toFixed(1)} C${midX.toFixed(1)} ${startY.toFixed(1)} ${midX.toFixed(1)} ${endY.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`;
    const areaD = `${lineD} L${endX.toFixed(1)} ${chartH} L${startX.toFixed(1)} ${chartH} Z`;

    const leadStartX = xOfSoc(0);
    const leadStartY = yOfSoc(0);
    const leadMidX = (leadStartX + startX) / 2;
    const leadD =
        s > 2
            ? `M${leadStartX.toFixed(1)} ${leadStartY.toFixed(1)} C${leadMidX.toFixed(1)} ${leadStartY.toFixed(1)} ${leadMidX.toFixed(1)} ${startY.toFixed(1)} ${startX.toFixed(1)} ${startY.toFixed(1)}`
            : '';

    const fullX = xOfSoc(100);
    const fullY = yOfSoc(100);
    const remMidX = (endX + fullX) / 2;
    const remD =
        e < 98 && fullX > endX + 2
            ? `M${endX.toFixed(1)} ${endY.toFixed(1)} C${remMidX.toFixed(1)} ${endY.toFixed(1)} ${remMidX.toFixed(1)} ${fullY.toFixed(1)} ${fullX.toFixed(1)} ${fullY.toFixed(1)}`
            : '';

    return (
        <View
            style={styles.wrap}
            onLayout={(ev) => {
                const w = Math.floor(ev.nativeEvent.layout.width);
                if (w > 0 && w !== chartW) setChartW(w);
            }}
        >
            <View style={{ height: chartH }}>
                {chartW > 20 ? (
                    <Svg width={chartW} height={chartH}>
                        <Defs>
                            <SvgGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                                <Stop offset="0" stopColor={accent} stopOpacity="0.28" />
                                <Stop offset="1" stopColor={accent} stopOpacity="0.02" />
                            </SvgGradient>
                        </Defs>
                        {leadD ? (
                            <Path
                                d={leadD}
                                fill="none"
                                stroke={colors.border}
                                strokeWidth={1.75}
                                strokeDasharray="3 4"
                                strokeLinecap="round"
                            />
                        ) : null}
                        {remD ? (
                            <Path
                                d={remD}
                                fill="none"
                                stroke={colors.border}
                                strokeWidth={1.75}
                                strokeDasharray="4 4"
                                strokeLinecap="round"
                            />
                        ) : null}
                        <Path d={areaD} fill={`url(#${gradId})`} />
                        <Path
                            d={lineD}
                            fill="none"
                            stroke={accent}
                            strokeWidth={compact ? 2.25 : 2.5}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                        <Circle cx={startX} cy={startY} r={compact ? 3 : 3.5} fill={colors.textMuted} />
                        <Circle cx={endX} cy={endY} r={compact ? 6 : 7} fill={accent} opacity={0.22} />
                        <Circle cx={endX} cy={endY} r={compact ? 3.5 : 4} fill={accent} />
                    </Svg>
                ) : null}
            </View>
            <View style={styles.labels}>
                <ThemedText style={[styles.labelText, { color: colors.textMuted }]}>
                    {startLabel ?? `Start · ${s}%`}
                </ThemedText>
                <ThemedText style={[styles.labelText, { color: accent }]}>
                    {endLabel ?? `End · ${e}%`}
                </ThemedText>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {
        width: '100%',
    },
    labels: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 4,
    },
    labelText: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 11.5,
        fontWeight: '700',
    },
});
