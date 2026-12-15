import { encryptName, decryptName } from '../utils/crypto';
import { savePdfBlob } from '../utils/pdfDownload';

const API_URL = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '');
const AUTH_TOKEN_KEY = 'omiver_auth_token';
const PERSISTENT_LOGIN_KEY = 'omiver_persistent_login';
const CUSTOM_PROFILE_KEY = 'omiver_custom_profile_key';

export const getCustomProfileKey = (): string | null => {
    return localStorage.getItem(CUSTOM_PROFILE_KEY);
};

export const setCustomProfileKey = (key?: string | null): void => {
    if (!key) {
        localStorage.removeItem(CUSTOM_PROFILE_KEY);
    } else {
        localStorage.setItem(CUSTOM_PROFILE_KEY, key);
    }
};

export const clearCustomProfileKey = (): void => {
    localStorage.removeItem(CUSTOM_PROFILE_KEY);
};

export const decryptProfileData = async <T extends Record<string, any>>(data: T): Promise<T> => {
    if (!data) return data;
    const key = getCustomProfileKey();
    const result = { ...data } as any;
    if (typeof result.first_name === 'string' && result.first_name.startsWith('client_enc:')) {
        result.first_name = key ? await decryptName(result.first_name, key) : '[Locked]';
    }
    if (typeof result.last_name === 'string' && result.last_name.startsWith('client_enc:')) {
        result.last_name = key ? await decryptName(result.last_name, key) : '[Locked]';
    }
    return result as T;
};

export const decryptPatientsArray = async (patients: any[]): Promise<any[]> => {
    if (!patients) return patients;
    return Promise.all(patients.map(p => decryptProfileData(p)));
};

export const decryptDashboardData = async (data: any): Promise<any> => {
    if (!data || !data.profile) return data;
    const key = getCustomProfileKey();
    const result = { ...data };
    if (result.profile && typeof result.profile.name === 'string') {
        const name = result.profile.name as string;
        const parts = name.split(' ');
        const decryptedParts = await Promise.all(parts.map(async part => {
            if (part.startsWith('client_enc:')) {
                return key ? await decryptName(part, key) : '[Locked]';
            }
            return part;
        }));
        result.profile.name = decryptedParts.join(' ').trim();
    }
    return result;
};

export const setAuthToken = (token?: string | null): void => {
    if (!token) {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        return;
    }
    localStorage.setItem(AUTH_TOKEN_KEY, token);
};

export const clearAuthToken = (): void => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
};

export const getAuthToken = (): string | null => {
    return localStorage.getItem(AUTH_TOKEN_KEY);
};

export const setPersistentLogin = (loginInfo?: { userId: string; userType: 'PROVIDER' | 'INDIVIDUAL'; clientId: number; email: string } | null): void => {
    if (!loginInfo) {
        localStorage.removeItem(PERSISTENT_LOGIN_KEY);
        return;
    }
    localStorage.setItem(PERSISTENT_LOGIN_KEY, JSON.stringify(loginInfo));
};

export const getPersistentLogin = (): { userId: string; userType: 'PROVIDER' | 'INDIVIDUAL'; clientId: number; email: string } | null => {
    try {
        const stored = localStorage.getItem(PERSISTENT_LOGIN_KEY);
        return stored ? JSON.parse(stored) : null;
    } catch {
        return null;
    }
};

export const clearPersistentLogin = (): void => {
    localStorage.removeItem(PERSISTENT_LOGIN_KEY);
};

export const verifyToken = async (): Promise<boolean> => {
    const token = getAuthToken();
    if (!token) return false;
    
    try {
        const response = await fetch(`${API_URL}/verify-token`, {
            headers: withAuthHeaders(),
            credentials: 'include',
        });
        return response.ok;
    } catch {
        return false;
    }
};


/**
 * Builds the standard header set for an authenticated request.
 *
 * Both the bearer token AND the CSRF token are attached. The CSRF header used
 * to be added only when there was *no* bearer token, which was wrong: every
 * request in this module is sent with `credentials: 'include'`, so DRF's
 * SessionAuthentication also runs and enforces CSRF on unsafe methods. Sending
 * the header unconditionally is harmless when it is not required, and fixes the
 * mutating endpoints that previously omitted it entirely.
 *
 * Note: `getCookie` is declared later in this module. That is safe — this is a
 * function body, so the lookup happens at call time, long after module init.
 */
const withAuthHeaders = (headers: Record<string, string> = {}): Record<string, string> => {
    const out: Record<string, string> = { ...headers };

    const token = getAuthToken();
    if (token) out.Authorization = `Token ${token}`;

    const csrf = getCookie('csrftoken');
    if (csrf) out['X-CSRFToken'] = csrf;

    return out;
};

export interface LoginResponse {
    token?: string;
    access_token?: string;
    token_type: string;
    user_id: number;
    email: string;
    account_type: string;
    type?: 'PROVIDER' | 'INDIVIDUAL';
    first_name?: string;
    last_name?: string;
    allergies?: string;
    avoided_cusisines?: string;
    date_of_birth?: string;
    dietary_preference_mode?: string;
    dietary_preferences?: string;
    dietary_recall?: string;
    exercise_recall?: string;
    dietary_typicality?: number;
    nutritional_goal?: string;
    ethnicity?: string;
    execrise_days_per_week?: number;
    exercise_types?: string;
    fitness_goal?: string;
    health_conditions?: string;
    height?: number;
    preferred_cuisines?: string;
    provider_notes?: string;
    referral_code?: string;
    weekly_exercise_routine?: string;
    weight?: number;
    sport: string;
    id?: number;
}

