/**
 * VinAudit Vehicle Images API v3 client.
 * Docs: https://data.vinaudit.com/docs/api/images/vehicle-images
 *
 * Fetches rendered OEM-style vehicle images (`data:<content_type>;base64,...` or URL)
 * using YMMT spec IDs (`year_make_model`) at model granularity (`granularity=model`),
 * caching results and returning `null` cleanly when unavailable so callers render
 * the empty-car placeholder asset instead.
 */

const VINAUDIT_IMAGES_ENDPOINT = 'https://images.vinaudit.com/v3/images';
const REQUEST_TIMEOUT_MS = 6000;
const MAX_CACHE_ENTRIES = 40;

const MODEL_SLUG_OVERRIDES: Record<string, string[]> = {
    'Hyundai|IONIQ 5': ['ioniq-5', 'ioniq_5'],
    'Hyundai|Kona Electric': ['kona-electric', 'kona'],
    'Porsche|Macan EV': ['macan-electric', 'macan'],
    'Volvo|XC40 Recharge': ['xc40-recharge', 'xc40'],
    'Volvo|C40 Recharge': ['c40-recharge', 'c40'],
    'Audi|Q8 e-tron': ['q8-e-tron', 'e-tron'],
    'Audi|Q4 e-tron': ['q4-e-tron'],
    'Audi|e-tron GT': ['e-tron-gt'],
    'Tata|Nexon.ev': ['nexon-ev', 'nexon'],
    'Tata|Punch.ev': ['punch-ev', 'punch'],
    'Tata|Tiago.ev': ['tiago-ev', 'tiago'],
    'Tata|Tigor.ev': ['tigor-ev', 'tigor'],
    'Tata|Curvv.ev': ['curvv-ev', 'curvv'],
    'Tata|Harrier.ev': ['harrier-ev', 'harrier'],
};

type VinAuditImageItem =
    | string
    | {
          content_type?: string;
          data?: string;
          url?: string;
      };

type VinAuditResponse = {
    success?: boolean;
    images?: VinAuditImageItem[];
    error?: string;
};

const imageCache = new Map<string, string | null>();
const inFlightRequests = new Map<string, Promise<string | null>>();

function slugifySegment(value: string): string {
    return value
        .trim()
        .toLowerCase()
        .replace(/\./g, '-')
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
}

function getApiKey(): string {
    return (process.env.EXPO_PUBLIC_VINAUDIT_API_KEY ?? '').trim();
}

function setBoundedCache(key: string, value: string | null) {
    if (imageCache.size >= MAX_CACHE_ENTRIES && !imageCache.has(key)) {
        const oldestKey = imageCache.keys().next().value;
        if (oldestKey !== undefined) imageCache.delete(oldestKey);
    }
    imageCache.set(key, value);
}

/** Whether this vehicle is explicitly the "No Preview" placeholder option. */
export function isNoPreviewVehicle(make?: string, model?: string): boolean {
    const cleanMake = make ? slugifySegment(make) : '';
    const cleanModel = model ? model.trim().toLowerCase() : '';
    return cleanMake === 'no-preview' || cleanModel === 'no preview';
}

/** Whether VinAudit lookup should be skipped (No Preview or generic Other vehicle). */
export function shouldSkipVinAuditLookup(make?: string, model?: string): boolean {
    if (isNoPreviewVehicle(make, model)) return true;
    const cleanMake = make ? slugifySegment(make) : '';
    const cleanModel = model ? model.trim().toLowerCase() : '';
    return cleanMake === 'other' || cleanModel === 'custom ev model';
}

