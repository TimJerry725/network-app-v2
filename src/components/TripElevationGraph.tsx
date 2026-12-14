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

function shortPlaceName(label: string, max = 16): string {
    const clean = label.replace(/Hydra\s+Charging\s+Station\s*/i, '').trim() || label;
    return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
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
 * Horizontally scrollable Trip Elevation Profile SVG chart rendered inside the collapsible Trip Planner section.
 * Features a pinned Y-axis, wide scrollable terrain curve, top charger markers, and place names along the route.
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
    const [viewportW, setViewportW] = useState(0);

    const safeDist = Math.max(1, totalDistanceKm);
    const safePoints = useMemo(() => {
        if (waypoints.length >= 2) return waypoints;
        return [
            { id: 'origin', label: 'Start', distanceKm: 0, altitudeM: 50, batteryPercent: 80, type: 'start' as const },
            { id: 'dest', label: 'Destination', distanceKm: safeDist, altitudeM: 50, batteryPercent: 50, type: 'destination' as const },
        ];
    }, [waypoints, safeDist]);

    const { rawMin, rawMax, axisMin, axisMax, yLevels } = useMemo(() => {
        const alts = safePoints.map((w) => w.altitudeM);
        const minVal = Math.min(...alts);
        const maxVal = Math.max(...alts);
        const rawSpan = maxVal - minVal;
        const padBottom = Math.min(minVal, Math.max(25, Math.round(rawSpan * 0.25)));
        const padTop = Math.max(40, Math.round(rawSpan * 0.25));
        const aMin = Math.max(0, Math.floor((minVal - padBottom) / 10) * 10);
        const rawMaxTarget = Math.ceil((maxVal + padTop) / 10) * 10;
        const step = Math.max(20, Math.ceil((rawMaxTarget - aMin) / 4 / 10) * 10);
        const ensuredMax = aMin + step * 4;
        return {
            rawMin: Math.round(minVal),
            rawMax: Math.round(maxVal),
            axisMin: aMin,
            axisMax: ensuredMax,
            yLevels: [ensuredMax, aMin + step * 3, aMin + step * 2, aMin + step, aMin],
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

    const Y_AXIS_W = 46;
    const H = 196;
    const padX = 52;
    const padT = 48;
    const padB = 38;
    const scrollAreaW = Math.max(1, viewportW - Y_AXIS_W);
    const canvasW = Math.max(scrollAreaW, Math.max(540, safePoints.length * 165));
    const plotW = Math.max(1, canvasW - padX * 2);
    const plotH = Math.max(1, H - padT - padB);
    const baselineY = padT + plotH;

    const xOf = (km: number) => padX + (Math.max(0, Math.min(safeDist, km)) / safeDist) * plotW;
    const yOf = (altM: number) => {
        const span = Math.max(1, axisMax - axisMin);
        const frac = (altM - axisMin) / span;
        return padT + (1 - Math.max(0, Math.min(1, frac))) * plotH;
    };

    const verticalTicksKm = useMemo(() => {
        const targetCount = Math.max(4, Math.min(18, Math.round(plotW / 72)));
        const rawStep = safeDist / targetCount;
        const niceSteps = [5, 10, 20, 25, 50, 75, 100, 150, 200];
        const step = niceSteps.find((s) => s >= rawStep) ?? Math.ceil(rawStep / 50) * 50;
        const ticks: number[] = [0];
        for (let d = step; d < safeDist - step * 0.25; d += step) {
            ticks.push(d);
        }
        ticks.push(Math.round(safeDist));
        return ticks;
    }, [safeDist, plotW]);

    const coords = curveSamples.map((s) => ({
        x: xOf(s.distanceKm),
        y: yOf(s.altitudeM),
        waypoint: s.waypoint,
    }));
    const { lineD, areaD } = buildTerrainPaths(coords, baselineY);
    const waypointCoords = useMemo(() => coords.filter((p) => Boolean(p.waypoint)), [coords]);

    const stopMarkers = useMemo(() => {
        if (viewportW <= 40) return [];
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
            const badgeX = Math.max(8, Math.min(canvasW - 8 - badgeW, idealX));
            let badgeY = 23;

            for (const prev of placed) {
                const overlapX = badgeX < prev.badgeX + prev.badgeW + 4 && badgeX + badgeW + 4 > prev.badgeX;
                const overlapY = Math.abs(badgeY - prev.badgeY) < badgeH + 2;
                if (overlapX && overlapY) {
                    badgeY = prev.badgeY >= 14 ? 2 : 23;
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
    }, [coords, viewportW, canvasW]);

    const gridColor = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)';
    const axisColor = isDark ? 'rgba(255,255,255,0.32)' : 'rgba(15,23,42,0.28)';
    const labelColor = colors.textMuted;
    const climbNote =
        netDeltaM >= 250
            ? `Steep ascent (+${netDeltaM}m) • reserve extra battery for climbing`
            : netDeltaM <= -250
            ? `Net descent (${netDeltaM}m) • regenerative braking boosts range`
            : `Peak altitude ${rawMax}m • min ${rawMin}m along route`;

    return (
        <View style={[styles.card, style]}>
            <View style={styles.headRow}>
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
                <ThemedText style={[styles.swipeHint, { color: colors.textMuted }]}>Swipe graph ↔</ThemedText>
            </View>

            <View
                style={styles.chartRow}
                onLayout={(e) => {
                    const w = Math.floor(e.nativeEvent.layout.width);
                    if (w > 0 && w !== viewportW) setViewportW(w);
                }}
            >
                {viewportW > 60 ? (
                    <>
                        {/* Fixed Left Y-Axis with spine, ticks & altitude levels */}
                        <Svg width={Y_AXIS_W} height={H}>
                            <Line
                                x1={Y_AXIS_W - 0.75}
                                y1={padT}
                                x2={Y_AXIS_W - 0.75}
                                y2={baselineY}
                                stroke={axisColor}
                                strokeWidth={1.25}
                            />
                            {yLevels.map((val) => {
                                const y = yOf(val);
                                return (
                                    <G key={`yaxis-${val}`}>
                                        <Line
                                            x1={Y_AXIS_W - 4.5}
                                            y1={y}
                                            x2={Y_AXIS_W}
                                            y2={y}
                                            stroke={axisColor}
                                            strokeWidth={1.1}
                                        />
                                        <SvgText
                                            x={Y_AXIS_W - 7}
                                            y={y + 3.5}
                                            fill={labelColor}
                                            fontSize={9}
                                            fontWeight="600"
                                            textAnchor="end"
                                        >
                                            {val}m
                                        </SvgText>
                                    </G>
                                );
                            })}
                        </Svg>

                        {/* Horizontally Scrollable Terrain Curve & Place Markers */}
                        <ScrollView
                            horizontal
                            nestedScrollEnabled
                            showsHorizontalScrollIndicator
                            style={{ flex: 1 }}
                            contentContainerStyle={{ width: canvasW }}
                        >
                            <Svg width={canvasW} height={H}>
                                <Defs>
                                    <SvgGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                                        <Stop offset="0" stopColor={accentColor} stopOpacity="0.34" />
                                        <Stop offset="1" stopColor={accentColor} stopOpacity="0.03" />
                                    </SvgGradient>
                                </Defs>

                                {/* Vertical distance grid lines + X-axis ticks */}
                                {verticalTicksKm.map((km, idx) => {
                                    const gx = xOf(km);
                                    const clearOfWp = waypointCoords.every((wp) => Math.abs(wp.x - gx) >= 66);
                                    return (
                                        <G key={`vgrid-${idx}-${km}`}>
                                            <Line
                                                x1={gx}
                                                y1={padT}
                                                x2={gx}
                                                y2={baselineY}
                                                stroke={gridColor}
                                                strokeWidth={1}
                                                strokeDasharray="3 3"
                                            />
                                            <Line
                                                x1={gx}
                                                y1={baselineY}
                                                x2={gx}
                                                y2={baselineY + 4}
                                                stroke={axisColor}
                                                strokeWidth={1}
                                            />
                                            {clearOfWp ? (
                                                <SvgText
                                                    x={gx}
                                                    y={baselineY + 13}
                                                    fill={labelColor}
                                                    fontSize={8.5}
                                                    fontWeight="600"
                                                    textAnchor="middle"
                                                >
                                                    {`${Math.round(km)} km`}
                                                </SvgText>
                                            ) : null}
                                        </G>
                                    );
                                })}

                                {/* Horizontal altitude grid lines + solid X-axis baseline */}
                                {yLevels.map((val) => {
                                    const y = yOf(val);
                                    const isBaseline = val === axisMin;
                                    return (
                                        <Line
                                            key={`hgrid-${val}`}
                                            x1={0}
                                            y1={y}
                                            x2={canvasW}
                                            y2={y}
                                            stroke={isBaseline ? axisColor : gridColor}
                                            strokeWidth={isBaseline ? 1.25 : 1}
                                            strokeDasharray={isBaseline ? undefined : '3 3'}
                                        />
                                    );
                                })}

                                {areaD ? <Path d={areaD} fill={`url(#${gradId})`} /> : null}

                                {/* Vertical guide lines linking waypoints & top pins down to X-axis */}
                                {waypointCoords
                                    .filter((p) => p.waypoint?.type !== 'stop')
                                    .map((p, idx) => (
                                        <Line
                                            key={`wpstem-${p.waypoint!.id}-${idx}`}
                                            x1={p.x}
                                            y1={p.y}
                                            x2={p.x}
                                            y2={baselineY}
                                            stroke={accentColor}
                                            strokeOpacity={0.4}
                                            strokeWidth={1.1}
                                            strokeDasharray="3 3"
                                        />
                                    ))}
                                {stopMarkers.map((m) => (
                                    <Line
                                        key={`stem-${m.id}`}
                                        x1={m.pointX}
                                        y1={m.badgeY + m.badgeH}
                                        x2={m.pointX}
                                        y2={baselineY}
                                        stroke={stopAccentColor}
                                        strokeOpacity={0.65}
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

                                {/* Curve waypoint points & place labels underneath */}
                                {waypointCoords.map((p, idx) => {
                                    const wp = p.waypoint!;
                                    const dotFill =
                                        wp.type === 'start'
                                            ? accentColor
                                            : wp.type === 'stop'
                                            ? stopAccentColor
                                            : isDark
                                            ? '#FFFFFF'
                                            : '#0F172A';
                                    const placeText = shortPlaceName(wp.label, 16);
                                    const metaText = `${Math.round(wp.distanceKm)} km • ${Math.round(wp.altitudeM)}m`;
                                    return (
                                        <G key={`wp-${wp.id}-${idx}`}>
                                            {wp.type === 'stop' ? (
                                                <Circle
                                                    cx={p.x}
                                                    cy={p.y}
                                                    r={8}
                                                    fill={stopAccentColor}
                                                    fillOpacity={0.26}
                                                />
                                            ) : null}
                                            <Circle
                                                cx={p.x}
                                                cy={p.y}
                                                r={wp.type === 'stop' ? 4.75 : 4}
                                                fill={dotFill}
                                                stroke={isDark ? '#111827' : '#FFFFFF'}
                                                strokeWidth={2}
                                            />
                                            <SvgText
                                                x={p.x}
                                                y={baselineY + 16}
                                                fill={colors.text}
                                                fontSize={10}
                                                fontWeight="700"
                                                textAnchor="middle"
                                            >
                                                {placeText}
                                            </SvgText>
                                            <SvgText
                                                x={p.x}
                                                y={baselineY + 29}
                                                fill={labelColor}
                                                fontSize={9}
                                                fontWeight="600"
                                                textAnchor="middle"
                                            >
                                                {metaText}
                                            </SvgText>
                                        </G>
                                    );
                                })}

                                {/* Top charger marker badges above each stop on the elevation curve */}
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
                                                rx={9.5}
                                                fill="#0B0B0F"
                                                stroke={stopAccentColor}
                                                strokeWidth={1.5}
                                            />
                                            <Path d={boltPath} fill={stopAccentColor} />
                                            <SvgText
                                                x={m.badgeX + 21}
                                                y={m.badgeY + 13}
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
                            </Svg>
                        </ScrollView>
                    </>
                ) : null}
            </View>

            <ThemedText style={[styles.note, { color: colors.textMuted }]}>
                {climbNote}
            </ThemedText>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        borderRadius: 16,
        padding: 12,
    },
    headRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        marginBottom: 4,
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
    swipeHint: {
        fontFamily: FONT_FAMILIES.semiBold,
        fontSize: 11,
    },
    chartRow: {
        flexDirection: 'row',
        height: 188,
    },
    note: {
        fontFamily: FONT_FAMILIES.medium,
        fontSize: 11.5,
        marginTop: 6,
        lineHeight: 16,
    },
});
