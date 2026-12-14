import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
    Animated,
    Easing,
    Keyboard,
    LayoutAnimation,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    TextInputInstance,
    View,
    useWindowDimensions,
} from 'react-native';
import { TextInput } from '../ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { Check, ChevronDown, Minus, Pencil, Plus } from '../sf/icons';
import { ThemedText } from '../ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import {
    AuthClearButton,
    AuthError,
    AuthKeyboardAccessory,
    useGlassFieldColors,
    useReduceMotion,
} from '../auth/AuthShell';
import { Glass } from '../glass/Glass';
import { Vehicle } from '../../context/VehicleContext';
import { EV_CATALOG } from '../../constants/EvCatalog';
import { useCarImage } from '../../constants/EvImages';
import { FONT_FAMILIES } from '../../constants/Tokens';

export const VEHICLE_RANGE_PRESETS = [250, 350, 450, 550, 650] as const;
export const VEHICLE_MAKES = Object.keys(EV_CATALOG);
export const VEHICLE_PLATE_PARTS = [
    { key: 'state', placeholder: 'TN', len: 2, letters: true },
    { key: 'district', placeholder: '38', len: 2, letters: false },
    { key: 'series', placeholder: 'BZ', len: 2, letters: true },
    { key: 'number', placeholder: '7927', len: 4, letters: false },
] as const;
export const VEHICLE_REG_ACCESSORY_ID = 'regDoneAccessory';

type PlateParts = { state: string; district: string; series: string; number: string };

const EMPTY_PARTS: PlateParts = { state: '', district: '', series: '', number: '' };

