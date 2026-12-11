import React, { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
    Circle,
    Defs,
    LinearGradient as SvgGradient,
    Line,
    Path,
    Rect,
    Stop,
    Text as SvgText,
} from 'react-native-svg';
import { useAppTheme } from '../hooks/useAppTheme';

export type PowerHistoryPoint = { time: string; powerKw: number; soc: number };

/** Power as a fraction of connector maximum at a given SoC (BMS taper above 55% / 80%). */
export function powerAt(soc: number): number {
    if (soc < 4) return 0.55 + soc * 0.1;
    if (soc <= 55) return 0.95;
    if (soc <= 80) return 0.95 - ((soc - 55) / 25) * 0.4;
    return 0.55 - ((soc - 80) / 20) * 0.33;
}

/** Synthesizes a realistic BMS-tapered time-series curve for completed receipts without dense live history. */
export function buildFallbackSessionCurve(
    startSoc: number,
    endSoc: number,
    maxKw: number,
    totalMinutes = 32,
): PowerHistoryPoint[] {
    const s = Math.max(0, Math.min(100, startSoc));
    const e = Math.max(s + 5, Math.min(100, endSoc));
    const steps = 8;
    const mins = Math.max(4, totalMinutes);
    return Array.from({ length: steps + 1 }, (_, i) => {
        const frac = i / steps;
        const socVal = Math.round(s + (e - s) * frac);
        const m = Math.round(mins * frac);
        return {
            time: `${m}m`,
            powerKw: Math.max(10, Math.round(maxKw * powerAt(socVal))),
            soc: socVal,
        };
    });
}

export interface ChargingCurveChartProps {
    mode: 'speed' | 'time';
    currentSoc: number;
    startSoc?: number;
    maxKw: number;
    history?: PowerHistoryPoint[];
    chartWidth?: number;
    height?: number;
    accentColor?: string;
}

/**
 * Shared EV charging power/time SVG graph used by both ChargingSessionScreen (live)
 * and PaymentScreen (session completed).
 */