export interface RegisterResponse {
    id: number;
    email: string;
    account_type: string;
    access_token?: string;
    token_type?: string;
    token?: string;
    referral_code?: string;
}

export interface BiomarkerResultItem {
    value: number;
    unit: string;
    biomarker_name: string;
    normal_range: string;
    status: string;
}

export interface BiomarkerSection {
    biomarker_count: number;
    results: BiomarkerResultItem[];
}

export interface DashboardProfile {
    name?: string;
    age?: number | string;
    height?: number | string;
    weight?: number | string;
}

export interface Dashboard {
    health_score?: number;
    optimal_biomarkers?: number;
    total_biomarkers?: number;
    profile?: DashboardProfile;
    recommendations?: string[];
    biomarker_results?: Record<string, BiomarkerSection>;
}

export interface Kit {
    id: number;
    name?: string;
    // Backend provides a minimal kit shape; frontend consumes a richer display shape.
    // Make these optional so components can use / map them freely.
    title?: string;
    description?: string;
    subtitle?: string;
    // price may be number from API but components often render a formatted string
    price: number | string;
    frequency?: string;
    color?: string;
    badge?: string;
    features?: string[];
    active?: boolean;
}

/**
 * The order's position in the kit's round trip. The server derives this from
 * the delivery-event feed; there is no status column behind it.
 */
export type OrderStatus =
    | 'CREATED'
    | 'SHIPPED'
    | 'IN_TRANSIT'
    | 'OUT_FOR_DELIVERY'
    | 'DELIVERED'
    | 'SAMPLE_SHIPPED'
    | 'SAMPLE_DELIVERED'
    | 'CANCELLED';

/** One milestone of the round trip, as computed server-side. */
export interface OrderProgressStage {
    key: 'ORDER_PLACED' | 'SHIPPED' | 'DELIVERED' | 'SAMPLE_SHIPPED' | 'SAMPLE_DELIVERED';
    label: string;
    /** `outbound` = warehouse to you, `return` = you to the lab. */
    leg: 'outbound' | 'return';
    done: boolean;
    timestamp: string | null;
}

export interface Order {
    id: number;
    order_number?: string | number;
    test_kit_name?: string;
    order_date?: string;
    created_at?: string;
    forward_tracking_number?: string;
    return_tracking_number?: string;
    tracking_number?: string;
    // aliases used by UI
    testName?: string;
    date?: string;
    tracking?: string;
    status?: OrderStatus;
    /** Human-readable form of `status`, supplied by the server. */
    status_display?: string;
    progress?: OrderProgressStage[];
    quantity?: number;
    barcode_assignment?: { barcode_number: string } | null;
    collection_status?: string;
}

export interface DeliveryEvent {
    id: string | number;
    event_type: string;
    title: string;
    description?: string;
    is_completed?: boolean;
    timestamp?: string;
}

export interface OrderDetail extends Order {
    delivery_events?: DeliveryEvent[];
}

export interface PaymentHistory {
    id: number;
    client_id: number;
    amount: number;
    status: string;
    created_at: string;
    // optional billing details returned by API
    cardholder_name?: string;
    card_brand?: string;
    card_last_four?: string;
    billing_address?: {
        street_address?: string;
        city?: string;
        state?: string;
        zip_code?: string;
    };
}

export interface PaymentIntentResponse {
    clientSecret: string;
}

export interface PaymentConfirmationResponse {
    payment_intent_id: string;
    status: string;
    order_id?: number;
}

export interface DiaryLogEntry {
    id: number;
    recall: string;
    recorded_at: string;
}

export interface WeeklyAdherenceSummary {
    has_schedule: boolean;
    meals_completed: number;
    meals_total: number;
    adherence_pct: number;
    target_calories: number | null;
}

export interface Patient {
    id: number;
    email: string;
    full_name: string;
    first_name: string;
    last_name: string;
    date_of_birth: string | null;
    gender: string;
    height: number | null;
    weight: number | null;
    ethnicity: string;
    health_conditions: string;
    dietary_preferences: string;
    dietary_recall?: string;
    exercise_recall?: string;
    dietary_recall_created_at?: string | null;
    exercise_recall_created_at?: string | null;
    diet_logs?: DiaryLogEntry[];
    exercise_logs?: DiaryLogEntry[];
    weekly_adherence?: WeeklyAdherenceSummary;
    dietary_typicality?: number | null;
    dietary_preference_mode?: string;
    preferred_cuisines?: string;
    avoided_cuisines?: string;
    weekly_exercise_routine?: string;
    exercise_days_per_week?: number | null;
    exercise_types?: string;
    provider_notes?: string;
    fitness_goal: string;
    created_at: string;
    latest_test_date: string | null;
    total_orders: number;
    notes_count?: number;
}

export type ProviderNoteCategory = 'GENERAL' | 'FOLLOW_UP' | 'NUTRITION' | 'BIOMARKERS';

