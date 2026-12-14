import { useEffect, useState } from 'react';
import { ImageSourcePropType } from 'react-native';
import {
    fetchVinAuditCarImageUri,
    getCachedVinAuditCarImageUri,
    isNoPreviewVehicle,
} from '../services/vinAuditImages';

/**
 * Empty-car illustration rendered whenever a vehicle photo is unavailable or fails to load.
 */
export const EMPTY_CAR_PLACEHOLDER: ImageSourcePropType = require('../../assets/Empty_car_Placeholder.png');

const MODEL_IMAGES: Record<string, ImageSourcePropType> = {};

/**
 * Synchronous car photo lookup for a make/model pair; returns bundled override or Empty_car_Placeholder.
 */
export function getCarImage(make?: string, model?: string): ImageSourcePropType {
    if (!make || !model) return EMPTY_CAR_PLACEHOLDER;
    return MODEL_IMAGES[`${make} ${model}`] ?? EMPTY_CAR_PLACEHOLDER;
}

/**
 * Resolves vehicle artwork from local overrides or the VinAudit Vehicle Images API,
 * falling back to `EMPTY_CAR_PLACEHOLDER` whenever unavailable or missing.
 */
export function useCarImage(
    make?: string,
    model?: string,
    year?: string
): {
    source: ImageSourcePropType;
    isPlaceholder: boolean;
    loading: boolean;
    onError: () => void;
} {
    const noPreview = isNoPreviewVehicle(make, model);
    const bundled = !noPreview && make && model ? MODEL_IMAGES[`${make} ${model}`] : undefined;
    const cachedUri = !noPreview && !bundled ? getCachedVinAuditCarImageUri(make, model, year) : undefined;

    const [remoteUri, setRemoteUri] = useState<string | null>(cachedUri ?? null);
    const [loading, setLoading] = useState<boolean>(!noPreview && !bundled && !!make && !!model && cachedUri === undefined);
    const [loadFailed, setLoadFailed] = useState<boolean>(false);

    useEffect(() => {
        setLoadFailed(false);

        if (noPreview || bundled || !make || !model) {
            setRemoteUri(null);
            setLoading(false);
            return;
        }

        const cached = getCachedVinAuditCarImageUri(make, model, year);
        if (cached !== undefined) {
            setRemoteUri(cached);
            setLoading(false);
            return;
        }

        let active = true;
        setRemoteUri(null);
        setLoading(true);

        fetchVinAuditCarImageUri(make, model, year)
            .then((uri) => {
                if (!active) return;
                setRemoteUri(uri);
                setLoading(false);
            })
            .catch(() => {
                if (!active) return;
                setRemoteUri(null);
                setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [noPreview, bundled, make, model, year]);

    if (bundled) {
        return {
            source: bundled,
            isPlaceholder: false,
            loading: false,
            onError: () => {},
        };
    }

    if (remoteUri && !loadFailed) {
        return {
            source: { uri: remoteUri },
            isPlaceholder: false,
            loading,
            onError: () => setLoadFailed(true),
        };
    }

    return {
        source: EMPTY_CAR_PLACEHOLDER,
        isPlaceholder: true,
        loading,
        onError: () => {},
    };
}
