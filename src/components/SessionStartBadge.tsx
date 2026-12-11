import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CreditCard, Keyboard, ScanLine, Smartphone, Zap } from './sf/icons';
import { ThemedText } from './ThemedText';
import { SessionStartMethod } from '../context/ChargingContext';
import { FONT_FAMILIES } from '../constants/Tokens';

export function StartMethodIcon({
    method,
    size = 13,
    color,
}: {
    method: SessionStartMethod;
    size?: number;
    color: string;
}) {
    switch (method) {
        case 'QR Scan':
            return <ScanLine size={size} color={color} strokeWidth={2.2} />;
        case 'Autocharge':
            return <Zap size={size} color={color} fill={color} strokeWidth={2.2} />;
        case 'RFID Card':
            return <CreditCard size={size} color={color} strokeWidth={2.2} />;
        case 'Charger ID':
            return <Keyboard size={size} color={color} strokeWidth={2.2} />;
        case 'Mobile App':
        default:
            return <Smartphone size={size} color={color} strokeWidth={2.2} />;
    }
}

export function SessionStartPill({
    method,
    bg,
    fg,
    rightText,
    rightColor,
}: {
    method: SessionStartMethod;
    bg: string;
    fg: string;
    rightText?: string;
    rightColor?: string;
}) {
    return (
        <View style={[styles.pill, { backgroundColor: bg }]}>
            <StartMethodIcon method={method} size={13} color={fg} />
            <ThemedText style={[styles.text, { color: fg }]} numberOfLines={1}>
                Started via {method}
            </ThemedText>
            {rightText ? (
                <ThemedText style={[styles.rightText, { color: rightColor ?? fg }]} numberOfLines={1}>
                    {rightText}
                </ThemedText>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    pill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 10,
        alignSelf: 'flex-start',
    },
    text: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 12,
        fontWeight: '700',
    },
    rightText: {
        fontFamily: FONT_FAMILIES.medium,
        fontSize: 11.5,
        fontWeight: '600',
        marginLeft: 4,
    },
});