export interface ProviderNote {
    id: number;
    provider: number;
    patient: number | null;
    patient_name: string | null;
    title: string;
    content: string;
    category: ProviderNoteCategory;
    pinned: boolean;
    created_at: string;
    updated_at: string;
}

export interface ProviderNoteInput {
    patient_id?: number | null;
    title?: string;
    content: string;
    category?: ProviderNoteCategory;
    pinned?: boolean;
}

export type ClientUpdateResponse = Patient;

const getCookie = (name: string) => {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) return parts.pop()?.split(';').shift();
};

export const login = async (username: string, password: string): Promise<LoginResponse> => {
    const options: RequestInit = {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken') || '',
        },
        body: JSON.stringify({ username, password }),
        credentials: 'include',
    };

    const response = await fetch(`${API_URL}/login`, options);

    if (!response.ok) {
        throw new Error('Login failed');
    }
    const data = await response.json();
    setAuthToken(data.token ?? data.access_token ?? null);
    return decryptProfileData(data);
}

export const register = async (user: Record<string, unknown>): Promise<RegisterResponse> => {
    const options: RequestInit = {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken') || '',
        },
        body: JSON.stringify(user),
        credentials: 'include',
    };

    const response = await fetch(`${API_URL}/register`, options);

    if (!response.ok) {
        const errorData = await response.text().catch(() => ({}));
        throw new Error('Registration failed, ' + errorData);
    }

    const data = await response.json();
    // Keep compatibility if backend later returns token on registration.
    setAuthToken(data.token ?? data.access_token ?? null);
    return data;
}

export const logoutApi = async (): Promise<void> => {
    const headers = withAuthHeaders({ 'Content-Type': 'application/json' });
    const options: RequestInit = {
        method: 'POST',
        headers,
        // Always send cookies so the server-side session is invalidated too,
        // not just the bearer token.
        credentials: 'include',
    };
    await fetch(`${API_URL}/logout`, options);
};

/**
 * Tear down the whole client session.
 *
 * Every persisted key must be cleared here. `omiver_custom_profile_key` in
 * particular used to survive logout, which meant the next person to use a
 * shared device inherited the previous user's profile decryption passphrase.
 *
 * Network failure is deliberately swallowed: we still clear locally, so a
 * user pressing "log out" offline is never left in a signed-in state.
 */
export const logout = async (): Promise<void> => {
    try {
        await logoutApi();
    } catch {
        /* Clear locally regardless. */
    }
    clearAuthToken();
    clearPersistentLogin();
    clearCustomProfileKey();
    try {
        localStorage.removeItem('omiver_app_state');
    } catch {
        /* no-op */
    }
};

export const emailExist = async (email: string): Promise<boolean> => {
    const response = await fetch(`${API_URL}/check_email?email=${encodeURIComponent(email)}`)

    if (!response.ok) {
        throw new Error('Email existence check failed' + response);
    }

    const data = await response.json();
    return data.exists;
}

export const fetchDashboard = async (clientId: string | number): Promise<Dashboard> => {
    const response = await fetch(`${API_URL}/dashboard?client_id=${clientId}`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to fetch dashboard data');
    }
    const data = await response.json();
    return decryptDashboardData(data);
}

export interface BiomarkerTest {
    id: number;
    client: number;
    recorded_at: string;
    result_count: number;
    created_at: string;
}

export interface BiomarkerTestDetail {
    id: number;
    client: number;
    recorded_at: string;
    results: {
        id: number;
        biomarker: number;
        biomarker_name: string;
        description?: string;
        category: string;
        value: number;
        unit: string;
        status: string;
        normal_range: string;
    }[];
    created_at: string;
    kit_name?: string | null;
    barcode_number?: string | null;
    data?: any;
}

export const fetchBiomarkerTests = async (clientId: string | number): Promise<BiomarkerTest[]> => {
    const response = await fetch(`${API_URL}/biomarker-tests?client_id=${clientId}`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to fetch biomarker tests');
    }
    return response.json();
}

export const fetchBiomarkerTestDetail = async (testId: string | number): Promise<BiomarkerTestDetail> => {
    const response = await fetch(`${API_URL}/biomarker-tests/${testId}`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to fetch biomarker test details');
    }
    return response.json();
}

export const fetchKits = async (): Promise<Kit[]> => {
    const response = await fetch(`${API_URL}/kits`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to fetch kits');
    }
    return response.json();
}

export const fetchOrders = async (clientId: string | number): Promise<Order[]> => {
    const response = await fetch(`${API_URL}/orders?client_id=${clientId}`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to fetch orders');
    }
    return response.json();
}

export const fetchOrderDetail = async (orderId: string | number): Promise<OrderDetail> => {
    const response = await fetch(`${API_URL}/orders/${orderId}`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to fetch order detail');
    }
    return response.json();
}
export const getReferralLink = async (clientId: string | number): Promise<{
    referral_code: string;
    patient_count: number;
}> => {
    const response = await fetch(`${API_URL}/provider/referral-link?client_id=${clientId}`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to fetch referral link');
    }
    return response.json();
}

