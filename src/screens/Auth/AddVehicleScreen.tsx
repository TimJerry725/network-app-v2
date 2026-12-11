import React, { useEffect, useRef, useState } from 'react';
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
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { Check, ChevronDown, Minus, Pencil, Plus } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import {
    AuthClearButton,
    AuthError,
    AuthKeyboardAccessory,
    AuthShell,
    IosAuthButton,
    useGlassFieldColors,
    useReduceMotion,
} from '../../components/auth/AuthShell';
import { Glass } from '../../components/glass/Glass';
import { useVehicles, Vehicle } from '../../context/VehicleContext';
import { EV_CATALOG } from '../../constants/EvCatalog';
import { getCarImage } from '../../constants/EvImages';
import { FONT_FAMILIES } from '../../constants/Tokens';

const RANGE_PRESETS = [250, 350, 450, 550, 650] as const;
const MAKES = Object.keys(EV_CATALOG);
const PARTS = [
    { key: 'state', placeholder: 'TN', len: 2, letters: true },
    { key: 'district', placeholder: '38', len: 2, letters: false },
    { key: 'series', placeholder: 'BZ', len: 2, letters: true },
    { key: 'number', placeholder: '7927', len: 4, letters: false },
] as const;
const REG_ACCESSORY_ID = 'regDoneAccessory';

