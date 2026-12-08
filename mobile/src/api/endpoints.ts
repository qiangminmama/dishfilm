import { ApiError, api, uploadImage } from './client';
import type {
  BillingStatus,
  DishIdea,
  FridgeItem,
  FridgeScanView,
  Me,
  PreviewRequest,
  PreviewView,
  RecognitionConfirm,
  RecognitionView,
  RecoveredSession,
  RecoveryCode,
  SampleResponse,
} from './types';

export const accountApi = {
  me: () => api.get<Me>('/v1/me'),
  /** Permanently deletes the account and all its data. */
  deleteAccount: () => api.del('/v1/me'),
  /** Creates or rotates the one-time code used to sign in on another device. */
  createRecoveryCode: () => api.post<RecoveryCode>('/v1/auth/recovery'),
};

export const authApi = {
  /** Public: exchanges a recovery code for a session token on a new device. */
  recover: (code: string) => api.postPublic<RecoveredSession>('/v1/auth/recover', { code }),
};

export const billingApi = {
  status: () => api.get<BillingStatus>('/v1/billing/status'),
  /** Sends the StoreKit 2 signed transaction (JWS) for server-side verification. */
  verify: (signedTransactionInfo: string) =>
    api.post<BillingStatus>('/v1/billing/verify', { platform: 'ios', signedTransactionInfo }),
  /**
   * Development / sideload only: grants Pro without a store purchase.
   * The server returns 404 unless BILLING_DEV_GRANT=true, so this is safe to ship.
   */
  devGrant: (days = 30) => api.post<void>('/v1/billing/dev-grant', { days }),
};

export const recipeApi = {
  sample: () => api.get<SampleResponse>('/v1/recipes/sample'),
};

export const recognitionApi = {
  /** Uploads a photo and queues server-side recognition. Resolves immediately with status queued. */
  async start(uri: string, mime: string): Promise<RecognitionView> {
    const { uploadId } = await uploadImage(uri, mime);
    try {
      return await api.post<RecognitionView>('/v1/recognitions/async', { uploadId });
    } catch (e) {
      // Older servers only have the synchronous endpoint; keep the app usable
      // during a rolling backend deploy.
      if (e instanceof ApiError && e.status === 404) {
        return api.postSlow<RecognitionView>('/v1/recognitions', { uploadId }, 240_000);
      }
      throw e;
    }
  },
  /** Compatibility helper for callers that want a finished result; polls until done. */
  async analyse(uri: string, mime: string): Promise<RecognitionView> {
    const queued = await recognitionApi.start(uri, mime);
    let current = queued;
    for (let i = 0; i < 120; i += 1) {
      if (current.status === 'succeeded' || current.status === 'failed') return current;
      await new Promise((resolve) => setTimeout(resolve, 2000));
      current = await recognitionApi.get(queued.id);
    }
    return current;
  },
  get: (id: string) => api.get<RecognitionView>(`/v1/recognitions/${id}`),
  /** Starts a video preview from a recognised dish. Returns 202 with the queued preview. */
  preview: (id: string, body: RecognitionConfirm) =>
    api.post<PreviewView>(`/v1/recognitions/${id}/preview`, body as unknown as Record<string, unknown>),
};

export const previewApi = {
  create: (body: PreviewRequest) => api.post<PreviewView>('/v1/previews', body as unknown as Record<string, unknown>),
  get: (id: string) => api.get<PreviewView>(`/v1/previews/${id}`),
  list: async (savedOnly = false): Promise<PreviewView[]> => {
    const res = await api.get<{ items: PreviewView[] }>(`/v1/previews?saved=${savedOnly}`);
    return res.items;
  },
  cancel: (id: string) => api.post<PreviewView>(`/v1/previews/${id}/cancel`),
  setSaved: (id: string, saved: boolean) => api.put<PreviewView>(`/v1/previews/${id}/saved`, { saved }),
  remove: (id: string) => api.del(`/v1/previews/${id}`),
};

export const fridgeApi = {
  /** Uploads a fridge photo and reads it. Status "failed" means nothing was saved. */
  async scan(uri: string, mime: string): Promise<FridgeScanView> {
    const { uploadId } = await uploadImage(uri, mime);
    return api.postSlow<FridgeScanView>('/v1/fridge/scans', { uploadId });
  },
  confirm: (scanId: string, items: { name: string; category: string; quantity: string }[]) =>
    api.post<FridgeItem[]>('/v1/fridge/items', { scanId, items }),
  list: () => api.get<FridgeItem[]>('/v1/fridge/items'),
  markUsed: (id: string) => api.del(`/v1/fridge/items/${id}`),
  ideas: () => api.postSlow<{ ideas: DishIdea[] }>('/v1/fridge/ideas', {}, 120_000),
};

export const pushApi = {
  /** Registers the native APNs device token for the signed-in user. */
  register: (token: string) => api.post<void>('/v1/push/devices', { token, platform: 'ios' }),
};