export const getProviderPatients = async (clientId: string | number): Promise<Patient[]> => {
    const response = await fetch(`${API_URL}/provider/patients?client_id=${clientId}`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to fetch provider patients');
    }
    const data = await response.json();
    return decryptPatientsArray(data);
}

export const fetchPayments = async (clientId: string | number): Promise<PaymentHistory[]> => {
    const response = await fetch(`${API_URL}/payments?client_id=${clientId}`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to fetch payment history');
    }
    return response.json();
}

export const checkout = async (data: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const response = await fetch(`${API_URL}/checkout`, {
        method: 'POST',
        headers: withAuthHeaders({
            'Content-Type': 'application/json',
        }),
        body: JSON.stringify(data),
        credentials: 'include',
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Checkout failed');
    }
    return response.json();
}

export const createOrder = async (data: Record<string, unknown>): Promise<OrderDetail> => {
    const token = getAuthToken();
    const headers = withAuthHeaders({
        'Content-Type': 'application/json',
    });
    const options: RequestInit = {
        method: 'POST',
        headers,
        body: JSON.stringify(data),
        credentials: 'include',
    };

    if (!token) {
        (options.headers as Record<string, string>)['X-CSRFToken'] = getCookie('csrftoken') || '';
    }

    const response = await fetch(`${API_URL}/orders/create`, options);

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to create order');
    }

    return response.json();
}

export const createBarcodeAssignment = async (data: {
    kit_code: string;
    barcode_number: string;
}): Promise<{
    created: boolean;
    assignment_id: number;
    barcode_number: string;
    client_id: number;
    order_id: number;
    test_kit_id: number;
    test_kit_name: string;
}> => {
    const token = getAuthToken();
    const headers = withAuthHeaders({
        'Content-Type': 'application/json',
    });
    const options: RequestInit = {
        method: 'POST',
        headers,
        body: JSON.stringify(data),
        credentials: 'include',
    };

    if (!token) {
        (options.headers as Record<string, string>)['X-CSRFToken'] = getCookie('csrftoken') || '';
    }

    const response = await fetch(`${API_URL}/barcode/assign`, options);

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.error || 'Failed to create barcode assignment');
    }

    return response.json();
}

export const linkBarcodeAssignment = async (data: {
    barcode_number: string;
    client_id: number | string;
}): Promise<{
    linked: boolean;
    already_linked: boolean;
    barcode_number: string;
    client_id: number;
    order_id: number;
    test_kit_id: number;
    test_kit_name: string;
}> => {
    const token = getAuthToken();
    const headers = withAuthHeaders({
        'Content-Type': 'application/json',
    });
    const options: RequestInit = {
        method: 'POST',
        headers,
        body: JSON.stringify(data),
        credentials: 'include',
    };

    if (!token) {
        (options.headers as Record<string, string>)['X-CSRFToken'] = getCookie('csrftoken') || '';
    }

    const response = await fetch(`${API_URL}/barcode/link`, options);

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.error || 'Failed to link barcode');
    }

    return response.json();
}

export const unlinkBarcodeAssignment = async (data: {
    barcode_number: string;
    client_id: number | string;
}): Promise<{ unlinked: boolean }> => {
    const token = getAuthToken();
    const headers = withAuthHeaders({
        'Content-Type': 'application/json',
    });
    const options: RequestInit = {
        method: 'POST',
        headers,
        body: JSON.stringify(data),
        credentials: 'include',
    };

    if (!token) {
        (options.headers as Record<string, string>)['X-CSRFToken'] = getCookie('csrftoken') || '';
    }

    const response = await fetch(`${API_URL}/barcode/unlink`, options);

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.error || 'Failed to unlink barcode');
    }

    return response.json();
}

export const markBarcodeCollected = async (data: {
    barcode_number: string;
    client_id?: number | string;
    collected_at?: string;
}): Promise<{
    collected: boolean;
    barcode_number: string;
    collected_at: string;
    assignment_id: number;
    client_id: number | null;
    order_id: number | null;
    test_kit_id: number;
    test_kit_name: string;
}> => {
    const token = getAuthToken();
    const headers = withAuthHeaders({
        'Content-Type': 'application/json',
    });
    const options: RequestInit = {
        method: 'POST',
        headers,
        body: JSON.stringify(data),
        credentials: 'include',
    };

    if (!token) {
        (options.headers as Record<string, string>)['X-CSRFToken'] = getCookie('csrftoken') || '';
    }

    const response = await fetch(`${API_URL}/barcode/collect`, options);

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.error || 'Failed to mark barcode as collected');
    }

    return response.json();
}

export const updateOrderStatus = async (
    orderId: number | string,
    data: {
        status: string;
        title?: string;
        description?: string;
        forward_tracking_number?: string;
        return_tracking_number?: string;
        tracking_number?: string;
    },
): Promise<OrderDetail> => {
    const token = getAuthToken();
    const headers = withAuthHeaders({
        'Content-Type': 'application/json',
    });
    const options: RequestInit = {
        method: 'PATCH',
        headers,
        body: JSON.stringify(data),
        credentials: 'include',
    };

    if (!token) {
        (options.headers as Record<string, string>)['X-CSRFToken'] = getCookie('csrftoken') || '';
    }

    const response = await fetch(`${API_URL}/orders/${orderId}/status`, options);

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to update order status');
    }

    return response.json();
}

