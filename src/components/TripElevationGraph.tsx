import React, { useId, useMemo, useState } from 'react';
import { ScrollView, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, {
    Circle,
    Defs,
    G,
    LinearGradient as SvgGradient,
    Line,
    Path,
    Polygon,
    Rect,
    Stop,
    Text as SvgText,
} from 'react-native-svg';
import { ElevationWaypoint } from '../constants/TripPlanner';
import { ThemedText } from './ThemedText';
import { FONT_FAMILIES } from '../constants/Tokens';
import { useAppTheme } from '../hooks/useAppTheme';

export interface TripElevationGraphProps {
    waypoints: ElevationWaypoint[];
    totalDistanceKm: number;
    gainM: number;
    lossM: number;
    netDeltaM: number;
    accentColor?: string;
    stopAccentColor?: string;
    style?: StyleProp<ViewStyle>;
}

/**
 * Computes clean cubic Bezier SVG path segments through normalized terrain points
 * so the elevation curve looks smooth and passes cleanly through every waypoint.
 */
function buildTerrainPaths(
    pts: { x: number; y: number }[],
    baselineY: number
): { lineD: string; areaD: string } {
    if (pts.length === 0) return { lineD: '', areaD: '' };
    if (pts.length === 1) {
        const p = pts[0];
        const lineD = `M${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
        return { lineD, areaD: `${lineD} L${p.x.toFixed(1)} ${baselineY.toFixed(1)} Z` };
    }

    let lineD = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const cx = (prev.x + curr.x) / 2;
        lineD += ` C${cx.toFixed(1)} ${prev.y.toFixed(1)} ${cx.toFixed(1)} ${curr.y.toFixed(1)} ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    }
    const last = pts[pts.length - 1];
    const first = pts[0];
    const areaD = `${lineD} L${last.x.toFixed(1)} ${baselineY.toFixed(1)} L${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
    return { lineD, areaD };
}

/**
 * Interactive-style Trip Elevation Profile SVG chart rendered inside the Trip Planner sheet.
 * Displays terrain altitude (m) across trip distance (km), gain/loss badges, EV climb impact, and milestone altitudes.
 */
export function TripElevationGraph({
    waypoints,
    totalDistanceKm,
    gainM,
    lossM,
    netDeltaM,
    accentColor = '#273A92',
    stopAccentColor = '#6FBE44',
    style,
}: TripElevationGraphProps) {
    const { colors, isDark } = useAppTheme();
    const rawId = useId();
    const gradId = `elevFill_${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const [chartW, setChartW] = useState(0);

    const safeDist = Math.max(1, totalDistanceKm);
    const safePoints = useMemo(() => {
        if (waypoints.length >= 2) return waypoints;
        return [
            { id: 'origin', label: 'Start', distanceKm: 0, altitudeM: 50, batteryPercent: 80, type: 'start' as const },
            { id: 'dest', label: 'Destination', distanceKm: safeDist, altitudeM: 50, batteryPercent: 50, type: 'destination' as const },
        ];
    }, [waypoints, safeDist]);

    const { rawMin, rawMax, axisMin, axisMax, axisMid } = useMemo(() => {
        const alts = safePoints.map((w) => w.altitudeM);
        const minVal = Math.min(...alts);
        const maxVal = Math.max(...alts);
        const rawSpan = maxVal - minVal;
        const padBottom = Math.min(minVal, Math.max(25, Math.round(rawSpan * 0.25)));
        const padTop = Math.max(40, Math.round(rawSpan * 0.25));
        const aMin = Math.max(0, Math.floor((minVal - padBottom) / 10) * 10);
        const aMax = Math.ceil((maxVal + padTop) / 10) * 10;
        const ensuredMax = aMax - aMin < 80 ? aMin + 80 : aMax;
        return {
            rawMin: Math.round(minVal),
            rawMax: Math.round(maxVal),
            axisMin: aMin,
            axisMax: ensuredMax,
            axisMid: Math.round((aMin + ensuredMax) / 2),
        };
    }, [safePoints]);

    // Enrich terrain curve subtly between sparse distant points while pinning exact waypoints
    const curveSamples = useMemo(() => {
        const samples: { distanceKm: number; altitudeM: number; waypoint?: ElevationWaypoint }[] = [];
        for (let i = 0; i < safePoints.length; i++) {
            const curr = safePoints[i];
            if (i > 0) {
                const prev = safePoints[i - 1];
                const segDist = curr.distanceKm - prev.distanceKm;
                if (segDist > 40) {
                    const altDiff = curr.altitudeM - prev.altitudeM;
                    const midDist = prev.distanceKm + segDist * 0.5;
                    const ridgeOffset =
                        Math.abs(altDiff) > 250
                            ? -Math.round(altDiff * 0.08)
                            : Math.round(Math.min(28, segDist * 0.12));
                    const midAlt = Math.max(0, Math.round((prev.altitudeM + curr.altitudeM) / 2 + ridgeOffset));
                    samples.push({ distanceKm: midDist, altitudeM: midAlt });
                }
            }
            samples.push({ distanceKm: curr.distanceKm, altitudeM: curr.altitudeM, waypoint: curr });
        }
        return samples;
    }, [safePoints]);

    const H = 166;
    const padL = 42;
    const padR = 14;
    const padT = 48;
    const padB = 22;
    const plotW = Math.max(1, chartW - padL - padR);
    const plotH = Math.max(1, H - padT - padB);
    const baselineY = padT + plotH;

    const xOf = (km: number) => padL + (Math.max(0, Math.min(safeDist, km)) / safeDist) * plotW;
    const yOf = (altM: number) => {
        const span = Math.max(1, axisMax - axisMin);
        const frac = (altM - axisMin) / span;
        return padT + (1 - Math.max(0, Math.min(1, frac))) * plotH;
    };

    const coords = curveSamples.map((s) => ({
        x: xOf(s.distanceKm),
        y: yOf(s.altitudeM),
        waypoint: s.waypoint,
    }));
    const { lineD, areaD } = buildTerrainPaths(coords, baselineY);

    // Precompute non-overlapping charger marker positions above each stop point on the curve
    const stopMarkers = useMemo(() => {
        if (chartW <= 40) return [];
        const rawStops = coords
            .filter((p) => p.waypoint?.type === 'stop')
            .map((p, idx) => ({ ...p, stopIndex: idx + 1, wp: p.waypoint! }));

        const placed: {
            id: string;
            stopIndex: number;
            wp: ElevationWaypoint;
            pointX: number;
            pointY: number;
            badgeX: number;
            badgeY: number;
            badgeW: number;
            badgeH: number;
        }[] = [];

        rawStops.forEach((item) => {
            const badgeW = 64;
            const badgeH = 19;
            const idealX = item.x - badgeW / 2;
            const badgeX = Math.max(padL, Math.min(chartW - padR - badgeW, idealX));
            // Sit along the top band of the elevation graph and stagger into upper lane if horizontal collision occurs
            let badgeY = 24;

            for (const prev of placed) {
                const overlapX = badgeX < prev.badgeX + prev.badgeW + 4 && badgeX + badgeW + 4 > prev.badgeX;
                const overlapY = Math.abs(badgeY - prev.badgeY) < badgeH + 2;
                if (overlapX && overlapY) {
                    badgeY = prev.badgeY >= 14 ? 2 : 24;
                }
            }

            placed.push({
                id: `${item.wp.id}-${item.stopIndex}`,
                stopIndex: item.stopIndex,
                wp: item.wp,
                pointX: item.x,
                pointY: item.y,
                badgeX,
                badgeY,
                badgeW,
                badgeH,
            });
        });

        return placed;
    }, [coords, chartW, padL, padR, padT]);

    const gridColor = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.08)';
    const labelColor = colors.textMuted;
    const climbNote =
        netDeltaM >= 250
            ? `Steep ascent (+${netDeltaM}m) • reserve extra battery for climbing`
            : netDeltaM <= -250
            ? `Net descent (${netDeltaM}m) • regenerative braking boosts range`
            : `Peak altitude ${rawMax}m • balanced highway terrain`;

    return (
        <View style={[styles.card, style]}>
            <View style={styles.headRow}>
                <ThemedText style={[styles.title, { color: colors.text }]}>Elevation Profile</ThemedText>
                <View style={styles.statPills}>
                    <View style={[styles.statPill, { backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : 'rgba(245,158,11,0.12)' }]}>
                        <ThemedText style={[styles.statText, { color: isDark ? '#FCD34D' : '#B45309' }]}>
                            ↑ {gainM} m
                        </ThemedText>
                    </View>
                    <View style={[styles.statPill, { backgroundColor: isDark ? 'rgba(34,197,94,0.16)' : 'rgba(34,197,94,0.12)' }]}>
                        <ThemedText style={[styles.statText, { color: isDark ? '#86EFAC' : '#15803D' }]}>
                            ↓ {lossM} m
                        </ThemedText>
                    </View>
                </View>
            </View>

            <View
                style={{ height: H, marginTop: 6 }}
                onLayout={(e) => {
                    const w = Math.floor(e.nativeEvent.layout.width);
                    if (w > 0 && w !== chartW) setChartW(w);
                }}
            >
                {chartW > 40 ? (
                    <Svg width={chartW} height={H}>
                        <Defs>
                            <SvgGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                                <Stop offset="0" stopColor={accentColor} stopOpacity="0.34" />
                                <Stop offset="1" stopColor={accentColor} stopOpacity="0.03" />
                            </SvgGradient>
                        </Defs>

                        {[
                            { val: axisMax, y: yOf(axisMax) },
                            { val: axisMid, y: yOf(axisMid) },
                            { val: axisMin, y: yOf(axisMin) },
                        ].map((g) => (
                            <React.Fragment key={`grid-${g.val}`}>
                                <Line
                                    x1={padL}
                                    y1={g.y}
                                    x2={chartW - padR}
                                    y2={g.y}
                                    stroke={gridColor}
                                    strokeWidth={1}
                                    strokeDasharray="3 4"
                                />
                                <SvgText
                                    x={padL - 6}
                                    y={g.y + 3.5}
                                    fill={labelColor}
                                    fontSize={9.5}
                                    fontWeight="600"
                                    textAnchor="end"
                                >
                                    {g.val}m
                                </SvgText>
                            </React.Fragment>
                        ))}

                        {areaD ? <Path d={areaD} fill={`url(#${gradId})`} /> : null}

                        {/* Vertical charger guide lines from top marker down through the curve point */}
                        {stopMarkers.map((m) => (
                            <Line
                                key={`stem-${m.id}`}
                                x1={m.pointX}
                                y1={m.badgeY + m.badgeH}
                                x2={m.pointX}
                                y2={baselineY}
                                stroke={stopAccentColor}
                                strokeOpacity={0.55}
                                strokeWidth={1.25}
                                strokeDasharray="3 3"
                            />
                        ))}

                        {lineD ? (
                            <Path
                                d={lineD}
                                fill="none"
                                stroke={accentColor}
                                strokeWidth={2.5}
                                strokeLinecap="round"
                            />
                        ) : null}

                        {coords
                            .filter((p) => Boolean(p.waypoint))
                            .map((p, idx) => {
                                const wp = p.waypoint!;
                                if (wp.type === 'stop') {
                                    return (
                                        <G key={`wp-dot-${wp.id}-${idx}`}>
                                            <Circle
                                                cx={p.x}
                                                cy={p.y}
                                                r={8}
                                                fill={stopAccentColor}
                                                fillOpacity={0.26}
                                            />
                                            <Circle
                                                cx={p.x}
                                                cy={p.y}
                                                r={4.75}
                                                fill={stopAccentColor}
                                                stroke={isDark ? '#111827' : '#FFFFFF'}
                                                strokeWidth={2}
                                            />
                                        </G>
                                    );
                                }
                                const dotFill =
                                    wp.type === 'start'
                                        ? accentColor
                                        : isDark
                                        ? '#FFFFFF'
                                        : '#0F172A';
                                return (
                                    <Circle
                                        key={`wp-dot-${wp.id}-${idx}`}
                                        cx={p.x}
                                        cy={p.y}
                                        r={4}
                                        fill={dotFill}
                                        stroke={isDark ? '#111827' : '#FFFFFF'}
                                        strokeWidth={1.75}
                                    />
                                );
                            })}

                        {/* Charger marker badges anchored above each stop point on the elevation curve */}
                        {stopMarkers.map((m) => {
                            const boltX = m.badgeX + 8;
                            const boltY = m.badgeY + 4;
                            const boltPath = `M${boltX + 4.5} ${boltY} L${boltX} ${boltY + 6.5} L${boltX + 3.5} ${boltY + 6.5} L${boltX + 2.5} ${boltY + 12} L${boltX + 8} ${boltY + 5} L${boltX + 4.2} ${boltY + 5} Z`;
                            const ptrX = Math.max(m.badgeX + 10, Math.min(m.badgeX + m.badgeW - 10, m.pointX));
                            const ptrY = m.badgeY + m.badgeH;
                            return (
                                <G key={`marker-${m.id}`}>
                                    <Polygon
                                        points={`${ptrX - 4},${ptrY - 1} ${ptrX + 4},${ptrY - 1} ${ptrX},${ptrY + 4}`}
                                        fill="#0B0B0F"
                                    />
                                    <Rect
                                        x={m.badgeX}
                                        y={m.badgeY}
                                        width={m.badgeW}
                                        height={m.badgeH}
                                        rx={10}
                                        fill="#0B0B0F"
                                        stroke={stopAccentColor}
                                        strokeWidth={1.5}
                                    />
                                    <Path d={boltPath} fill={stopAccentColor} />
                                    <SvgText
                                        x={m.badgeX + 21}
                                        y={m.badgeY + 13.5}
                                        fill="#FFFFFF"
                                        fontSize={10}
                                        fontWeight="800"
                                        textAnchor="start"
                                    >
                                        {`Stop ${m.stopIndex}`}
                                    </SvgText>
                                </G>
                            );
                        })}

                        <SvgText x={padL} y={H - 4} fill={labelColor} fontSize={9.5} fontWeight="600" textAnchor="start">
                            0 km
                        </SvgText>
                        <SvgText
                            x={padL + plotW / 2}
                            y={H - 4}
                            fill={labelColor}
                            fontSize={9.5}
                            fontWeight="600"
                            textAnchor="middle"
                        >
                            {Math.round(safeDist / 2)} km
                        </SvgText>
                        <SvgText
                            x={chartW - padR}
                            y={H - 4}
                            fill={labelColor}
                            fontSize={9.5}
                            fontWeight="600"
                            textAnchor="end"
                        >
                            {Math.round(safeDist)} km
                        </SvgText>
                    </Svg>
                ) : null}
            </View>

            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.wpChips}
            >
                {safePoints.map((wp, idx) => {
                    const dotColor =
                        wp.type === 'start'
                            ? accentColor
                            : wp.type === 'stop'
                            ? stopAccentColor
                            : isDark
                            ? '#FFFFFF'
                            : '#0F172A';
                    return (
                        <View
                            key={`wp-chip-${wp.id}-${idx}`}
                            style={[
                                styles.wpChip,
                                {
                                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)',
                                },
                            ]}
                        >
                            <View style={[styles.wpDot, { backgroundColor: dotColor }]} />
                            <ThemedText style={[styles.wpLabel, { color: colors.text }]} numberOfLines={1}>
                                {wp.type === 'start'
                                    ? `Start · ${Math.round(wp.altitudeM)}m`
                                    : wp.type === 'destination'
                                    ? `End · ${Math.round(wp.altitudeM)}m`
                                    : `Stop ${idx}: ${wp.label} · ${Math.round(wp.altitudeM)}m`}
                            </ThemedText>
                        </View>
                    );
                })}
            </ScrollView>

            <ThemedText style={[styles.note, { color: colors.textMuted }]}>
                {climbNote} (min {rawMin}m • max {rawMax}m)
            </ThemedText>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        borderRadius: 16,
        padding: 14,
    },
    headRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    title: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 14.5,
    },
    statPills: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    statPill: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    statText: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 11,
    },
    wpChips: {
        flexDirection: 'row',
        gap: 6,
        marginTop: 8,
    },
    wpChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    wpDot: {
        width: 7,
        height: 7,
        borderRadius: 3.5,
    },
    wpLabel: {
        fontFamily: FONT_FAMILIES.semiBold,
        fontSize: 11,
    },
    note: {
        fontFamily: FONT_FAMILIES.medium,
        fontSize: 11.5,
        marginTop: 8,
        lineHeight: 16,
    },
});
