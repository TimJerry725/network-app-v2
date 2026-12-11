import React, { useMemo, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ChevronLeft, Clock3, Heart, MapPin, Route as RouteIcon, Trash2, Zap } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { MOCK_STATIONS, getRecommendedConnector } from '../../constants/Stations';
import { useVehicles } from '../../context/VehicleContext';
import { useFavorites } from '../../context/FavoritesContext';
import { useIndiaChargingStations } from '../../hooks/useIndiaChargingStations';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useSavedTrips, SavedTrip } from '../../context/SavedTripsContext';
import { Segmented } from '../../components/stack/StackKit';
import { Glass, GlassBackdrop, GlassButton } from '../../components/glass/Glass';
import { FONT_FAMILIES } from '../../constants/Tokens';

function fmtDur(mins?: number) {
    if (!mins) return '—';
    const h = Math.floor(mins / 60);
    const m = Math.round(mins % 60);
    return h > 0 ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`;
}

/** Saved (iOS 27 style): large title, white grouped cards, tinted SF icon tiles. */
export default function FavoritesScreen({ navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const { selectedVehicle } = useVehicles();
    const { isFavorite, toggleFavorite } = useFavorites();
    const { stations: allStations } = useIndiaChargingStations();
    const { savedTrips, removeTrip } = useSavedTrips();
    const [tab, setTab] = useState<'stations' | 'trips'>('stations');

    const stationsList = useMemo(() => {
        const byId = new Map<string, (typeof MOCK_STATIONS)[number]>();
        for (const s of MOCK_STATIONS) byId.set(s.id, s);
        for (const s of allStations ?? []) byId.set(s.id, s);
        return Array.from(byId.values())
            .filter((s) => isFavorite(s.id))
            .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    }, [allStations, isFavorite]);

    const tint = colors.primarySoft;
    const light = () => {
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    };

    const pillBg = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.62)';

    const empty = (icon: React.ReactNode, title: string, body: string) => (
        <View style={styles.empty}>
            <Glass radius={38} style={styles.emptyIcon}>{icon}</Glass>
            <ThemedText style={[styles.emptyTitle, { color: colors.text }]}>{title}</ThemedText>
            <ThemedText style={[styles.emptyBody, { color: colors.textMuted }]}>{body}</ThemedText>
        </View>
    );

    return (
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
            <GlassBackdrop />
            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                <View style={styles.headerRow}>
                    <GlassButton
                        label="Back"
                        size={44}
                        onPress={() =>
                            navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main', { screen: 'Map' })
                        }
                    >
                        <ChevronLeft size={22} color={colors.text} strokeWidth={2.5} />
                    </GlassButton>
                    <ThemedText
                        style={[styles.title, { color: colors.text }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                    >
                        Favourites
                    </ThemedText>
                </View>
                <ThemedText style={[styles.subtitle, { color: colors.textMuted }]}>Your favourite stations and trips</ThemedText>

                <View style={{ marginBottom: 16 }}>
                    <Segmented
                        options={[
                            { value: 'stations', label: `Stations · ${stationsList.length}` },
                            { value: 'trips', label: `Trips · ${savedTrips.length}` },
                        ]}
                        value={tab}
                        onChange={setTab}
                    />
                </View>

                {tab === 'trips' &&
                    (savedTrips.length === 0
                        ? empty(<RouteIcon size={34} color={colors.textMuted} />, 'No saved trips yet', 'Plan a trip and tap Save trip to keep it here.')
                        : savedTrips.map((trip: SavedTrip) => (
                              <TouchableOpacity
                                  key={trip.id}
                                  activeOpacity={0.85}
                                  accessibilityRole="button"
                                  accessibilityLabel={`Open trip ${trip.origin?.name} to ${trip.destination?.name}`}
                                  onPress={() => {
                                      light();
                                      navigation.navigate('Explore', { openTrip: trip });
                                  }}
                                  style={styles.cardWrap}
                              >
                                  <Glass radius={26} interactive style={styles.card}>
                                  <View style={styles.row}>
                                      <View style={[styles.tile, { backgroundColor: tint }]}>
                                          <RouteIcon size={22} color={colors.primary} />
                                      </View>
                                      <View style={styles.flex}>
                                          <ThemedText style={[styles.name, { color: colors.text }]} numberOfLines={2}>
                                              {trip.origin?.name} → {trip.destination?.name}
                                          </ThemedText>
                                          <ThemedText style={[styles.meta, { color: colors.textMuted }]}>{trip.routeTag ?? 'Trip'} route</ThemedText>
                                      </View>
                                      <TouchableOpacity
                                          accessibilityRole="button"
                                          accessibilityLabel="Remove saved trip"
                                          hitSlop={8}
                                          style={[styles.round, { backgroundColor: 'rgba(255,59,48,0.12)' }]}
                                          onPress={() =>
                                              Alert.alert('Remove saved trip?', `${trip.origin?.name} → ${trip.destination?.name}`, [
                                                  { text: 'Cancel', style: 'cancel' },
                                                  { text: 'Remove', style: 'destructive', onPress: () => removeTrip(trip.id) },
                                              ])
                                          }
                                      >
                                          <Trash2 size={16} color={colors.error} />
                                      </TouchableOpacity>
                                  </View>
                                  <View style={styles.pills}>
                                      <View style={[styles.pill, { backgroundColor: pillBg }]}>
                                          <MapPin size={12} color={colors.textMuted} />
                                          <ThemedText style={[styles.pillText, { color: colors.text }]}>{trip.distanceKm ?? '—'} km</ThemedText>
                                      </View>
                                      <View style={[styles.pill, { backgroundColor: pillBg }]}>
                                          <Clock3 size={12} color={colors.textMuted} />
                                          <ThemedText style={[styles.pillText, { color: colors.text }]}>{fmtDur(trip.durationMins)}</ThemedText>
                                      </View>
                                  </View>
                                  </Glass>
                              </TouchableOpacity>
                          )))}

                {tab === 'stations' &&
                    (stationsList.length === 0
                        ? empty(<Heart size={34} color={colors.textMuted} />, 'No favorites yet', 'Tap the heart on any charging station to save it here.')
                        : stationsList.map((station) => {
                              const connector = getRecommendedConnector(station, selectedVehicle?.connectorType);
                              const isFav = isFavorite(station.id);
                              return (
                                  <TouchableOpacity
                                      key={station.id}
                                      activeOpacity={0.85}
                                      onPress={() => {
                                          light();
                                          navigation.navigate('StationDetails', { stationId: station.id });
                                      }}
                                      style={styles.cardWrap}
                                  >
                                      <Glass radius={26} interactive style={styles.card}>
                                      <View style={styles.row}>
                                          <View style={[styles.tile, { backgroundColor: tint }]}>
                                              <Zap size={22} color={colors.primary} fill={colors.primary} />
                                          </View>
                                          <View style={styles.flex}>
                                              <ThemedText style={[styles.name, { color: colors.text }]} numberOfLines={1}>{station.name}</ThemedText>
                                              <ThemedText style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
                                                  {station.distanceKm} km away{station.etaMinutes ? ` · ${station.etaMinutes} min` : ''}
                                              </ThemedText>
                                          </View>
                                          <TouchableOpacity
                                              accessibilityRole="button"
                                              accessibilityLabel={isFav ? 'Remove from favorites' : 'Add to favorites'}
                                              hitSlop={8}
                                              style={[styles.round, { backgroundColor: 'rgba(255,59,48,0.12)' }]}
                                              onPress={() => {
                                                  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                                  toggleFavorite(station.id);
                                              }}
                                          >
                                              <Heart size={16} color={colors.error} fill={isFav ? colors.error : 'none'} />
                                          </TouchableOpacity>
                                      </View>
                                      <View style={styles.pills}>
                                          <View style={[styles.pill, { backgroundColor: pillBg }]}>
                                              <ThemedText style={[styles.pillText, { color: colors.text }]}>
                                                  {connector.type} · {connector.power} kW
                                              </ThemedText>
                                          </View>
                                          <ThemedText style={[styles.price, { color: colors.primary }]}>₹{connector.pricePerKWh.toFixed(0)}/kWh</ThemedText>
                                      </View>
                                      </Glass>
                                  </TouchableOpacity>
                              );
                          }))}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1 },
    content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 140 },
    headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, marginBottom: 4 },
    title: { flex: 1, minWidth: 0, fontFamily: FONT_FAMILIES.extraBold, fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.6 },
    subtitle: { fontFamily: FONT_FAMILIES.medium, fontSize: 14, fontWeight: '500', marginTop: 2, marginBottom: 14 },
    cardWrap: { marginBottom: 12 },
    card: { padding: 16 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    flex: { flex: 1 },
    tile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    name: { fontSize: 17, fontWeight: '700' },
    meta: { fontSize: 14, fontWeight: '500', marginTop: 2.0 },
    round: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    pills: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 },
    pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, height: 30, borderRadius: 15 },
    pillText: { fontSize: 13, fontWeight: '600' },
    price: { marginLeft: 'auto', fontSize: 15, fontWeight: '700' },
    empty: { alignItems: 'center', paddingVertical: 64, paddingHorizontal: 28 },
    emptyIcon: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
    emptyTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 22, fontWeight: '800', marginBottom: 8 },
    emptyBody: { fontSize: 15, textAlign: 'center', lineHeight: 21 },
});