export const createPaymentIntent = async (testKitId: number, clientId: number, quantity: number = 1): Promise<PaymentIntentResponse> => {
    const response = await fetch(`${API_URL}/create-payment-intent`, {
        method: 'POST',
        headers: withAuthHeaders({
            'Content-Type': 'application/json',
        }),
        body: JSON.stringify({ test_kit_id: testKitId, client_id: clientId, quantity }),
        credentials: 'include',
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to create payment intent');
    }
    return response.json();
}

export const confirmPaymentApi = async (data: {
    payment_intent_id: string;
    street_address: string;
    city: string;
    state: string;
    zip_code: string;
    country?: string;
    cardholder_name?: string;
    test_kit_id?: number;
    quantity?: number;
}): Promise<PaymentConfirmationResponse> => {
    const token = getAuthToken();
    const headers = withAuthHeaders({ 'Content-Type': 'application/json' });
    const options: RequestInit = {
        method: 'POST',
        headers,
        body: JSON.stringify(data),
        credentials: 'include',
    };

    // If no token is present, assume cookie/session auth and add CSRF
    if (!token) {
        // add CSRF header for session-based auth
        (options.headers as Record<string, string>)['X-CSRFToken'] = getCookie('csrftoken') || '';
    }

    const response = await fetch(`${API_URL}/confirm-payment`, options);

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Payment confirmation failed');
    }
    return response.json();
}

/**
 * Order a kit whose catalogue price is $0.00, bypassing Stripe.
 *
 * The server recomputes the price and refuses anything that costs money, so
 * this cannot be used to skip payment on a paid kit.
 */
export const claimComplimentaryKit = async (data: {
    test_kit_id: number;
    street_address: string;
    city: string;
    state: string;
    zip_code: string;
    country?: string;
}): Promise<PaymentConfirmationResponse> => {
    const token = getAuthToken();
    const options: RequestInit = {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(data),
        credentials: 'include',
    };

    if (!token) {
        (options.headers as Record<string, string>)['X-CSRFToken'] = getCookie('csrftoken') || '';
    }

    const response = await fetch(`${API_URL}/complimentary-order`, options);

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Could not place your order');
    }
    return response.json();
}

export const fetchClient = async (clientId: string | number): Promise<any> => {
    const response = await fetch(`${API_URL}/client/${clientId}`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to fetch client data');
    }
    const data = await response.json();
    return decryptProfileData(data);
}

