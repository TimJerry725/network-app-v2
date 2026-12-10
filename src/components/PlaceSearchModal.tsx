import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Keyboard,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    TextInputInstance,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { LocateFixed, MapPin, Plug, Search, X } from './sf/icons';
import { ThemedText } from './ThemedText';
import { TextInput } from './ThemedTextInput';
import { Glass, GlassButton } from './glass/Glass';
import { useAppTheme } from '../hooks/useAppTheme';
import { FONT_FAMILIES } from '../constants/Tokens';
import { Station } from '../constants/Stations';
import { TripLocation } from '../constants/TripPlanner';
import { PlaceSuggestion, getPlaceCoordinates, searchPlaceSuggestions } from '../services/googlePlaces';

function tap() {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export type PlaceSearchModalProps = {
    visible: boolean;
    onClose: () => void;
    placeholder?: string;
    initialQuery?: string;
    bias?: { latitude: number; longitude: number };
    variant?: 'glass' | 'bento';
    stations?: Station[];
    localLocations?: TripLocation[];
    showCurrentLocation?: boolean;
    onSelectCurrentLocation?: () => void;
    onSelectPlace: (place: {
        placeId: string;
        title: string;
        subtitle: string;
        latitude: number;
        longitude: number;
    }) => void;
    onSelectStation?: (station: Station) => void;
    onSelectLocation?: (location: TripLocation) => void;
    onSubmitFallback?: (query: string) => void;
};

/**
 * Full-screen Google Maps-style place & station search modal.
 * Starts as a clean empty page with a close (X) button and streams place suggestions as the user types.
 */
export function PlaceSearchModal({
    visible,
    onClose,
    placeholder = 'Search places…',
    initialQuery = '',
    bias,
    variant = 'glass',
    stations,
    localLocations,
    showCurrentLocation = false,
    onSelectCurrentLocation,
    onSelectPlace,
    onSelectStation,
    onSelectLocation,
    onSubmitFallback,
}: PlaceSearchModalProps) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const inputRef = useRef<TextInputInstance>(null);

    const [query, setQuery] = useState(initialQuery);
    const [placeSuggestions, setPlaceSuggestions] = useState<PlaceSuggestion[]>([]);
    const [loading, setLoading] = useState(false);
    const [resolvingId, setResolvingId] = useState<string | null>(null);

    useEffect(() => {
        if (visible) {
            setQuery(initialQuery);
            setPlaceSuggestions([]);
            setResolvingId(null);
        }
    }, [visible, initialQuery]);

    useEffect(() => {
        if (!visible) return;
        const q = query.trim();
        if (q.length < 2) {
            setPlaceSuggestions([]);
            setLoading(false);
            return;
        }
        let cancelled = false;
        setLoading(true);
        const timer = setTimeout(() => {
            searchPlaceSuggestions(q, bias)
                .then((res) => {
                    if (!cancelled) setPlaceSuggestions(res);
                })
                .finally(() => {
                    if (!cancelled) setLoading(false);
                });
        }, 240);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [visible, query, bias?.latitude, bias?.longitude]);

    const matchingStations = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!stations || q.length < 2) return [];
        return stations.filter((s) => `${s.name} ${s.address}`.toLowerCase().includes(q)).slice(0, 4);
    }, [stations, query]);

    const matchingLocations = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!localLocations || q.length < 1) return [];
        return localLocations.filter((l) => `${l.label} ${l.subtitle ?? ''}`.toLowerCase().includes(q)).slice(0, 5);
    }, [localLocations, query]);

    const close = () => {
        Keyboard.dismiss();
        onClose();
    };

    const pickPlace = async (p: PlaceSuggestion) => {
        if (resolvingId) return;
        tap();
        Keyboard.dismiss();
        setResolvingId(p.placeId);
        const coords = await getPlaceCoordinates(p.placeId);
        setResolvingId(null);
        if (coords) {
            onSelectPlace({
                placeId: p.placeId,
                title: p.title,
                subtitle: p.subtitle || coords.address || '',
                latitude: coords.latitude,
                longitude: coords.longitude,
            });
            onClose();
        } else if (onSubmitFallback) {
            onSubmitFallback(p.title);
            onClose();
        }
    };

    const inputRowContent = (
        <>
            <Search size={19} color={colors.textMuted} strokeWidth={2} />
            <TextInput
                ref={inputRef}
                autoFocus
                value={query}
                onChangeText={setQuery}
                placeholder={placeholder}
                placeholderTextColor={colors.textMuted}
                autoCorrect={false}
                returnKeyType="search"
                style={[styles.input, { color: colors.text }]}
                accessibilityLabel={placeholder}
                onSubmitEditing={() => {
                    if (placeSuggestions[0]) {
                        pickPlace(placeSuggestions[0]);
                    } else if (matchingLocations[0] && onSelectLocation) {
                        tap();
                        onSelectLocation(matchingLocations[0]);
                        close();
                    } else if (matchingStations[0] && onSelectStation) {
                        tap();
                        onSelectStation(matchingStations[0]);
                        close();
                    } else if (query.trim() && onSubmitFallback) {
                        onSubmitFallback(query.trim());
                        close();
                    }
                }}
            />
            {query.length > 0 ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Clear search text"
                    onPress={() => {
                        tap();
                        setQuery('');
                    }}
                    style={[
                        styles.clearBtn,
                        { backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(120,120,128,0.14)' },
                    ]}
                >
                    <X size={15} color={colors.text} />
                </Pressable>
            ) : null}
        </>
    );

    const hasResults = placeSuggestions.length > 0 || matchingLocations.length > 0 || matchingStations.length > 0;

    return (
        <Modal visible={visible} animationType="fade" presentationStyle="fullScreen" onRequestClose={close}>
            <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
                <View style={styles.header}>
                    {variant === 'glass' ? (
                        <Glass
                            radius={28}
                            style={[styles.searchBar, { flex: 1, backgroundColor: colors.surface, paddingRight: query ? 8 : 14 }]}
                        >
                            {inputRowContent}
                        </Glass>
                    ) : (
                        <View
                            style={[
                                styles.searchBar,
                                styles.bentoBar,
                                {
                                    flex: 1,
                                    backgroundColor: colors.surface,
                                    borderColor: colors.border,
                                    paddingRight: query ? 8 : 14,
                                },
                            ]}
                        >
                            {inputRowContent}
                        </View>
                    )}

                    {variant === 'glass' ? (
                        <GlassButton label="Close search" size={44} onPress={close}>
                            <X size={20} color={colors.text} strokeWidth={2.4} />
                        </GlassButton>
                    ) : (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Close search"
                            onPress={() => {
                                tap();
                                close();
                            }}
                            style={({ pressed }) => [
                                styles.bentoCloseBtn,
                                { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
                            ]}
                        >
                            <X size={20} color={colors.text} strokeWidth={2.4} />
                        </Pressable>
                    )}
                </View>

                <ScrollView
                    style={{ flex: 1, marginTop: 10 }}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24 }}
                >
                    {showCurrentLocation && onSelectCurrentLocation ? (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Your current location"
                            onPress={() => {
                                tap();
                                onSelectCurrentLocation();
                                close();
                            }}
                            style={({ pressed }) => [
                                styles.row,
                                { borderBottomColor: colors.border, opacity: pressed ? 0.72 : 1 },
                            ]}
                        >
                            <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
                                <LocateFixed size={18} color={colors.primary} />
                            </View>
                            <View style={{ flex: 1, minWidth: 0 }}>
                                <ThemedText
                                    style={[styles.title, { color: colors.primary }]}
                                    numberOfLines={1}
                                    ellipsizeMode="tail"
                                    adjustsFontSizeToFit={false}
                                >
                                    Your current location
                                </ThemedText>
                                <ThemedText
                                    style={[styles.sub, { color: colors.textMuted }]}
                                    numberOfLines={1}
                                    ellipsizeMode="tail"
                                    adjustsFontSizeToFit={false}
                                >
                                    Use GPS location
                                </ThemedText>
                            </View>
                        </Pressable>
                    ) : null}

                    {loading && !hasResults ? (
                        <View style={styles.centerState}>
                            <ActivityIndicator color={colors.primary} />
                        </View>
                    ) : null}

                    {placeSuggestions.map((p) => (
                        <Pressable
                            key={p.placeId}
                            accessibilityRole="button"
                            accessibilityLabel={`${p.title}${p.subtitle ? `, ${p.subtitle}` : ''}`}
                            onPress={() => pickPlace(p)}
                            style={({ pressed }) => [
                                styles.row,
                                { borderBottomColor: colors.border, opacity: pressed || resolvingId === p.placeId ? 0.7 : 1 },
                            ]}
                        >
                            <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
                                {resolvingId === p.placeId ? (
                                    <ActivityIndicator size="small" color={colors.primary} />
                                ) : (
                                    <MapPin size={18} color={colors.primary} />
                                )}
                            </View>
                            <View style={{ flex: 1, minWidth: 0 }}>
                                <ThemedText
                                    style={[styles.title, { color: colors.text }]}
                                    numberOfLines={1}
                                    ellipsizeMode="tail"
                                    adjustsFontSizeToFit={false}
                                >
                                    {p.title}
                                </ThemedText>
                                {p.subtitle ? (
                                    <ThemedText
                                        style={[styles.sub, { color: colors.textMuted }]}
                                        numberOfLines={1}
                                        ellipsizeMode="tail"
                                        adjustsFontSizeToFit={false}
                                    >
                                        {p.subtitle}
                                    </ThemedText>
                                ) : null}
                            </View>
                        </Pressable>
                    ))}

                    {matchingLocations.map((loc) => (
                        <Pressable
                            key={loc.id}
                            accessibilityRole="button"
                            accessibilityLabel={`${loc.label}${loc.subtitle ? `, ${loc.subtitle}` : ''}`}
                            onPress={() => {
                                tap();
                                onSelectLocation?.(loc);
                                close();
                            }}
                            style={({ pressed }) => [
                                styles.row,
                                { borderBottomColor: colors.border, opacity: pressed ? 0.72 : 1 },
                            ]}
                        >
                            <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
                                <MapPin size={18} color={colors.primary} />
                            </View>
                            <View style={{ flex: 1, minWidth: 0 }}>
                                <ThemedText
                                    style={[styles.title, { color: colors.text }]}
                                    numberOfLines={1}
                                    ellipsizeMode="tail"
                                    adjustsFontSizeToFit={false}
                                >
                                    {loc.label}
                                </ThemedText>
                                {loc.subtitle ? (
                                    <ThemedText
                                        style={[styles.sub, { color: colors.textMuted }]}
                                        numberOfLines={1}
                                        ellipsizeMode="tail"
                                        adjustsFontSizeToFit={false}
                                    >
                                        {loc.subtitle}
                                    </ThemedText>
                                ) : null}
                            </View>
                        </Pressable>
                    ))}

                    {matchingStations.map((st) => (
                        <Pressable
                            key={st.id}
                            accessibilityRole="button"
                            accessibilityLabel={`${st.name}, ${st.address}`}
                            onPress={() => {
                                tap();
                                onSelectStation?.(st);
                                close();
                            }}
                            style={({ pressed }) => [
                                styles.row,
                                { borderBottomColor: colors.border, opacity: pressed ? 0.72 : 1 },
                            ]}
                        >
                            <View style={[styles.iconWrap, { backgroundColor: colors.secondarySoft }]}>
                                <Plug size={18} color={colors.success} />
                            </View>
                            <View style={{ flex: 1, minWidth: 0 }}>
                                <ThemedText
                                    style={[styles.title, { color: colors.text }]}
                                    numberOfLines={1}
                                    ellipsizeMode="tail"
                                    adjustsFontSizeToFit={false}
                                >
                                    {st.name}
                                </ThemedText>
                                <ThemedText
                                    style={[styles.sub, { color: colors.textMuted }]}
                                    numberOfLines={1}
                                    ellipsizeMode="tail"
                                    adjustsFontSizeToFit={false}
                                >
                                    {st.address}
                                </ThemedText>
                            </View>
                        </Pressable>
                    ))}

                    {!loading && query.trim().length >= 2 && !hasResults ? (
                        <View style={styles.centerState}>
                            <ThemedText style={[styles.sub, { color: colors.textMuted }]}>No places found</ThemedText>
                        </View>
                    ) : null}
                </ScrollView>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
    searchBar: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 16 },
    bentoBar: { borderRadius: 16, borderWidth: 1 },
    bentoCloseBtn: { width: 44, height: 44, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    input: { flex: 1, fontSize: 15, fontWeight: '500' },
    clearBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
    centerState: { paddingVertical: 32, alignItems: 'center' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth },
    iconWrap: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
    title: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, fontWeight: '700' },
    sub: { fontSize: 12.5, fontWeight: '500', marginTop: 2 },
});