function tap() {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

function clampRange(km: number): number {
    return Math.min(700, Math.max(100, Math.round(km)));
}

/** Parse a stored registration number into 4 IND plate segments or BH/temporary mode. */
export function parseRegistrationPlate(reg?: string): {
    temp: boolean;
    parts: PlateParts;
    tempReg: string;
} {
    const trimmed = (reg ?? '').trim();
    if (!trimmed) {
        return { temp: false, parts: { ...EMPTY_PARTS }, tempReg: '' };
    }
    const upper = trimmed.toUpperCase();
    if (upper.startsWith('TR-') || upper.startsWith('TEMP-') || /^\d{2}\s*BH\b/.test(upper)) {
        return { temp: true, parts: { ...EMPTY_PARTS }, tempReg: upper };
    }
    const compact = upper.replace(/[^A-Z0-9]/g, '');
    const match = compact.match(/^([A-Z]{2})(\d{2})([A-Z]{1,2})(\d{4})$/);
    if (match) {
        return {
            temp: false,
            parts: {
                state: match[1],
                district: match[2],
                series: match[3],
                number: match[4],
            },
            tempReg: '',
        };
    }
    return { temp: true, parts: { ...EMPTY_PARTS }, tempReg: upper };
}

export interface UseVehicleFormStateOptions {
    initialVehicle?: Vehicle | null;
    initialIsDefault?: boolean;
    scrollRef?: React.RefObject<any>;
}

/** Shared Liquid Glass vehicle form state used by AddVehicle (onboarding + in-app) and EditProfile. */
export function useVehicleFormState({
    initialVehicle = null,
    initialIsDefault = true,
    scrollRef,
}: UseVehicleFormStateOptions) {
    const reduceMotion = useReduceMotion();

    const parsedInit = parseRegistrationPlate(initialVehicle?.registrationNumber);
    const [sourceVehicle, setSourceVehicle] = useState<Vehicle | null>(initialVehicle);
    const [make, setMake] = useState(initialVehicle?.make ?? '');
    const [model, setModel] = useState(initialVehicle?.model ?? '');
    const [range, setRange] = useState(() =>
        initialVehicle ? clampRange(initialVehicle.estRangeKm) : 225,
    );
    const [parts, setParts] = useState<Record<string, string>>(parsedInit.parts);
    const [temp, setTemp] = useState(parsedInit.temp);
    const [tempReg, setTempReg] = useState(parsedInit.tempReg);
    const [regFocused, setRegFocused] = useState(false);
    const [regTouched, setRegTouched] = useState(false);
    const [isDefault, setIsDefault] = useState(initialIsDefault);
    const [openMenu, setOpenMenu] = useState<'make' | 'model' | null>(null);

    const refs = useRef<(TextInputInstance | null)[]>([]);
    const formCardY = useRef(0);
    const rangeCardY = useRef(0);
    const rangeFocus = useRef(new Animated.Value(0)).current;
    const rangeFocusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const reveal = useRef(new Animated.Value(initialVehicle ? 1 : 0)).current;

    useEffect(() => {
        return () => {
            if (rangeFocusTimer.current) clearTimeout(rangeFocusTimer.current);
        };
    }, []);

    const resetFromVehicle = useCallback((v?: Vehicle | null, defaultFlag = false) => {
        const parsed = parseRegistrationPlate(v?.registrationNumber);
        setSourceVehicle(v ?? null);
        setMake(v?.make ?? '');
        setModel(v?.model ?? '');
        setRange(v ? clampRange(v.estRangeKm) : 225);
        setParts(parsed.parts);
        setTemp(parsed.temp);
        setTempReg(parsed.tempReg);
        setRegFocused(false);
        setRegTouched(false);
        setIsDefault(defaultFlag);
        setOpenMenu(null);
    }, []);

    const scrollToRange = useCallback(() => {
        tap();
        setOpenMenu(null);
        scrollRef?.current?.scrollTo({ y: Math.max(0, rangeCardY.current - 90), animated: !reduceMotion });
        if (rangeFocusTimer.current) clearTimeout(rangeFocusTimer.current);
        if (reduceMotion) {
            rangeFocus.setValue(1);
            rangeFocusTimer.current = setTimeout(() => rangeFocus.setValue(0), 1200);
            return;
        }
        rangeFocus.stopAnimation();
        rangeFocus.setValue(0);
        Animated.sequence([
            Animated.timing(rangeFocus, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
            Animated.delay(450),
            Animated.timing(rangeFocus, { toValue: 0, duration: 850, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
        ]).start();
    }, [scrollRef, reduceMotion, rangeFocus]);

    useEffect(() => {
        if (!openMenu) return;
        const offset = Math.max(0, formCardY.current + (openMenu === 'model' ? 52 : 0) - 100);
        const t = setTimeout(() => {
            scrollRef?.current?.scrollTo({ y: offset, animated: !reduceMotion });
        }, 80);
        return () => clearTimeout(t);
    }, [openMenu, reduceMotion, scrollRef]);

    useEffect(() => {
        if (!reduceMotion && Platform.OS === 'ios') {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        }
        if (make && model) {
            if (reduceMotion) {
                reveal.setValue(1);
                return;
            }
            reveal.setValue(0);
            Animated.timing(reveal, {
                toValue: 1,
                duration: 580,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }).start();
        } else {
            reveal.setValue(0);
        }
    }, [make, model, reveal, reduceMotion]);

    const makeOptions = make && !VEHICLE_MAKES.includes(make) ? [make, ...VEHICLE_MAKES] : VEHICLE_MAKES;
    const baseModels = make ? EV_CATALOG[make]?.models ?? [] : [];
    const modelOptions =
        make && model && !baseModels.includes(model) ? [model, ...baseModels] : baseModels;
    const cat = make ? EV_CATALOG[make] : undefined;
    const matchesSource = !!sourceVehicle && make === sourceVehicle.make && model === sourceVehicle.model;
    const batteryDisplay = matchesSource ? sourceVehicle!.batteryCapacity : cat?.defaultBattery ?? 50;
    const dcDisplay = matchesSource ? sourceVehicle!.maxDcRateKw : cat?.defaultDcRate ?? 60;

    const regOk = temp
        ? tempReg.trim().length >= 4
        : VEHICLE_PLATE_PARTS.every((p) => (parts[p.key] ?? '').length === p.len);
    const valid = !!make && !!model && regOk;

    const plateError =
        regTouched && !regOk
            ? temp
                ? 'Enter at least 4 characters for your temporary or BH plate'
                : 'Enter complete registration (e.g. TN 38 BZ 7927)'
            : '';

    const missingParts: string[] = [];
    if (!make) missingParts.push('make');
    if (!model) missingParts.push('model');
    if (!regOk) missingParts.push('plate');
    const footerHint = missingParts.length > 0 ? `Next: choose ${missingParts.join(', ')}` : '';

    const registrationNumber = temp
        ? tempReg.trim().toUpperCase()
        : `${parts.state} ${parts.district} ${parts.series} ${parts.number}`;

    const pickMake = useCallback((m: string) => {
        tap();
        setMake(m);
        setModel('');
        setOpenMenu(null);
        const c = EV_CATALOG[m];
        if (c) setRange(clampRange(c.defaultRange));
    }, []);

    const pickModel = useCallback((m: string) => {
        tap();
        setModel(m);
        setOpenMenu(null);
    }, []);

    const setPart = useCallback((i: number, text: string) => {
        const alnum = text.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        // Full-plate paste (e.g. TN38BZ7927 or TN 38 BZ 7927)
        if (alnum.length > VEHICLE_PLATE_PARTS[i].len) {
            const match = alnum.match(/^([A-Z]{1,2})(\d{1,2})([A-Z]{0,2})(\d{0,4})$/);
            if (match) {
                setParts({
                    state: match[1] ?? '',
                    district: match[2] ?? '',
                    series: match[3] ?? '',
                    number: match[4] ?? '',
                });
                const lastFilled = match[4] ? 3 : match[3] ? 2 : match[2] ? 1 : 0;
                refs.current[lastFilled]?.focus();
                return;
            }
        }
        const p = VEHICLE_PLATE_PARTS[i];
        const clean = (p.letters ? text.replace(/[^a-zA-Z]/g, '') : text.replace(/[^0-9]/g, ''))
            .toUpperCase()
            .slice(0, p.len);
        setParts((prev) => ({ ...prev, [p.key]: clean }));
        if (clean.length === p.len && i < VEHICLE_PLATE_PARTS.length - 1) {
            refs.current[i + 1]?.focus();
        }
    }, []);

    return {
        make,
        setMake,
        model,
        setModel,
        range,
        setRange,
        parts,
        temp,
        setTemp,
        tempReg,
        setTempReg,
        regFocused,
        setRegFocused,
        regTouched,
        setRegTouched,
        isDefault,
        setIsDefault,
        openMenu,
        setOpenMenu,
        makeOptions,
        modelOptions,
        batteryDisplay,
        dcDisplay,
        vehicleYear: matchesSource ? sourceVehicle?.year : undefined,
        regOk,
        valid,
        plateError,
        footerHint,
        registrationNumber,
        refs,
        formCardY,
        rangeCardY,
        rangeFocus,
        reveal,
        scrollToRange,
        pickMake,
        pickModel,
        setPart,
        resetFromVehicle,
    };
}

export type VehicleFormState = ReturnType<typeof useVehicleFormState>;

/** Inline searchable dropdown inside Liquid Glass group without nested interactive elements. */
function Dropdown({
    label,
    value,
    placeholder,
    options,
    open,
    onToggle,
    onSelect,
    disabled,
}: {
    label: string;
    value: string;
    placeholder: string;
    options: string[];
    open: boolean;
    onToggle: () => void;
    onSelect: (v: string) => void;
    disabled?: boolean;
}) {
    const { colors, isDark } = useAppTheme();
    const { wellBorder } = useGlassFieldColors();
    const [query, setQuery] = useState('');
    const inputRef = useRef<TextInputInstance>(null);

    useEffect(() => {
        if (!open) setQuery('');
    }, [open]);

    const q = query.trim().toLowerCase();
    const filtered = q ? options.filter((o) => o.toLowerCase().includes(q)) : options;

    const handleTrigger = () => {
        if (disabled) return;
        if (!open) {
            onToggle();
            setTimeout(() => inputRef.current?.focus(), 20);
        } else {
            inputRef.current?.blur();
            onToggle();
        }
    };

    return (
        <View style={{ zIndex: open ? 10 : 1 }}>
            <View style={[styles.groupedRow, { opacity: disabled ? 0.72 : 1 }]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    accessibilityState={{ expanded: open, disabled: !!disabled }}
                    disabled={disabled}
                    onPress={handleTrigger}
                    style={styles.labelHit}
                >
                    <ThemedText style={[styles.groupedLabel, { color: colors.text }]}>{label}</ThemedText>
                </Pressable>
                <View style={styles.groupedRight}>
                    <TextInput
                        ref={inputRef}
                        editable={!disabled}
                        value={open ? query : value}
                        onFocus={() => {
                            if (!open && !disabled) onToggle();
                        }}
                        onChangeText={(t) => {
                            if (!open && !disabled) onToggle();
                            setQuery(t);
                        }}
                        placeholder={open && value ? value : placeholder}
                        placeholderTextColor={open && value ? colors.textMuted : colors.textSoft}
                        autoCorrect={false}
                        textAlign="right"
                        style={[styles.groupedInput, { color: colors.text }]}
                        accessibilityLabel={`${label} search or selection`}
                    />
                    {open && query.length > 0 ? (
                        <AuthClearButton label={`Clear ${label.toLowerCase()} search`} onPress={() => setQuery('')} />
                    ) : (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={open ? `Collapse ${label.toLowerCase()} list` : `Expand ${label.toLowerCase()} list`}
                            disabled={disabled}
                            onPress={handleTrigger}
                            hitSlop={10}
                            style={styles.chevronHit}
                        >
                            <ChevronDown
                                size={16}
                                color={colors.textMuted}
                                style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
                            />
                        </Pressable>
                    )}
                </View>
            </View>
            {open ? (
                <View
                    style={[
                        styles.menu,
                        {
                            backgroundColor: isDark ? 'rgba(18, 24, 48, 0.94)' : 'rgba(255, 255, 255, 0.94)',
                            borderColor: wellBorder,
                        },
                    ]}
                >
                    <ScrollView
                        style={{ maxHeight: 200 }}
                        nestedScrollEnabled
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                    >
                        {filtered.length === 0 ? (
                            <ThemedText style={[styles.noMatch, { color: colors.textMuted }]}>
                                No matching {label.toLowerCase()}
                            </ThemedText>
                        ) : (
                            filtered.map((o, i) => {
                                const active = o === value;
                                return (
                                    <Pressable
                                        key={o}
                                        accessibilityRole="menuitem"
                                        accessibilityState={{ selected: active }}
                                        onPress={() => {
                                            inputRef.current?.blur();
                                            onSelect(o);
                                        }}
                                        style={({ pressed }) => [
                                            styles.option,
                                            i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                                            active && { backgroundColor: colors.primarySoft },
                                            pressed && { opacity: 0.65 },
                                        ]}
                                    >
                                        <ThemedText
                                            style={[
                                                styles.optionText,
                                                { color: active ? colors.primary : colors.text },
                                                active && { fontFamily: FONT_FAMILIES.bold },
                                            ]}
                                        >
                                            {o}
                                        </ThemedText>
                                        {active ? <Check size={16} color={colors.primary} strokeWidth={3} /> : null}
                                    </Pressable>
                                );
                            })
                        )}
                    </ScrollView>
                </View>
            ) : null}
        </View>
    );
}

/** Shared Liquid Glass vehicle form body without any nickname field or onboarding chrome. */
export function VehicleFormFields({
    form,
    defaultLabel = 'Default vehicle',
    onRequestDefaultChange,
}: {
    form: VehicleFormState;
    defaultLabel?: string;
    onRequestDefaultChange?: (next: boolean) => void;
}) {
    const { colors, isDark } = useAppTheme();
    const { wellBg, wellMutedBg, wellBorder, divider } = useGlassFieldColors();
    const { width } = useWindowDimensions();
    const regAccessoryUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
    const tempAccessoryId = `${VEHICLE_REG_ACCESSORY_ID}_${regAccessoryUid}_temp`;
    const partAccessoryId = (idx: number) => `${VEHICLE_REG_ACCESSORY_ID}_${regAccessoryUid}_p${idx}`;

    const heroW = width - 48;
    const heroH = 148;
    const carImg = useCarImage(form.make, form.model, form.vehicleYear);

    const handleDefaultPress = () => {
        tap();
        const next = !form.isDefault;
        if (onRequestDefaultChange) {
            onRequestDefaultChange(next);
        } else {
            form.setIsDefault(next);
        }
    };

    return (
        <View style={styles.container}>
            {/* Liquid Glass car showcase: hidden until make & model are picked */}
            {form.make && form.model ? (
                <Glass radius={24} style={[styles.hero, { height: heroH }]}>
                    {!carImg.hasWhiteBackground ? (
                        <ThemedText
                            style={[
                                styles.ghost,
                                {
                                    fontSize: Math.min(80, heroW / 4.2),
                                    color: isDark ? 'rgba(130,152,255,0.16)' : 'rgba(39,58,146,0.09)',
                                },
                            ]}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                        >
                            {form.model.split(' ')[0].toUpperCase()}
                        </ThemedText>
                    ) : null}
                    <View style={[styles.heroStage, carImg.hasWhiteBackground && styles.heroStageWhite]}>
                        <Animated.Image
                            key={`${form.make}-${form.model}`}
                            source={carImg.source}
                            onError={carImg.onError}
                            resizeMode="contain"
                            accessibilityLabel={
                                carImg.isPlaceholder
                                    ? `${form.make} ${form.model} placeholder image`
                                    : `${form.make} ${form.model}`
                            }
                            style={{
                                width: heroW - 24,
                                height: heroH - 22,
                                opacity: form.reveal.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
                                transform: [
                                    {
                                        translateX: form.reveal.interpolate({
                                            inputRange: [0, 0.82, 1],
                                            outputRange: [heroW, -8, 0],
                                        }),
                                    },
                                    { scale: form.reveal.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
                                ],
                            }}
                        />
                    </View>
                    <View
                        style={[
                            styles.heroLabel,
                            carImg.hasWhiteBackground && {
                                backgroundColor: isDark ? 'rgba(11,11,15,0.72)' : 'rgba(255,255,255,0.88)',
                            },
                        ]}
                    >
                        <ThemedText
                            style={[
                                styles.heroMake,
                                {
                                    color: carImg.hasWhiteBackground
                                        ? isDark
                                            ? 'rgba(255,255,255,0.74)'
                                            : '#64748B'
                                        : colors.textMuted,
                                },
                            ]}
                        >
                            {form.make}
                        </ThemedText>
                        <ThemedText
                            style={[
                                styles.heroModel,
                                {
                                    color: carImg.hasWhiteBackground
                                        ? isDark
                                            ? '#FFFFFF'
                                            : '#0B0B0F'
                                        : colors.text,
                                },
                            ]}
                        >
                            {form.model}
                        </ThemedText>
                    </View>
                </Glass>
            ) : null}

            {form.make && form.model ? (
                <Glass radius={20} style={styles.specsBar}>
                    {[
                        ['Battery', `${form.batteryDisplay} kWh`],
                        ['Max DC', `${form.dcDisplay} kW`],
                        ['Range', `${form.range} km`],
                    ].map(([l, v], idx) => {
                        const isRange = l === 'Range';
                        const cellStyle = [
                            styles.specCell,
                            idx > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: divider },
                        ];
                        return isRange ? (
                            <Pressable
                                key={l}
                                accessibilityRole="button"
                                accessibilityLabel="Edit estimated range"
                                onPress={form.scrollToRange}
                                style={({ pressed }) => [...cellStyle, { opacity: pressed ? 0.65 : 1 }]}
                            >
                                <ThemedText style={[styles.specV, { color: colors.text }]}>{v}</ThemedText>
                                <View style={styles.rangeLabelRow}>
                                    <ThemedText style={[styles.specL, { color: colors.primary }]}>{l}</ThemedText>
                                    <Pencil size={11} color={colors.primary} strokeWidth={2.5} />
                                </View>
                            </Pressable>
                        ) : (
                            <View key={l} style={cellStyle}>
                                <ThemedText style={[styles.specV, { color: colors.text }]}>{v}</ThemedText>
                                <ThemedText style={[styles.specL, { color: colors.textMuted }]}>{l}</ThemedText>
                            </View>
                        );
                    })}
                </Glass>
            ) : null}

            {/* Glass Vehicle Model */}
            <View
                onLayout={(e) => {
                    form.formCardY.current = e.nativeEvent.layout.y;
                }}
            >
                <ThemedText style={[styles.sectionHeader, { color: colors.textMuted }]}>VEHICLE</ThemedText>
                <Glass radius={22}>
                    <Dropdown
                        label="Make"
                        value={form.make}
                        placeholder="Select"
                        options={form.makeOptions}
                        open={form.openMenu === 'make'}
                        onToggle={() => form.setOpenMenu((m) => (m === 'make' ? null : 'make'))}
                        onSelect={form.pickMake}
                    />
                    <View style={[styles.divider, { backgroundColor: divider }]} />
                    <Dropdown
                        label="Model"
                        value={form.model}
                        placeholder={form.make ? 'Select' : 'Choose make first'}
                        options={form.modelOptions}
                        disabled={!form.make}
                        open={form.openMenu === 'model'}
                        onToggle={() => form.setOpenMenu((m) => (m === 'model' ? null : 'model'))}
                        onSelect={form.pickModel}
                    />
                </Glass>
            </View>

            {/* Glass Range (shown only once make & model are selected) */}
            {form.make && form.model ? (
                <View
                    onLayout={(e) => {
                        form.rangeCardY.current = e.nativeEvent.layout.y;
                    }}
                >
                    <ThemedText style={[styles.sectionHeader, { color: colors.textMuted }]}>ESTIMATED RANGE</ThemedText>
                    <View style={styles.rangeCardWrap}>
                        <Glass radius={22} style={styles.rangeCard}>
                            <View style={styles.rangeHead}>
                                <ThemedText style={[styles.rangeBig, { color: colors.text }]}>{form.range} km</ThemedText>
                                <View style={styles.stepperRow}>
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel="Decrease range by 10 km"
                                        onPress={() => {
                                            tap();
                                            form.setRange((r) => Math.max(100, r - 10));
                                        }}
                                        style={[
                                            styles.stepBtn,
                                            { backgroundColor: wellMutedBg, borderColor: wellBorder, borderWidth: 1.5 },
                                        ]}
                                    >
                                        <Minus size={16} color={colors.text} strokeWidth={2.5} />
                                    </Pressable>
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel="Increase range by 10 km"
                                        onPress={() => {
                                            tap();
                                            form.setRange((r) => Math.min(700, r + 10));
                                        }}
                                        style={[styles.stepBtn, { backgroundColor: isDark ? '#334BC4' : '#273A92' }]}
                                    >
                                        <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
                                    </Pressable>
                                </View>
                            </View>
                            <View style={styles.presetRow}>
                                {VEHICLE_RANGE_PRESETS.map((p) => {
                                    const active = form.range === p;
                                    return (
                                        <Pressable
                                            key={p}
                                            accessibilityRole="button"
                                            accessibilityState={{ selected: active }}
                                            hitSlop={{ top: 6, bottom: 6 }}
                                            onPress={() => {
                                                tap();
                                                form.setRange(p);
                                            }}
                                            style={[
                                                styles.presetChip,
                                                {
                                                    backgroundColor: active ? (isDark ? '#334BC4' : '#273A92') : wellMutedBg,
                                                    borderColor: active ? (isDark ? '#334BC4' : '#273A92') : wellBorder,
                                                    borderWidth: 1.5,
                                                },
                                            ]}
                                        >
                                            <ThemedText style={[styles.presetText, { color: active ? '#FFFFFF' : colors.text }]}>
                                                {p}
                                            </ThemedText>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </Glass>
                        <Animated.View
                            pointerEvents="none"
                            style={[
                                StyleSheet.absoluteFill,
                                styles.rangeHighlight,
                                {
                                    opacity: form.rangeFocus,
                                    borderColor: colors.primary,
                                    backgroundColor: isDark ? 'rgba(130, 152, 255, 0.16)' : 'rgba(39, 58, 146, 0.08)',
                                },
                            ]}
                        />
                    </View>
                </View>
            ) : null}

            {/* Glass Registration & Default */}
            <View>
                <ThemedText style={[styles.sectionHeader, { color: colors.textMuted }]}>REGISTRATION</ThemedText>
                <Glass radius={22}>
                    <View style={{ padding: 12 }}>
                        {form.temp ? (
                            <>
                                <TextInput
                                    value={form.tempReg}
                                    onChangeText={(t) => form.setTempReg(t.toUpperCase())}
                                    onFocus={() => form.setRegFocused(true)}
                                    onBlur={() => {
                                        form.setRegFocused(false);
                                        form.setRegTouched(true);
                                    }}
                                    placeholder="e.g. 24 BH 1234 AA"
                                    placeholderTextColor={colors.textSoft}
                                    autoCapitalize="characters"
                                    returnKeyType="done"
                                    onSubmitEditing={() => Keyboard.dismiss()}
                                    inputAccessoryViewID={Platform.OS === 'ios' ? tempAccessoryId : undefined}
                                    style={[
                                        styles.tempInput,
                                        {
                                            color: colors.text,
                                            backgroundColor: wellBg,
                                            borderColor: form.plateError
                                                ? colors.error
                                                : form.regFocused
                                                  ? colors.primary
                                                  : wellBorder,
                                            borderWidth: form.regFocused || !!form.plateError ? 2 : 1.5,
                                        },
                                    ]}
                                    accessibilityLabel="Temporary registration number"
                                />
                                <AuthKeyboardAccessory
                                    key={tempAccessoryId}
                                    nativeID={tempAccessoryId}
                                    label="Done entering registration"
                                />
                            </>
                        ) : (
                            <>
                                <View
                                    style={[
                                        styles.plate,
                                        {
                                            backgroundColor: wellBg,
                                            borderColor: form.plateError
                                                ? colors.error
                                                : form.regFocused
                                                  ? colors.primary
                                                  : wellBorder,
                                            borderWidth: form.regFocused || !!form.plateError ? 2 : 1.5,
                                        },
                                    ]}
                                >
                                    <View style={styles.plateStripe}>
                                        <ThemedText style={styles.plateStripeText}>IND</ThemedText>
                                    </View>
                                    {VEHICLE_PLATE_PARTS.map((p, i) => (
                                        <TextInput
                                            key={p.key}
                                            ref={(r) => {
                                                form.refs.current[i] = r;
                                            }}
                                            value={form.parts[p.key]}
                                            onChangeText={(t) => form.setPart(i, t)}
                                            onFocus={() => form.setRegFocused(true)}
                                            onBlur={() => {
                                                form.setRegFocused(false);
                                                if (
                                                    i === VEHICLE_PLATE_PARTS.length - 1 ||
                                                    Object.values(form.parts).some((v) => v.length > 0)
                                                ) {
                                                    form.setRegTouched(true);
                                                }
                                            }}
                                            onKeyPress={({ nativeEvent }) => {
                                                if (nativeEvent.key === 'Backspace' && form.parts[p.key].length === 0 && i > 0) {
                                                    form.refs.current[i - 1]?.focus();
                                                }
                                            }}
                                            placeholder={p.placeholder}
                                            placeholderTextColor={colors.textSoft}
                                            autoCapitalize="characters"
                                            keyboardType={p.letters ? 'default' : 'number-pad'}
                                            returnKeyType={i === VEHICLE_PLATE_PARTS.length - 1 ? 'done' : 'next'}
                                            onSubmitEditing={() => {
                                                if (i < VEHICLE_PLATE_PARTS.length - 1) form.refs.current[i + 1]?.focus();
                                                else Keyboard.dismiss();
                                            }}
                                            inputAccessoryViewID={Platform.OS === 'ios' ? partAccessoryId(i) : undefined}
                                            maxLength={i === 0 ? 12 : p.len}
                                            textAlign="center"
                                            style={[styles.plateInput, { flex: p.len === 4 ? 1.6 : 1, color: colors.text }]}
                                            accessibilityLabel={`Registration part ${i + 1}`}
                                        />
                                    ))}
                                </View>
                                {VEHICLE_PLATE_PARTS.map((p, i) => (
                                    <AuthKeyboardAccessory
                                        key={partAccessoryId(i)}
                                        nativeID={partAccessoryId(i)}
                                        label="Done entering registration"
                                    />
                                ))}
                            </>
                        )}
                        {form.plateError ? (
                            <AuthError message={form.plateError} />
                        ) : (
                            <ThemedText style={[styles.plateHint, { color: colors.textMuted }]}>
                                {form.temp ? 'Format: 24 BH 1234 AA' : 'Format: TN 38 BZ 7927'}
                            </ThemedText>
                        )}
                    </View>
                    <View style={[styles.divider, { backgroundColor: divider }]} />
                    <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: form.temp }}
                        onPress={() => {
                            tap();
                            form.setTemp((t) => !t);
                            form.setRegTouched(false);
                        }}
                        style={styles.groupedRow}
                    >
                        <ThemedText style={[styles.tempText, { color: colors.text }]}>Temporary or BH plate</ThemedText>
                        <View
                            style={[
                                styles.box,
                                {
                                    borderColor: form.temp ? (isDark ? '#334BC4' : '#273A92') : wellBorder,
                                    borderWidth: 2,
                                    backgroundColor: form.temp ? (isDark ? '#334BC4' : '#273A92') : 'transparent',
                                },
                            ]}
                        >
                            {form.temp ? <Check size={13} color="#FFFFFF" strokeWidth={3} /> : null}
                        </View>
                    </Pressable>
                    <View style={[styles.divider, { backgroundColor: divider }]} />
                    <Pressable
                        accessibilityRole="switch"
                        accessibilityState={{ checked: form.isDefault }}
                        onPress={handleDefaultPress}
                        style={styles.groupedRow}
                    >
                        <View style={{ flex: 1 }}>
                            <ThemedText style={[styles.defaultText, { color: colors.text }]}>{defaultLabel}</ThemedText>
                        </View>
                        <View
                            style={[
                                styles.toggle,
                                {
                                    backgroundColor: form.isDefault
                                        ? '#6FBE44'
                                        : isDark
                                          ? 'rgba(255,255,255,0.24)'
                                          : '#B8C2DA',
                                },
                            ]}
                        >
                            <View
                                style={[
                                    styles.knob,
                                    { backgroundColor: '#FFFFFF', transform: [{ translateX: form.isDefault ? 20 : 0 }] },
                                ]}
                            />
                        </View>
                    </Pressable>
                </Glass>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { gap: 14 },
    hero: {
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    ghost: {
        position: 'absolute',
        top: 10,
        left: 12,
        right: 12,
        textAlign: 'center',
        fontFamily: FONT_FAMILIES.extraBold,
        letterSpacing: -3,
    },
    heroStage: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        alignItems: 'center',
        justifyContent: 'center',
    },
    heroStageWhite: {
        backgroundColor: '#FFFFFF',
    },
    heroLabel: { position: 'absolute', left: 10, bottom: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    heroMake: { fontFamily: FONT_FAMILIES.bold, fontSize: 11.5 },
    heroModel: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 17, letterSpacing: -0.4 },
    specsBar: { flexDirection: 'row' },
    specCell: { flex: 1, minHeight: 54, alignItems: 'center', justifyContent: 'center', paddingVertical: 10 },
    rangeLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
    specL: { fontSize: 11.5, fontWeight: '500' },
    specV: { fontSize: 15, fontWeight: '700' },
    sectionHeader: { fontSize: 12, fontWeight: '600', letterSpacing: 0.4, marginBottom: 6, marginLeft: 14 },
    groupedRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 48,
        paddingHorizontal: 16,
        gap: 10,
    },
    labelHit: { minHeight: 44, justifyContent: 'center' },
    groupedLabel: { fontSize: 16, fontWeight: '500' },
    groupedRight: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, justifyContent: 'flex-end' },
    groupedInput: { flex: 1, fontSize: 16, fontWeight: '500', textAlign: 'right', paddingVertical: 0 },
    chevronHit: { minWidth: 32, minHeight: 36, alignItems: 'center', justifyContent: 'center' },
    divider: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
    menu: {
        marginHorizontal: 12,
        marginBottom: 10,
        borderRadius: 14,
        borderWidth: 1,
        overflow: 'hidden',
    },
    noMatch: { fontSize: 13.5, fontWeight: '500', textAlign: 'center', paddingVertical: 16 },
    option: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 44,
        paddingHorizontal: 14,
    },
    optionText: { fontSize: 15, fontWeight: '500' },
    rangeCardWrap: { borderRadius: 22 },
    rangeHighlight: { borderRadius: 22, borderWidth: 2 },
    rangeCard: { padding: 14 },
    rangeHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    rangeBig: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4 },
    stepperRow: { flexDirection: 'row', gap: 8 },
    stepBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    presetRow: { flexDirection: 'row', gap: 6, marginTop: 12 },
    presetChip: { flex: 1, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    presetText: { fontSize: 12.5, fontWeight: '600' },
    plate: { flexDirection: 'row', alignItems: 'center', height: 48, borderRadius: 12, borderWidth: 1.5, overflow: 'hidden' },
    plateStripe: { width: 28, height: '100%', backgroundColor: '#273A92', alignItems: 'center', justifyContent: 'center' },
    plateStripeText: {
        fontFamily: FONT_FAMILIES.extraBold,
        fontSize: 9,
        color: '#FFFFFF',
        transform: [{ rotate: '-90deg' }],
        width: 40,
        textAlign: 'center',
    },
    plateInput: {
        height: '100%',
        fontFamily: FONT_FAMILIES.extraBold,
        fontSize: 18,
        letterSpacing: 1,
        paddingHorizontal: 2,
    },
    tempInput: {
        height: 48,
        borderRadius: 12,
        borderWidth: 1.5,
        paddingHorizontal: 14,
        fontFamily: FONT_FAMILIES.semiBold,
        fontSize: 16,
    },
    plateHint: { fontFamily: FONT_FAMILIES.medium, fontSize: 12, marginTop: 8, marginLeft: 2 },
    tempText: { fontSize: 15, fontWeight: '500', flex: 1 },
    box: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
    defaultText: { fontSize: 16, fontWeight: '500' },
    toggle: { width: 50, height: 30, borderRadius: 15, padding: 4, justifyContent: 'center' },
    knob: { width: 22, height: 22, borderRadius: 11 },
});