export const updateClient = async (clientId: string | number, data: Partial<Patient & Record<string, unknown>>): Promise<ClientUpdateResponse> => {
    const key = getCustomProfileKey();
    const payload = { ...data };
    if (key) {
        if (typeof payload.first_name === 'string' && payload.first_name && !payload.first_name.startsWith('client_enc:')) {
            payload.first_name = await encryptName(payload.first_name, key);
        }
        if (typeof payload.last_name === 'string' && payload.last_name && !payload.last_name.startsWith('client_enc:')) {
            payload.last_name = await encryptName(payload.last_name, key);
        }
    }
    const response = await fetch(`${API_URL}/client/${clientId}`, {
        method: 'PATCH',
        headers: withAuthHeaders({
            'Content-Type': 'application/json',
        }),
        body: JSON.stringify(payload),
        credentials: 'include',
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to update client');
    }

    const resData = await response.json();
    return decryptProfileData(resData);
}

export const checkReferralCode = async (code: string): Promise<boolean> => {
    const response = await fetch(`${API_URL}/validate_referral_code?code=${encodeURIComponent(code)}`, {
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to validate referral code');
    }
    const result = await response.json();
    return result.isValid;
}

export const verifyKitCode = async (kitCode: string): Promise<{ valid: boolean; message?: string }> => {
    const response = await fetch(`${API_URL}/verify-kit-code?code=${encodeURIComponent(kitCode)}`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return { valid: false, message: errorData.message || 'Kit code not found' };
    }
    return { valid: true, message: 'Kit code verified' };
}

export const fetchShippingAddresses = async (clientId: string | number): Promise<any[]> => {
    const response = await fetch(`${API_URL}/shipping-addresses?client_id=${clientId}`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to fetch shipping addresses');
    }
    return response.json();
}

export const fetchDefaultShippingAddress = async (clientId?: string | number): Promise<any> => {
    const query = clientId ? `?client_id=${clientId}` : '';
    const response = await fetch(`${API_URL}/shipping-address${query}`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to fetch default shipping address');
    }
    return response.json();
}

export interface KitCollectionData {
    id: number;
    kit_barcode: string;
    status: string;
    dietary_recall?: string | null;
    exercise_recall?: string | null;
    collected_at?: string | null;
    created_at: string;
    updated_at: string;
}

export const getKitCollection = async (orderId: number | string): Promise<KitCollectionData> => {
    const response = await fetch(`${API_URL}/collection/${orderId}`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) throw new Error('Failed to fetch kit collection');
    return response.json();
}

export const collectionScan = async (orderId: number | string, kitBarcode: string): Promise<KitCollectionData> => {
    const response = await fetch(`${API_URL}/collection/scan`, {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({ order_id: orderId, kit_barcode: kitBarcode }),
    });
    if (!response.ok) throw new Error('Failed to scan kit collection');
    return response.json();
}

export const collectionLog = async (orderId: number | string, dietaryRecall: string, exerciseRecall: string, collectedAt?: string): Promise<KitCollectionData> => {
    const response = await fetch(`${API_URL}/collection/log`, {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({ order_id: orderId, dietary_recall: dietaryRecall, exercise_recall: exerciseRecall, collected_at: collectedAt }),
    });
    if (!response.ok) throw new Error('Failed to save collection logs');
    return response.json();
}

export const collectionConfirm = async (orderId: number | string): Promise<KitCollectionData> => {
    const response = await fetch(`${API_URL}/collection/confirm`, {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({ order_id: orderId }),
    });
    if (!response.ok) throw new Error('Failed to confirm collection');
    return response.json();
}

export interface StepProgressData {
    step1?: { completed: boolean; barcode?: string; order_id?: number; saved_at?: string; message?: string };
    step2?: { completed: boolean; collected_at?: string; notes?: string; saved_at?: string; message?: string };
    step2_pouch?: { completed: boolean; confirmed_at?: string; saved_at?: string; message?: string };
    step3?: { completed: boolean; prepared_at?: string; saved_at?: string; message?: string };
    step4?: { completed: boolean; shipped_at?: string; status?: string; saved_at?: string; message?: string };
}

export interface CollectionStepResponse {
    success: boolean;
    step: number | string;
    barcode?: string;
    order_id?: number;
    collected_at?: string;
    status?: string;
    saved_at: string;
    message: string;
    step_progress?: StepProgressData;
}

export interface CollectionProgressResponse {
    id?: number;
    order_id?: number;
    kit_barcode?: string;
    status: string;
    collected_at?: string | null;
    step_progress: StepProgressData;
}

export const saveCollectionStep1 = async (clientId: number | string, barcodeNumber: string, orderId?: number | string): Promise<CollectionStepResponse> => {
    const response = await fetch(`${API_URL}/collection/step1-link`, {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({ client_id: clientId, barcode_number: barcodeNumber, order_id: orderId }),
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to save Step 1 barcode');
    }
    return response.json();
};

export const saveCollectionStep2 = async (clientId: number | string, barcodeNumber: string, orderId?: number | string, notes?: string): Promise<CollectionStepResponse> => {
    const response = await fetch(`${API_URL}/collection/step2-collect`, {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({ client_id: clientId, barcode_number: barcodeNumber, order_id: orderId, notes }),
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to save Step 2 collection data');
    }
    return response.json();
};

export const saveCollectionStep2Pouch = async (clientId: number | string, orderId?: number | string): Promise<CollectionStepResponse> => {
    const response = await fetch(`${API_URL}/collection/step2-pouch`, {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({ client_id: clientId, order_id: orderId }),
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to confirm specimen pouch');
    }
    return response.json();
};

export const saveCollectionStep3 = async (clientId: number | string, orderId?: number | string): Promise<CollectionStepResponse> => {
    const response = await fetch(`${API_URL}/collection/step3-prepare`, {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({ client_id: clientId, order_id: orderId }),
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to save Step 3 preparation');
    }
    return response.json();
};

export const saveCollectionStep4 = async (clientId: number | string, orderId: number | string): Promise<CollectionStepResponse> => {
    const response = await fetch(`${API_URL}/collection/step4-ship`, {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({ client_id: clientId, order_id: orderId }),
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to mark sample as shipped');
    }
    return response.json();
};

export const fetchCollectionProgress = async (clientId?: number | string, orderId?: number | string): Promise<CollectionProgressResponse> => {
    const params = new URLSearchParams();
    if (clientId) params.append('client_id', String(clientId));
    if (orderId) params.append('order_id', String(orderId));
    const response = await fetch(`${API_URL}/collection/progress?${params.toString()}`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) throw new Error('Failed to fetch collection progress');
    return response.json();
};

export const collectionShip = async (orderId: number | string, trackingNumber?: string): Promise<KitCollectionData> => {
    const response = await fetch(`${API_URL}/collection/ship`, {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({ order_id: orderId, tracking_number: trackingNumber }),
    });
    if (!response.ok) throw new Error('Failed to ship collection');
    return response.json();
}

export interface MealPlanSuggestion {
    meal: string;
    suggestion: string;
}

export interface DietaryRecommendation {
    summary: string;
    dos?: string[];
    donts?: string[];
    sample_meal_plan?: MealPlanSuggestion[];
}

export interface ExerciseRecommendation {
    summary: string;
    frequency?: string;
    activities?: string[];
    precautions?: string[];
}

export interface RecommendationResponse {
    id: number;
    client: number;
    biomarker_test?: number;
    text?: string;
    doctor_notes?: string;
    dietary_final?: DietaryRecommendation;
    exercise_final?: ExerciseRecommendation;
    status: string;
    approved_at?: string;
    created_at?: string;
}

export const fetchRecommendations = async (clientId: string | number, testId?: string | number): Promise<RecommendationResponse[]> => {
    const url = testId 
        ? `${API_URL}/recommendations?client_id=${clientId}&biomarker_test_id=${testId}`
        : `${API_URL}/recommendations?client_id=${clientId}`;
    const response = await fetch(url, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to fetch recommendations');
    }
    return response.json();
}

export interface BiomarkerDeltaReading {
    label: string;
    value: string;
}

export interface BiomarkerDeltaItem {
    name: string;
    subtitle: string;
    readings: BiomarkerDeltaReading[];
    trajectory: string;
    tone: 'spike' | 'up' | 'down' | 'stable' | 'neutral';
    significance: string;
}

export interface BiomarkerReportListItem {
    label: string;
    detail: string;
}

export interface BiomarkerPlanRow {
    day: string;
    fields: { label: string; value: string }[];
}

export interface BiomarkerPlanSection {
    kind: 'diet' | 'exercise' | 'table';
    title: string;
    rationale: string;
    headers: string[];
    rows: BiomarkerPlanRow[];
}

export interface ParsedBiomarkerReport {
    title: string;
    timeline: BiomarkerReportListItem[];
    deltas: BiomarkerDeltaItem[];
    insights_title: string;
    insights_intro: string[];
    insights: BiomarkerReportListItem[];
    plan_sections: BiomarkerPlanSection[];
    summary_paragraphs: string[];
}

export interface BiomarkerReportResponse {
    primary_id: number;
    report: string;
    parsed_report?: ParsedBiomarkerReport;
    created_at: string;
    client: number;
    test_ids: number[];
}

export const downloadRecommendationPdf = async (recommendationId: number | string, filename?: string): Promise<void> => {
    const url = `${API_URL}/recommendations/${recommendationId}/pdf`;
    const response = await fetch(url, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to download recommendation PDF');
    }
    const blob = await response.blob();
    await savePdfBlob(blob, filename || `omiver-recommendation-${recommendationId}.pdf`);
};

export const downloadBiomarkerReportPdf = async (reportId: number | string, filename?: string): Promise<void> => {
    const url = `${API_URL}/biomarker-reports/${reportId}/pdf`;
    const response = await fetch(url, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to download biomarker report PDF');
    }
    const blob = await response.blob();
    await savePdfBlob(blob, filename || `omiver-biomarker-report-${reportId}.pdf`);
};

export const fetchBiomarkerReports = async (clientId: string | number): Promise<BiomarkerReportResponse[]> => {
    const url = `${API_URL}/biomarker-reports?client_id=${clientId}`;
    const response = await fetch(url, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        throw new Error('Failed to fetch biomarker reports');
    }
    return response.json();
};

export interface GeneratedBiomarkerReportResponse extends BiomarkerReportResponse {
    generation_source?: 'llm' | 'fallback';
}

export const generateBiomarkerReport = async (
    clientId: string | number,
    options: { testIds?: number[]; clinicianNotes?: string } = {}
): Promise<GeneratedBiomarkerReportResponse> => {
    const response = await fetch(`${API_URL}/biomarker-reports/generate`, {
        method: 'POST',
        headers: withAuthHeaders({
            'Content-Type': 'application/json',
        }),
        body: JSON.stringify({
            client_id: Number(clientId),
            ...(options.testIds?.length ? { test_ids: options.testIds } : {}),
            ...(options.clinicianNotes?.trim() ? { clinician_notes: options.clinicianNotes.trim() } : {}),
        }),
        credentials: 'include',
    });
    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData?.error || errData?.detail || 'Failed to generate biomarker delta report');
    }
    return response.json();
};

export const sendTemporaryPassword = async (email: string): Promise<{ message?: string }> => {
    const response = await fetch(`${API_URL}/password-recovery/send-temp-password`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken') || '',
        },
        body: JSON.stringify({ email }),
        credentials: 'include',
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw errorData;
    }
    return response.json();
};

export const resetPasswordWithTempPassword = async (
    email: string,
    temporaryPassword: string,
    newPassword: string
): Promise<{ message?: string; password?: string[] }> => {
    const response = await fetch(`${API_URL}/password-recovery/reset-with-temp-password`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken') || '',
        },
        body: JSON.stringify({
            email,
            temporary_password: temporaryPassword,
            new_password: newPassword,
        }),
        credentials: 'include',
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw errorData;
    }
    return response.json();
};

export interface ChangePasswordResponse {
    message?: string;
    token?: string;
    token_type?: string;
    password?: string[];
}

export const changePassword = async (
    currentPassword: string,
    newPassword: string
): Promise<ChangePasswordResponse> => {
    const response = await fetch(`${API_URL}/change-password`, {
        method: 'POST',
        headers: withAuthHeaders({
            'Content-Type': 'application/json',
        }),
        body: JSON.stringify({
            current_password: currentPassword,
            new_password: newPassword,
        }),
        credentials: 'include',
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw errorData;
    }
    const data: ChangePasswordResponse = await response.json();
    if (data?.token) {
        setAuthToken(data.token);
    }
    return data;
};


export interface MacroBreakdown {
    protein_g: number;
    carb_g: number;
    fat_g: number;
    protein_pct?: number;
    carb_pct?: number;
    fat_pct?: number;
}

export interface DashboardGoals {
    bmr: number;
    tdee: number;
    target_calories: number;
    calorie_deficit_surplus: number;
    macros: MacroBreakdown;
}

export interface RecipeIngredient {
    item: string;
    amount: string;
}

export interface RecipeLinkInfo {
    provider: string;
    external_id: string;
    matched_title: string;
    image_url: string;
    source_url: string;
    youtube_url: string;
    area: string;
    category: string;
}

export interface ScheduleMeal {
    id: string;
    meal: string;
    title: string;
    suggestion: string;
    recipe_query?: string;
    prep_time_min: number;
    servings: number;
    estimated_calories: number;
    macros: MacroBreakdown;
    ingredients: RecipeIngredient[];
    steps: string[];
    recipe?: RecipeLinkInfo | null;
    completed: boolean;
}

export interface WorkoutExercise {
    name: string;
    sets_reps: string;
}

export interface ScheduleWorkout {
    day: string;
    focus: string;
    title: string;
    duration_min: number;
    exercises: WorkoutExercise[];
    notes: string;
    completed: boolean;
}

export interface ScheduleDay {
    day: string;
    total_calories: number;
    total_macros: MacroBreakdown;
    meals: ScheduleMeal[];
    workout: ScheduleWorkout | null;
}

export interface ScheduleResponse {
    has_schedule: boolean;
    week_key: string;
    meal_plan_id: number | null;
    exercise_plan_id: number | null;
    updated_at: string | null;
    used_biomarkers: boolean;
    has_biomarkers: boolean;
    dashboard_goals: DashboardGoals;
    dietary_summary: string;
    exercise_summary: string;
    exercise_precautions: string[];
    days: ScheduleDay[];
}

export const fetchSchedule = async (
    clientId: string | number,
    weekKey?: string
): Promise<ScheduleResponse> => {
    const params = new URLSearchParams({ client_id: String(clientId) });
    if (weekKey) params.set('week_key', weekKey);
    const response = await fetch(`${API_URL}/schedule?${params.toString()}`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to load weekly schedule');
    }
    return response.json();
};

export const generateSchedule = async (
    clientId: string | number,
    options: { includeBiomarkers?: boolean; biomarkerTestId?: number; weekKey?: string } = {}
): Promise<ScheduleResponse> => {
    const response = await fetch(`${API_URL}/schedule/generate`, {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
            client_id: clientId,
            include_biomarkers: options.includeBiomarkers ?? true,
            biomarker_test_id: options.biomarkerTestId,
            week_key: options.weekKey,
        }),
        credentials: 'include',
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to generate weekly schedule');
    }
    return response.json();
};

export const repromptScheduleMeal = async (
    mealPlanId: number,
    payload: { day: string; meal_type: string; instruction: string; week_key?: string }
): Promise<{ day: string; updated_meal: ScheduleMeal; schedule: ScheduleResponse }> => {
    const response = await fetch(`${API_URL}/mealPlan/${mealPlanId}/reprompt`, {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
        credentials: 'include',
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to swap meal');
    }
    return response.json();
};

export const updateScheduleCompletion = async (payload: {
    client_id: string | number;
    meal_plan_id?: number | null;
    exercise_plan_id?: number | null;
    week_key: string;
    day: string;
    meal_id?: string;
    workout?: boolean;
    completed: boolean;
}): Promise<ScheduleResponse> => {
    const response = await fetch(`${API_URL}/schedule/completion`, {
        method: 'PATCH',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
        credentials: 'include',
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to update completion');
    }
    return response.json();
};

export const fetchProviderNotes = async (options: {
    patientId?: number | 'general';
    category?: ProviderNoteCategory;
    q?: string;
} = {}): Promise<ProviderNote[]> => {
    const params = new URLSearchParams();
    if (options.patientId !== undefined) {
        params.set('patient_id', String(options.patientId));
    }
    if (options.category) {
        params.set('category', options.category);
    }
    if (options.q?.trim()) {
        params.set('q', options.q.trim());
    }
    const qs = params.toString();
    const response = await fetch(`${API_URL}/provider/notes${qs ? `?${qs}` : ''}`, {
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to load notes');
    }
    return response.json();
};

export const createProviderNote = async (payload: ProviderNoteInput): Promise<ProviderNote> => {
    const response = await fetch(`${API_URL}/provider/notes`, {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
        credentials: 'include',
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const firstFieldErr = typeof errorData === 'object' && errorData
            ? Object.values(errorData).flat()[0]
            : null;
        throw new Error(errorData.error || (typeof firstFieldErr === 'string' ? firstFieldErr : 'Failed to save note'));
    }
    return response.json();
};

export const updateProviderNote = async (
    noteId: number,
    payload: Partial<ProviderNoteInput>
): Promise<ProviderNote> => {
    const response = await fetch(`${API_URL}/provider/notes/${noteId}`, {
        method: 'PATCH',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
        credentials: 'include',
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const firstFieldErr = typeof errorData === 'object' && errorData
            ? Object.values(errorData).flat()[0]
            : null;
        throw new Error(errorData.error || (typeof firstFieldErr === 'string' ? firstFieldErr : 'Failed to update note'));
    }
    return response.json();
};

export const deleteProviderNote = async (noteId: number): Promise<void> => {
    const response = await fetch(`${API_URL}/provider/notes/${noteId}`, {
        method: 'DELETE',
        headers: withAuthHeaders(),
        credentials: 'include',
    });
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to delete note');
    }
};