function tap() {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Inline searchable dropdown without nested interactive elements. */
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

/** Step 4 (or in-app): add an EV (Liquid Glass + Hydra branding). */
export default function AddVehicleScreen({ navigation, route }: any) {
    const { colors, isDark } = useAppTheme();
    const { wellBg, wellMutedBg, wellBorder, divider } = useGlassFieldColors();
    const reduceMotion = useReduceMotion();
    const { width } = useWindowDimensions();
    const { vehicles, addVehicle, selectVehicle } = useVehicles();
    const inApp = route?.params?.mode === 'inApp';

    const [make, setMake] = useState('');
    const [model, setModel] = useState('');
    const [range, setRange] = useState(225);
    const [parts, setParts] = useState<Record<string, string>>({ state: '', district: '', series: '', number: '' });
    const [temp, setTemp] = useState(false);
    const [tempReg, setTempReg] = useState('');
    const [regFocused, setRegFocused] = useState(false);
    const [regTouched, setRegTouched] = useState(false);
    const [isDefault, setIsDefault] = useState(() => (inApp ? vehicles.length === 0 : true));
    const [openMenu, setOpenMenu] = useState<'make' | 'model' | null>(null);

    const refs = useRef<(TextInputInstance | null)[]>([]);
    const scrollRef = useRef<any>(null);
    const formCardY = useRef(0);
    const rangeCardY = useRef(0);
    const rangeFocus = useRef(new Animated.Value(0)).current;
    const rangeFocusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (rangeFocusTimer.current) clearTimeout(rangeFocusTimer.current);
        };
    }, []);

    const scrollToRange = () => {
        tap();
        setOpenMenu(null);
        scrollRef.current?.scrollTo({ y: Math.max(0, rangeCardY.current - 90), animated: !reduceMotion });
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
    };

    useEffect(() => {
        if (!openMenu) return;
        const offset = Math.max(0, formCardY.current + (openMenu === 'model' ? 52 : 0) - 100);
        const t = setTimeout(() => {
            scrollRef.current?.scrollTo({ y: offset, animated: !reduceMotion });
        }, 80);
        return () => clearTimeout(t);
    }, [openMenu, reduceMotion]);

    const models = make ? EV_CATALOG[make]?.models ?? [] : [];
    const cat = make ? EV_CATALOG[make] : undefined;
    const regOk = temp ? tempReg.trim().length >= 4 : PARTS.every((p) => (parts[p.key] ?? '').length === p.len);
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
    const footerHint =
        missingParts.length > 0 ? `Next: choose ${missingParts.join(', ')}` : '';

    // The car drives in from the right once both make and model are chosen
    const reveal = useRef(new Animated.Value(0)).current;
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

    const pickMake = (m: string) => {
        tap();
        setMake(m);
        setModel('');
        setOpenMenu(null);
        const c = EV_CATALOG[m];
        if (c) setRange(Math.min(700, Math.max(100, c.defaultRange)));
    };

    const setPart = (i: number, text: string) => {
        const alnum = text.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        // Full-plate paste (e.g. TN38BZ7927 or TN 38 BZ 7927)
        if (alnum.length > PARTS[i].len) {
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
        const p = PARTS[i];
        const clean = (p.letters ? text.replace(/[^a-zA-Z]/g, '') : text.replace(/[^0-9]/g, ''))
            .toUpperCase()
            .slice(0, p.len);
        setParts((prev) => ({ ...prev, [p.key]: clean }));
        if (clean.length === p.len && i < PARTS.length - 1) {
            refs.current[i + 1]?.focus();
        }
    };

    const finish = () => {
        setRegTouched(true);
        if (!valid) {
            if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
            return;
        }
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        const reg = temp
            ? tempReg.trim().toUpperCase()
            : `${parts.state} ${parts.district} ${parts.series} ${parts.number}`;
        const v: Vehicle = {
            id: String(Date.now()),
            nickname: `${make} ${model}`,
            make,
            model,
            year: String(new Date().getFullYear()),
            registrationNumber: reg,
            connectorType: 'CCS2',
            batteryCapacity: cat?.defaultBattery ?? 50,
            maxDcRateKw: cat?.defaultDcRate ?? 60,
            currentBattery: 60,
            estRangeKm: range,
            chargeTarget: 80,
            autochargeEnabled: false,
            vidTag: `VID-${make.slice(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
            perks: [],
        };
        addVehicle(v, isDefault);
        if (isDefault) selectVehicle(v.id);
        if (inApp) {
            navigation.goBack();
        } else {
            navigation.reset({
                index: 0,
                routes: [{ name: 'Main', params: { screen: 'Map', params: { showGracePeriod: true } } }],
            });
        }
    };

    const heroW = width - 48;
    const heroH = 148;

    return (
        <AuthShell
            step={inApp ? 1 : 4}
            title="Add your car"
            onBack={() => navigation.goBack()}
            scrollRef={scrollRef}
            footer={
                <View style={styles.footerWrap}>
                    {footerHint ? (
                        <ThemedText style={[styles.footerHint, { color: colors.textMuted }]}>{footerHint}</ThemedText>
                    ) : null}
                    <IosAuthButton
                        title={inApp ? 'Add vehicle' : 'Finish'}
                        onPress={finish}
                        disabled={!valid}
                        icon={<Check size={18} color="#FFFFFF" strokeWidth={3} />}
                    />
                </View>
            }
        >
            {/* Liquid Glass car showcase: hidden until make & model are picked */}
            {make && model ? (
                <Glass
                    radius={24}
                    style={[styles.hero, { height: heroH }]}
                >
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
                        {model.split(' ')[0].toUpperCase()}
                    </ThemedText>
                    <Animated.Image
                        key={`${make}-${model}`}
                        source={getCarImage(make, model)}
                        resizeMode="contain"
                        accessibilityLabel={`${make} ${model}`}
                        style={{
                            width: heroW - 16,
                            height: heroH - 24,
                            opacity: reveal.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
                            transform: [
                                {
                                    translateX: reveal.interpolate({
                                        inputRange: [0, 0.82, 1],
                                        outputRange: [heroW, -8, 0],
                                    }),
                                },
                                { scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
                            ],
                        }}
                    />
                    <View style={styles.heroLabel}>
                        <ThemedText style={[styles.heroMake, { color: colors.textMuted }]}>{make}</ThemedText>
                        <ThemedText style={[styles.heroModel, { color: colors.text }]}>{model}</ThemedText>
                    </View>
                </Glass>
            ) : null}

            {model && cat ? (
                <Glass radius={20} style={styles.specsBar}>
                    {[
                        ['Battery', `${cat.defaultBattery} kWh`],
                        ['Max DC', `${cat.defaultDcRate} kW`],
                        ['Range', `${range} km`],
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
                                onPress={scrollToRange}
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
                    formCardY.current = e.nativeEvent.layout.y;
                }}
            >
                <ThemedText style={[styles.sectionHeader, { color: colors.textMuted }]}>VEHICLE</ThemedText>
                <Glass radius={22}>
                    <Dropdown
                        label="Make"
                        value={make}
                        placeholder="Select"
                        options={MAKES}
                        open={openMenu === 'make'}
                        onToggle={() => setOpenMenu((m) => (m === 'make' ? null : 'make'))}
                        onSelect={pickMake}
                    />
                    <View style={[styles.divider, { backgroundColor: divider }]} />
                    <Dropdown
                        label="Model"
                        value={model}
                        placeholder={make ? 'Select' : 'Choose make first'}
                        options={models}
                        disabled={!make}
                        open={openMenu === 'model'}
                        onToggle={() => setOpenMenu((m) => (m === 'model' ? null : 'model'))}
                        onSelect={(m) => {
                            tap();
                            setModel(m);
                            setOpenMenu(null);
                        }}
                    />
                </Glass>
            </View>

            {/* Glass Range (shown only once make & model are selected) */}
            {make && model ? (
                <View
                    onLayout={(e) => {
                        rangeCardY.current = e.nativeEvent.layout.y;
                    }}
                >
                    <ThemedText style={[styles.sectionHeader, { color: colors.textMuted }]}>ESTIMATED RANGE</ThemedText>
                    <View style={styles.rangeCardWrap}>
                        <Glass radius={22} style={styles.rangeCard}>
                            <View style={styles.rangeHead}>
                                <ThemedText style={[styles.rangeBig, { color: colors.text }]}>{range} km</ThemedText>
                                <View style={styles.stepperRow}>
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel="Decrease range by 10 km"
                                        onPress={() => {
                                            tap();
                                            setRange((r) => Math.max(100, r - 10));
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
                                            setRange((r) => Math.min(700, r + 10));
                                        }}
                                        style={[styles.stepBtn, { backgroundColor: isDark ? '#334BC4' : '#273A92' }]}
                                    >
                                        <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
                                    </Pressable>
                                </View>
                            </View>
                            <View style={styles.presetRow}>
                                {RANGE_PRESETS.map((p) => {
                                    const active = range === p;
                                    return (
                                        <Pressable
                                            key={p}
                                            accessibilityRole="button"
                                            accessibilityState={{ selected: active }}
                                            hitSlop={{ top: 6, bottom: 6 }}
                                            onPress={() => {
                                                tap();
                                                setRange(p);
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
                                    opacity: rangeFocus,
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
                        {temp ? (
                            <TextInput
                                value={tempReg}
                                onChangeText={(t) => setTempReg(t.toUpperCase())}
                                onFocus={() => setRegFocused(true)}
                                onBlur={() => {
                                    setRegFocused(false);
                                    setRegTouched(true);
                                }}
                                placeholder="e.g. 24 BH 1234 AA"
                                placeholderTextColor={colors.textSoft}
                                autoCapitalize="characters"
                                returnKeyType="done"
                                onSubmitEditing={() => Keyboard.dismiss()}
                                inputAccessoryViewID={Platform.OS === 'ios' ? REG_ACCESSORY_ID : undefined}
                                style={[
                                    styles.tempInput,
                                    {
                                        color: colors.text,
                                        backgroundColor: wellBg,
                                        borderColor: plateError
                                            ? colors.error
                                            : regFocused
                                              ? colors.primary
                                              : wellBorder,
                                        borderWidth: regFocused || !!plateError ? 2 : 1.5,
                                    },
                                ]}
                                accessibilityLabel="Temporary registration number"
                            />
                        ) : (
                            <View
                                style={[
                                    styles.plate,
                                    {
                                        backgroundColor: wellBg,
                                        borderColor: plateError
                                            ? colors.error
                                            : regFocused
                                              ? colors.primary
                                              : wellBorder,
                                        borderWidth: regFocused || !!plateError ? 2 : 1.5,
                                    },
                                ]}
                            >
                                <View style={styles.plateStripe}>
                                    <ThemedText style={styles.plateStripeText}>IND</ThemedText>
                                </View>
                                {PARTS.map((p, i) => (
                                    <TextInput
                                        key={p.key}
                                        ref={(r) => {
                                            refs.current[i] = r;
                                        }}
                                        value={parts[p.key]}
                                        onChangeText={(t) => setPart(i, t)}
                                        onFocus={() => setRegFocused(true)}
                                        onBlur={() => {
                                            setRegFocused(false);
                                            if (i === PARTS.length - 1 || Object.values(parts).some((v) => v.length > 0)) {
                                                setRegTouched(true);
                                            }
                                        }}
                                        onKeyPress={({ nativeEvent }) => {
                                            if (nativeEvent.key === 'Backspace' && parts[p.key].length === 0 && i > 0) {
                                                refs.current[i - 1]?.focus();
                                            }
                                        }}
                                        placeholder={p.placeholder}
                                        placeholderTextColor={colors.textSoft}
                                        autoCapitalize="characters"
                                        keyboardType={p.letters ? 'default' : 'number-pad'}
                                        returnKeyType={i === PARTS.length - 1 ? 'done' : 'next'}
                                        onSubmitEditing={() => {
                                            if (i < PARTS.length - 1) refs.current[i + 1]?.focus();
                                            else Keyboard.dismiss();
                                        }}
                                        inputAccessoryViewID={Platform.OS === 'ios' ? REG_ACCESSORY_ID : undefined}
                                        maxLength={i === 0 ? 12 : p.len}
                                        textAlign="center"
                                        style={[styles.plateInput, { flex: p.len === 4 ? 1.6 : 1, color: colors.text }]}
                                        accessibilityLabel={`Registration part ${i + 1}`}
                                    />
                                ))}
                            </View>
                        )}
                        {plateError ? (
                            <AuthError message={plateError} />
                        ) : (
                            <ThemedText style={[styles.plateHint, { color: colors.textMuted }]}>
                                {temp ? 'Format: 24 BH 1234 AA' : 'Format: TN 38 BZ 7927'}
                            </ThemedText>
                        )}
                    </View>
                    <View style={[styles.divider, { backgroundColor: divider }]} />
                    <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: temp }}
                        onPress={() => {
                            tap();
                            setTemp((t) => !t);
                            setRegTouched(false);
                        }}
                        style={styles.groupedRow}
                    >
                        <ThemedText style={[styles.tempText, { color: colors.text }]}>Temporary or BH plate</ThemedText>
                        <View
                            style={[
                                styles.box,
                                {
                                    borderColor: temp ? (isDark ? '#334BC4' : '#273A92') : wellBorder,
                                    borderWidth: 2,
                                    backgroundColor: temp ? (isDark ? '#334BC4' : '#273A92') : 'transparent',
                                },
                            ]}
                        >
                            {temp ? <Check size={13} color="#FFFFFF" strokeWidth={3} /> : null}
                        </View>
                    </Pressable>
                    <View style={[styles.divider, { backgroundColor: divider }]} />
                    <Pressable
                        accessibilityRole="switch"
                        accessibilityState={{ checked: isDefault }}
                        onPress={() => {
                            tap();
                            setIsDefault((d) => !d);
                        }}
                        style={styles.groupedRow}
                    >
                        <View style={{ flex: 1 }}>
                            <ThemedText style={[styles.defaultText, { color: colors.text }]}>Default vehicle</ThemedText>
                        </View>
                        <View
                            style={[
                                styles.toggle,
                                {
                                    backgroundColor: isDefault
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
                                    { backgroundColor: '#FFFFFF', transform: [{ translateX: isDefault ? 20 : 0 }] },
                                ]}
                            />
                        </View>
                    </Pressable>
                </Glass>
            </View>

            <AuthKeyboardAccessory nativeID={REG_ACCESSORY_ID} label="Done entering registration" />
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    footerWrap: { gap: 8 },
    footerHint: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, textAlign: 'left' },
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
    heroLabel: { position: 'absolute', left: 14, bottom: 10 },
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