/** Build ordered candidate `year_make_model` IDs accepted by VinAudit's `id` parameter. */
export function buildVinAuditSpecIds(make: string, model: string, year?: string): string[] {
    if (shouldSkipVinAuditLookup(make, model)) return [];

    const cleanMake = slugifySegment(make);
    if (!cleanMake) return [];

    const trimmedModel = model.trim();
    if (!trimmedModel) return [];

    const overrideSlugs = MODEL_SLUG_OVERRIDES[`${make.trim()}|${trimmedModel}`] ?? [];
    const primarySlug = slugifySegment(trimmedModel);
    const strippedSuffix = slugifySegment(trimmedModel.replace(/\b(ev|electric|recharge)\b/gi, ''));
    const modelSlugs = Array.from(
        new Set([...overrideSlugs, primarySlug, strippedSuffix].filter(Boolean))
    );

    const parsedYear = year?.trim().match(/^\d{4}$/) ? year.trim() : '';
    const candidateYears = Array.from(
        new Set([parsedYear, '2024', '2023'].filter(Boolean))
    );

    const ids: string[] = [];
    for (const mSlug of modelSlugs) {
        for (const y of candidateYears) {
            ids.push(`${y}_${cleanMake}_${mSlug}`);
            if (ids.length >= 3) return ids;
        }
    }
    return ids;
}

function extractImageUri(payload: VinAuditResponse): string | null {
    if (!payload.success || !Array.isArray(payload.images) || payload.images.length === 0) {
        return null;
    }
    const first = payload.images[0];
    if (typeof first === 'string' && first.trim()) {
        return first.trim();
    }
    if (first && typeof first === 'object') {
        if (first.data) {
            const mime = first.content_type || 'image/png';
            return `data:${mime};base64,${first.data}`;
        }
        if (first.url && first.url.trim()) {
            return first.url.trim();
        }
    }
    return null;
}

async function querySpecId(specId: string, apiKey: string): Promise<{ uri: string | null; fatalAuthError: boolean }> {
    const query = [
        `id=${encodeURIComponent(specId)}`,
        `key=${encodeURIComponent(apiKey)}`,
        'format=json',
        'pose=front_right',
        'background=white',
        'size=small',
        'granularity=model',
        'crop=true',
    ].join('&');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
        const res = await fetch(`${VINAUDIT_IMAGES_ENDPOINT}?${query}`, {
            method: 'GET',
            signal: controller.signal,
        });
        const payload = (await res.json()) as VinAuditResponse;
        const uri = extractImageUri(payload);
        if (uri) return { uri, fatalAuthError: false };

        const fatalAuthError =
            payload.error === 'unauthorized_request' ||
            payload.error === 'billing_limit_exceeded' ||
            payload.error === 'rate_limit_exceeded';
        return { uri: null, fatalAuthError };
    } catch {
        return { uri: null, fatalAuthError: false };
    } finally {
        clearTimeout(timeoutId);
    }
}

/**
 * Resolve a vehicle photo URI from VinAudit (`https://images.vinaudit.com/v3/images`).
 * Returns `null` when no API key is set or when no image exists for that vehicle.
 */
export async function fetchVinAuditCarImageUri(
    make?: string,
    model?: string,
    year?: string
): Promise<string | null> {
    if (!make || !model || shouldSkipVinAuditLookup(make, model)) return null;

    const apiKey = getApiKey();
    if (!apiKey) return null;

    const cacheKey = `${year ?? ''}|${make.trim().toLowerCase()}|${model.trim().toLowerCase()}`;
    if (imageCache.has(cacheKey)) {
        return imageCache.get(cacheKey) ?? null;
    }

    const existing = inFlightRequests.get(cacheKey);
    if (existing) return existing;

    const task = (async () => {
        const candidateIds = buildVinAuditSpecIds(make, model, year);
        for (const specId of candidateIds) {
            const { uri, fatalAuthError } = await querySpecId(specId, apiKey);
            if (uri) {
                setBoundedCache(cacheKey, uri);
                return uri;
            }
            if (fatalAuthError) break;
        }
        setBoundedCache(cacheKey, null);
        return null;
    })().finally(() => {
        inFlightRequests.delete(cacheKey);
    });

    inFlightRequests.set(cacheKey, task);
    return task;
}

/** Synchronously read a cached VinAudit URI if one has already resolved. */
export function getCachedVinAuditCarImageUri(make?: string, model?: string, year?: string): string | null | undefined {
    if (!make || !model) return undefined;
    const cacheKey = `${year ?? ''}|${make.trim().toLowerCase()}|${model.trim().toLowerCase()}`;
    return imageCache.get(cacheKey);
}
