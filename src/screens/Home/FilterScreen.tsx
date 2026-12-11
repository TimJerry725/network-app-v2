import React, { useState } from 'react';
import {
    Dimensions,
    Platform,
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import MultiSlider from '@ptomasroos/react-native-multi-slider';
import * as Haptics from 'expo-haptics';
import { ChevronLeft, BatteryCharging, ChevronRight, MapPin, SlidersHorizontal, Sparkles, Zap } from '../../components/sf/icons';

import { Ccs2Icon } from '../../components/Ccs2Icon';
import { ChademoIcon } from '../../components/ChademoIcon';
import { CredButton } from '../../components/CredButton';
import { Glass, GlassBackdrop, GlassButton } from '../../components/glass/Glass';
import { Neo3DSelectTile } from '../../components/Neo3DSelectTile';
import { ThemedText } from '../../components/ThemedText';
import { Type2Icon } from '../../components/Type2Icon';
import { CRED_BEZEL, FONT_FAMILIES, RADIUS, SPACING } from '../../constants/Tokens';
import { useAppTheme } from '../../hooks/useAppTheme';

export type FilterState = {
    chargerTypes: string[];
    connectorTypes: string[];
    peakPower: string;
    tariffRange: [number, number];
};

type RootStackParamList = {
    Filter: {
        initialFilters?: FilterState;
        onApply: (filters: FilterState) => void;
    };
};

const SCREEN_WIDTH = Dimensions.get('window').width;

const DEFAULT_FILTERS: FilterState = {
    chargerTypes: [],
    connectorTypes: [],
    peakPower: 'Any',
    tariffRange: [10, 30],
};

export default function FilterScreen() {
    const { colors, isDark } = useAppTheme();
    const navigation = useNavigation();
    const route = useRoute<RouteProp<RootStackParamList, 'Filter'>>();
    const insets = useSafeAreaInsets();

    const [filters, setFilters] = useState<FilterState>(
        route.params?.initialFilters || DEFAULT_FILTERS
    );

    const toggleSelection = (
        key: keyof Omit<FilterState, 'tariffRange' | 'peakPower'>,
        value: string
    ) => {
        setFilters((prev) => {
            const list = prev[key] as string[];
            if (list.includes(value)) {
                return { ...prev, [key]: list.filter((item) => item !== value) };
            }
            return { ...prev, [key]: [...list, value] };
        });
    };

    const setPeakPower = (value: string) => {
        setFilters((prev) => ({
            ...prev,
            peakPower: prev.peakPower === value ? 'Any' : value,
        }));
    };

    const isSelected = (
        key: keyof Omit<FilterState, 'tariffRange' | 'peakPower'>,
        value: string
    ) => {
        return (filters[key] as string[]).includes(value);
    };

    const isPeakPowerSelected = (value: string) => filters.peakPower === value;

    const handleClear = () => {
        if (Platform.OS !== 'web') {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        setFilters(DEFAULT_FILTERS);
    };

    const handleApply = () => {
        if (Platform.OS !== 'web') {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        }
        if (route.params?.onApply) {
            route.params.onApply(filters);
        }
        navigation.goBack();
    };

    const showDC =
        filters.chargerTypes.length === 0 || filters.chargerTypes.includes('DC');
    const showAC =
        filters.chargerTypes.length === 0 || filters.chargerTypes.includes('AC');

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <GlassBackdrop />
            {/* Header */}
            <View
                style={[
                    styles.header,
                    {
                        paddingTop: insets.top + 8,
                    },
                ]}
            >
                <GlassButton
                    label="Back"
                    size={44}
                    onPress={() => {
                        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        navigation.goBack();
                    }}
                >
                    <ChevronLeft size={22} color={colors.text} strokeWidth={2.5} />
                </GlassButton>

                <ThemedText
                    style={[styles.headerTitle, { color: colors.text }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.78}
                >
                    Filter Options
                </ThemedText>

                <TouchableOpacity
                    onPress={handleClear}
                    style={styles.clearHeaderButton}
                    activeOpacity={0.7}
                >
                    <ThemedText style={[styles.resetText, { color: colors.textMuted }]}>
                        Reset
                    </ThemedText>
                </TouchableOpacity>
            </View>

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >

                {/* Charger Type */}
                <View style={styles.section}>
                    <View style={styles.sectionHeaderRow}>
                        <ThemedText style={styles.sectionTitle}>Charger type</ThemedText>
                        <ThemedText style={[styles.sectionSubtitle, { color: colors.textMuted }]}>
                            Fast DC or Destination AC
                        </ThemedText>
                    </View>
                    <View style={styles.row}>
                        <Neo3DSelectTile
                            label="DC Fast Chargers"
                            sublabel="Up to 350 kW"
                            width="48%"
                            isSelected={isSelected('chargerTypes', 'DC')}
                            onPress={() => toggleSelection('chargerTypes', 'DC')}
                            iconName="bolt"
                            outlineIcon={<Zap size={22} color={colors.textMuted} strokeWidth={1.8} />}
                        />
                        <Neo3DSelectTile
                            label="AC Destination"
                            sublabel="Up to 22 kW"
                            width="48%"
                            isSelected={isSelected('chargerTypes', 'AC')}
                            onPress={() => toggleSelection('chargerTypes', 'AC')}
                            iconName="map-pin"
                            outlineIcon={<MapPin size={22} color={colors.textMuted} strokeWidth={1.8} />}
                        />
                    </View>
                </View>

                {/* Connector Type */}
                <View style={styles.section}>
                    <View style={styles.sectionHeaderRow}>
                        <ThemedText style={styles.sectionTitle}>Connector interface</ThemedText>
                        <ThemedText style={[styles.sectionSubtitle, { color: colors.textMuted }]}>
                            Select matching vehicle port
                        </ThemedText>
                    </View>
                    <View style={styles.connectorRow}>
                        {showDC && (
                            <Neo3DSelectTile
                                label="CCS2"
                                sublabel="Fast DC"
                                width="31%"
                                badge="POPULAR"
                                isSelected={isSelected('connectorTypes', 'CCS2')}
                                onPress={() => toggleSelection('connectorTypes', 'CCS2')}
                                outlineIcon={<Ccs2Icon size={32} color={colors.textMuted} />}
                                selected3DIcon={<Ccs2Icon size={32} color={isDark ? '#000000' : '#FFFFFF'} />}
                            />
                        )}

                        {showAC && (
                            <Neo3DSelectTile
                                label="Type 2"
                                sublabel="Standard AC"
                                width="31%"
                                isSelected={isSelected('connectorTypes', 'Type II')}
                                onPress={() => toggleSelection('connectorTypes', 'Type II')}
                                outlineIcon={<Type2Icon size={32} color={colors.textMuted} />}
                                selected3DIcon={<Type2Icon size={32} color={isDark ? '#000000' : '#FFFFFF'} />}
                            />
                        )}

                        {showDC && (
                            <Neo3DSelectTile
                                label="CHAdeMO"
                                sublabel="DC Japan"
                                width="31%"
                                isSelected={isSelected('connectorTypes', 'CHAdeMo')}
                                onPress={() => toggleSelection('connectorTypes', 'CHAdeMo')}
                                outlineIcon={<ChademoIcon size={32} color={colors.textMuted} />}
                                selected3DIcon={<ChademoIcon size={32} color={isDark ? '#000000' : '#FFFFFF'} />}
                            />
                        )}
                    </View>
                </View>

                {/* Peak Power */}
                <View style={styles.section}>
                    <View style={styles.sectionHeaderRow}>
                        <ThemedText style={styles.sectionTitle}>Minimum power</ThemedText>
                        <ThemedText style={[styles.sectionSubtitle, { color: colors.textMuted }]}>
                            Output rating kW
                        </ThemedText>
                    </View>
                    <View style={styles.row}>
                        <Neo3DSelectTile
                            label="Any Power"
                            compact
                            width="48%"
                            isSelected={isPeakPowerSelected('Any')}
                            onPress={() => setPeakPower('Any')}
                            iconName="sliders"
                            outlineIcon={<SlidersHorizontal size={18} color={colors.textMuted} strokeWidth={1.8} />}
                        />
                        <Neo3DSelectTile
                            label="< 22 kW"
                            sublabel="Standard AC"
                            compact
                            width="48%"
                            isSelected={isPeakPowerSelected('<22kW')}
                            onPress={() => setPeakPower('<22kW')}
                            iconName="battery"
                            outlineIcon={<BatteryCharging size={18} color={colors.textMuted} strokeWidth={1.8} />}
                        />
                    </View>
                    <View style={styles.row}>
                        <Neo3DSelectTile
                            label="60 kW+"
                            sublabel="DC Rapid"
                            compact
                            width="48%"
                            isSelected={isPeakPowerSelected('60kW+')}
                            onPress={() => setPeakPower('60kW+')}
                            iconName="bolt"
                            outlineIcon={<Zap size={18} color={colors.textMuted} strokeWidth={1.8} />}
                        />
                        <Neo3DSelectTile
                            label="120 kW+"
                            sublabel="Ultra Flash"
                            compact
                            width="48%"
                            badge="ULTRA"
                            isSelected={isPeakPowerSelected('120kW+')}
                            onPress={() => setPeakPower('120kW+')}
                            iconName="sparkles"
                            outlineIcon={<Sparkles size={18} color={colors.textMuted} strokeWidth={1.8} />}
                        />
                    </View>
                </View>

                {/* Tariff Range */}
                <View style={styles.section}>
                    <View style={styles.sectionHeaderRow}>
                        <ThemedText style={styles.sectionTitle}>Tariff range (₹/kWh)</ThemedText>
                        <ThemedText style={[styles.sectionSubtitle, { color: colors.textMuted }]}>
                            ₹{filters.tariffRange[0]} — ₹{filters.tariffRange[1]} per kWh
                        </ThemedText>
                    </View>

                    <Glass radius={20} style={styles.sliderCard}>
                        <View style={styles.sliderWrap}>
                            <MultiSlider
                                values={[filters.tariffRange[0], filters.tariffRange[1]]}
                                sliderLength={SCREEN_WIDTH - SPACING.xl * 2 - 32}
                                onValuesChange={(values) =>
                                    setFilters({
                                        ...filters,
                                        tariffRange: [values[0], values[1]],
                                    })
                                }
                                min={0}
                                max={50}
                                step={1}
                                selectedStyle={{ backgroundColor: colors.primaryStrong }}
                                unselectedStyle={{
                                    backgroundColor: isDark
                                        ? 'rgba(255, 255, 255, 0.1)'
                                        : 'rgba(0, 0, 0, 0.1)',
                                }}
                                markerStyle={{
                                    backgroundColor: colors.primaryStrong,
                                    width: 22,
                                    height: 22,
                                    borderRadius: RADIUS.circle,
                                    borderWidth: 3,
                                    borderColor: isDark ? '#0A0A0B' : '#FFFFFF',
                                }}
                                containerStyle={{ height: 38 }}
                                trackStyle={{ height: 6, borderRadius: RADIUS.pill }}
                            />
                        </View>

                        <View style={styles.inputsRow}>
                            <View style={styles.inputContainer}>
                                <ThemedText
                                    style={[styles.inputLabel, { color: colors.textMuted }]}
                                >
                                    MIN TARIFF
                                </ThemedText>
                                <View
                                    style={[
                                        styles.inputBox,
                                        {
                                            backgroundColor: isDark ? '#121218' : '#F4F4F2',
                                            borderColor: colors.cardBorder,
                                        },
                                    ]}
                                >
                                    <ThemedText
                                        style={[styles.currencyPrefix, { color: colors.textMuted }]}
                                    >
                                        ₹
                                    </ThemedText>
                                    <TextInput
                                        style={[
                                            styles.textInput,
                                            { color: colors.text },
                                        ]}
                                        keyboardType="numeric"
                                        value={filters.tariffRange[0].toString()}
                                        onChangeText={(text) => {
                                            const val = parseInt(text, 10) || 0;
                                            setFilters({
                                                ...filters,
                                                tariffRange: [val, filters.tariffRange[1]],
                                            });
                                        }}
                                    />
                                </View>
                            </View>

                            <View style={{ width: SPACING.md }} />

                            <View style={styles.inputContainer}>
                                <ThemedText
                                    style={[styles.inputLabel, { color: colors.textMuted }]}
                                >
                                    MAX TARIFF
                                </ThemedText>
                                <View
                                    style={[
                                        styles.inputBox,
                                        {
                                            backgroundColor: isDark ? '#121218' : '#F4F4F2',
                                            borderColor: colors.cardBorder,
                                        },
                                    ]}
                                >
                                    <ThemedText
                                        style={[styles.currencyPrefix, { color: colors.textMuted }]}
                                    >
                                        ₹
                                    </ThemedText>
                                    <TextInput
                                        style={[
                                            styles.textInput,
                                            { color: colors.text },
                                        ]}
                                        keyboardType="numeric"
                                        value={filters.tariffRange[1].toString()}
                                        onChangeText={(text) => {
                                            const val = parseInt(text, 10) || 0;
                                            setFilters({
                                                ...filters,
                                                tariffRange: [filters.tariffRange[0], val],
                                            });
                                        }}
                                    />
                                </View>
                            </View>
                        </View>
                    </Glass>
                </View>
            </ScrollView>

            {/* Bottom Dock CTA */}
            <View
                style={[
                    styles.footer,
                    {
                        paddingBottom: Math.max(insets.bottom, SPACING.md) + 4,
                        backgroundColor: colors.surface,
                        borderTopColor: colors.cardBorder,
                    },
                ]}
            >
                <CredButton
                    title="APPLY FILTERS"
                    variant="neon"
                    onPress={handleApply}
                />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: SPACING.lg,
        paddingBottom: 10,
    },
    headerTitle: {
        flex: 1,
        minWidth: 0,
        fontFamily: FONT_FAMILIES.extraBold,
        fontSize: 26,
        lineHeight: 32,
        fontWeight: '800',
        letterSpacing: -0.6,
    },
    clearHeaderButton: {
        paddingVertical: 6,
        paddingHorizontal: 8,
    },
    resetText: {
        fontSize: 15,
        fontFamily: FONT_FAMILIES.semiBold,
        fontWeight: '600',
    },
    scrollContent: {
        paddingHorizontal: SPACING.lg,
        paddingTop: 8,
        paddingBottom: 40,
    },
    section: {
        marginBottom: SPACING.lg,
    },
    sectionHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        marginBottom: SPACING.sm,
    },
    sectionTitle: {
        fontFamily: FONT_FAMILIES.extraBold,
        fontSize: 22,
        fontWeight: '800',
    },
    sectionSubtitle: {
        fontSize: 13,
        fontFamily: FONT_FAMILIES.medium,
        fontWeight: '500',
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    connectorRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    sliderCard: {
        padding: 16,
        borderRadius: RADIUS.card,
        borderWidth: 1,
        marginTop: 4,
    },
    sliderWrap: {
        alignItems: 'center',
        marginVertical: 4,
    },
    inputsRow: {
        flexDirection: 'row',
        marginTop: 8,
    },
    inputContainer: {
        flex: 1,
    },
    inputLabel: {
        fontSize: 10,
        fontFamily: FONT_FAMILIES.sansBold,
        fontWeight: '700',
        letterSpacing: 0.8,
        marginBottom: 6,
    },
    inputBox: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: RADIUS.input,
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    currencyPrefix: {
        fontSize: 14,
        fontFamily: FONT_FAMILIES.serifHeading,
        marginRight: 4,
    },
    textInput: {
        flex: 1,
        fontSize: 14,
        fontFamily: FONT_FAMILIES.sansBold,
        fontWeight: '700',
        padding: 0,
    },
    footer: {
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.md,
        borderTopWidth: 1,
    },
});
