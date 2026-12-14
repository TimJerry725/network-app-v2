import { useEffect, useState } from 'react';
import { ImageSourcePropType } from 'react-native';
import {
    fetchVinAuditCarImageUri,
    getCachedVinAuditCarImageUri,
    isNoPreviewVehicle,
    shouldSkipVinAuditLookup,
} from '../services/vinAuditImages';

/** Default transparent studio car artwork used for vehicles without a VinAudit/bundled render. */
export const DEFAULT_CAR: ImageSourcePropType = require('../../assets/images/profile-car.webp');

/** Empty-car placeholder artwork rendered exclusively for the "No Preview" vehicle option. */
export const EMPTY_CAR_PLACEHOLDER: ImageSourcePropType = require('../../assets/Empty_car_Placeholder.png');

const MODEL_IMAGES: Record<string, ImageSourcePropType> = {};

/**
 * Synchronous car photo lookup for a make/model pair.
 * Returns `EMPTY_CAR_PLACEHOLDER` only for "No Preview"; otherwise returns bundled model override or `DEFAULT_CAR`.
 */
export function getCarImage(make?: string, model?: string): ImageSourcePropType {
    if (isNoPreviewVehicle(make, model)) return EMPTY_CAR_PLACEHOLDER;
    if (!make || !model) return DEFAULT_CAR;
    return MODEL_IMAGES[`${make} ${model}`] ?? DEFAULT_CAR;
}

/**
 * Resolves vehicle artwork:
 * - `"No Preview"` -> `EMPTY_CAR_PLACEHOLDER` (`hasWhiteBackground: true`, `isPlaceholder: true`)
 * - Bundled / VinAudit render -> `{ uri }` (`hasWhiteBackground: true` for white-bg VinAudit renders)
 * - Other / fallback -> `DEFAULT_CAR` (`profile-car.webp`, transparent cutout)
 */
export function useCarImage(
    make?: string,
    model?: string,
    year?: string
): {
    source: ImageSourcePropType;
    isPlaceholder: boolean;
    hasWhiteBackground: boolean;
    loading: boolean;
    onError: () => void;
} {
    const noPreview = isNoPreviewVehicle(make, model);
    const skipRemote = shouldSkipVinAuditLookup(make, model);
    const bundled = !skipRemote && make && model ? MODEL_IMAGES[`${make} ${model}`] : undefined;
    const cachedUri = !skipRemote && !bundled ? getCachedVinAuditCarImageUri(make, model, year) : undefined;

    const [remoteUri, setRemoteUri] = useState<string | null>(cachedUri ?? null);
    const [loading, setLoading] = useState<boolean>(!skipRemote && !bundled && !!make && !!model && cachedUri === undefined);
    const [loadFailed, setLoadFailed] = useState<boolean>(false);

    useEffect(() => {
        setLoadFailed(false);

        if (skipRemote || bundled || !make || !model) {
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
    }, [skipRemote, bundled, make, model, year]);

    if (noPreview) {
        return {
            source: EMPTY_CAR_PLACEHOLDER,
            isPlaceholder: true,
            hasWhiteBackground: true,
            loading: false,
            onError: () => {},
        };
    }

    if (bundled) {
        return {
            source: bundled,
            isPlaceholder: false,
            hasWhiteBackground: false,
            loading: false,
            onError: () => {},
        };
    }

    if (remoteUri && !loadFailed) {
        return {
            source: { uri: remoteUri },
            isPlaceholder: false,
            hasWhiteBackground: true,
            loading,
            onError: () => setLoadFailed(true),
        };
    }

    return {
        source: DEFAULT_CAR,
        isPlaceholder: false,
        hasWhiteBackground: false,
        loading,
        onError: () => {},
    };
}