export function ChargingCurveChart({
    mode,
    currentSoc,
    startSoc,
    maxKw,
    history = [],
    chartWidth,
    height = 112,
    accentColor,
}: ChargingCurveChartProps) {
    const { colors, isDark } = useAppTheme();
    const rawId = useId();
    const gradId = `curveFill_${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const [measuredW, setMeasuredW] = useState(0);

    const W = chartWidth ?? measuredW;
    const H = height;
    const padL = 32;
    const padR = 18;
    const padB = 22;
    const plotW = Math.max(1, W - padL - padR);
    const plotH = Math.max(1, H - padB - 8);
    const accent = accentColor ?? colors.primary;

    const clampedStart = startSoc !== undefined ? Math.max(0, Math.min(100, Math.round(startSoc))) : 0;
    const clampedEnd = Math.max(clampedStart, Math.min(100, Math.round(currentSoc)));

    const xOf = (p: number) => padL + (Math.max(0, Math.min(100, p)) / 100) * plotW;
    const yOf = (kwFrac: number) => 8 + (1 - Math.max(0, Math.min(1, kwFrac))) * plotH;

    const curve = (from: number, to: number) => {
        const lo = Math.max(0, Math.min(100, from));
        const hi = Math.max(lo, Math.min(100, to));
        let d = `M${xOf(lo).toFixed(1)} ${yOf(powerAt(lo)).toFixed(1)} `;
        for (let p = Math.ceil(lo / 2) * 2; p <= hi; p += 2) {
            if (p <= lo) continue;
            d += `L${xOf(p).toFixed(1)} ${yOf(powerAt(p)).toFixed(1)} `;
        }
        if (hi > lo && hi % 2 !== 0) {
            d += `L${xOf(hi).toFixed(1)} ${yOf(powerAt(hi)).toFixed(1)} `;
        }
        return d;
    };

    const area = (from: number, to: number) =>
        `${curve(from, to)}L${xOf(to).toFixed(1)} ${yOf(0)} L${xOf(from).toFixed(1)} ${yOf(0)} Z`;

    const peak = Math.max(1, ...history.map((h) => h.powerKw), maxKw);
    const timeLine = history
        .map(
            (h, i) =>
                `${i === 0 ? 'M' : 'L'}${(padL + (i / Math.max(1, history.length - 1)) * plotW).toFixed(1)} ${yOf(h.powerKw / peak).toFixed(1)}`,
        )
        .join(' ');

    return (
        <View
            style={[styles.wrap, { height: H }]}
            onLayout={
                chartWidth === undefined
                    ? (ev) => {
                          const w = Math.floor(ev.nativeEvent.layout.width);
                          if (w > 0 && w !== measuredW) setMeasuredW(w);
                      }
                    : undefined
            }
        >
            {W > 40 ? (
                <Svg width={W} height={H}>
                    <Defs>
                        <SvgGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0" stopColor={accent} stopOpacity="0.28" />
                            <Stop offset="1" stopColor={accent} stopOpacity="0.06" />
                        </SvgGradient>
                    </Defs>

                    {[0, 1 / 3, 2 / 3, 1].map((f) => (
                        <SvgText
                            key={f}
                            x={padL - 8}
                            y={yOf(f) + 4}
                            fontSize="11"
                            fill={colors.textMuted}
                            textAnchor="end"
                            fontWeight="600"
                        >
                            {Math.round(f * maxKw)}
                        </SvgText>
                    ))}

                    {mode === 'speed' ? (
                        <>
                            <Rect
                                x={xOf(80)}
                                y={8}
                                width={xOf(100) - xOf(80)}
                                height={plotH}
                                fill={isDark ? 'rgba(255,149,0,0.16)' : 'rgba(255,149,0,0.12)'}
                                rx={6}
                            />
                            <Line
                                x1={xOf(80)}
                                y1={8}
                                x2={xOf(80)}
                                y2={yOf(0)}
                                stroke="#D97706"
                                strokeWidth={1.5}
                                strokeDasharray="4 4"
                            />
                            <SvgText
                                x={(xOf(80) + xOf(100)) / 2}
                                y={18}
                                fontSize="8.5"
                                fontWeight="800"
                                fill="#D97706"
                                letterSpacing={0.3}
                                textAnchor="middle"
                            >
                                SLOWS
                            </SvgText>
                            <SvgText
                                x={(xOf(80) + xOf(100)) / 2}
                                y={27}
                                fontSize="8.5"
                                fontWeight="800"
                                fill="#D97706"
                                letterSpacing={0.3}
                                textAnchor="middle"
                            >
                                80%+
                            </SvgText>
                            <Path d={area(clampedStart, clampedEnd)} fill={`url(#${gradId})`} />
                            <Path
                                d={curve(0, 100)}
                                fill="none"
                                stroke={accent}
                                strokeWidth={2.5}
                                strokeLinecap="round"
                                opacity={0.28}
                            />
                            <Path
                                d={curve(clampedStart, clampedEnd)}
                                fill="none"
                                stroke={accent}
                                strokeWidth={3.5}
                                strokeLinecap="round"
                            />
                            {startSoc !== undefined ? (
                                <Circle cx={xOf(clampedStart)} cy={yOf(powerAt(clampedStart))} r={4} fill={colors.textMuted} />
                            ) : null}
                            <Line
                                x1={xOf(clampedEnd)}
                                y1={8}
                                x2={xOf(clampedEnd)}
                                y2={yOf(0)}
                                stroke={accent}
                                strokeWidth={1.5}
                                opacity={0.45}
                            />
                            <Circle cx={xOf(clampedEnd)} cy={yOf(powerAt(clampedEnd))} r={10} fill={accent} opacity={0.22} />
                            <Circle cx={xOf(clampedEnd)} cy={yOf(powerAt(clampedEnd))} r={5.5} fill={accent} />
                        </>
                    ) : (
                        <>
                            <Path
                                d={timeLine || 'M0 0'}
                                fill="none"
                                stroke={accent}
                                strokeWidth={3.5}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                            {history.length ? (
                                <Circle
                                    cx={padL + plotW}
                                    cy={yOf(history[history.length - 1].powerKw / peak)}
                                    r={5.5}
                                    fill={accent}
                                />
                            ) : null}
                        </>
                    )}

                    <Line x1={padL} y1={yOf(0)} x2={padL + plotW} y2={yOf(0)} stroke={colors.border} strokeWidth={1.5} />

                    {mode === 'speed'
                        ? [0, 20, 40, 60, 80, 100].map((p) => (
                              <SvgText
                                  key={p}
                                  x={xOf(p)}
                                  y={H - 6}
                                  fontSize="11"
                                  fill={colors.textMuted}
                                  textAnchor="middle"
                                  fontWeight="600"
                              >
                                  {p}%
                              </SvgText>
                          ))
                        : history
                              .filter((_, i) => i % 2 === 0)
                              .map((h, i, arr) => (
                                  <SvgText
                                      key={`${h.time}-${i}`}
                                      x={padL + (i / Math.max(1, arr.length - 1)) * plotW}
                                      y={H - 6}
                                      fontSize="11"
                                      fill={colors.textMuted}
                                      textAnchor="middle"
                                      fontWeight="600"
                                  >
                                      {h.time}
                                  </SvgText>
                              ))}
                </Svg>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {
        width: '100%',
        marginTop: 4,
    },
});
