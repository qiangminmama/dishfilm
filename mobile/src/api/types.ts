// Types that mirror the Spring Boot API in backend/. Keep these in sync with the Java records.

export type ApiErrorBody = {
  error: { code: string; message: string; details: string[] };
};

export type Usage = { period: string; used: number; limit: number };

export type PlanId = 'free' | 'pro' | 'pro5' | 'pro20' | 'unlimited';

export type BillingStatus = {
  plan: PlanId;
  planExpiresAt: string | null;
  provider: string;
  appAccountToken: string;
};

export type RecoveryCode = { code: string; createdAt: string };

export type RecoveredSession = { token: string; userId: string; recoveryCode: string };

export type Me = {
  userId: string;
  plan: PlanId;
  planExpiresAt: string | null;
  previews: Usage;
  recognitions: Usage;
};

export type Ingredient = { name: string; amount: number | null; unit: string | null };
export type Step = { title: string; text: string };
export type Nutrition = { kcal: number; proteinG: number; fatG: number; carbsG: number };

export type Options = {
  kitchens: string[];
  hosts: string[];
  voices: string[];
  units: string[];
  servings: { min: number; max: number; defaultValue: number };
};

export type SampleResponse = {
  recipe: { name: string; items: string[]; steps: Step[] };
  options: Options;
};

export type RecognizedDish = {
  dishName: string;
  confidence: number;
  baseServings: number;
  ingredients: Ingredient[];
  steps: Step[];
  perServing: Nutrition;
};

export type RecognitionView = {
  id: string;
  status: 'succeeded' | 'failed' | string;
  error: string | null;
  uploadId: string;
  dish: RecognizedDish | null;
  createdAt: string;
};

export type Snapshot = {
  name: string;
  servings: number;
  unit: string;
  kitchen: string;
  host: string;
  voice: string;
  ingredients: Ingredient[];
  steps: Step[];
  nutrition: Nutrition | null;
};

export type StoryFrame = { index: number; caption: string; detail: string; durationSec: number };

export type PreviewResult = {
  storyboard: StoryFrame[];
  videoUrl: string | null;
  note: string | null;
};

export type ProductionPlan = {
  videoPrompt: string;
  styleNotes: string;
  scenes: {
    index: number;
    title: string;
    action?: string;
    referenceImagePrompt?: string;
    overlayText?: string;
    durationSec?: number;
  }[];
};

export type PreviewView = {
  id: string;
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled' | string;
  progress: number;
  saved: boolean;
  error: string | null;
  recipe: Snapshot;
  plan: ProductionPlan | null;
  result: PreviewResult | null;
  createdAt: string;
  updatedAt: string;
};

export type UploadResponse = { uploadId: string; mime: string; bytes: number };

export type PreviewRequest = {
  name: string;
  items: string[];
  servings: number;
  unit: string;
  kitchen: string;
  host: string;
  voice: string;
  uploadId?: string;
};

// Body for POST /v1/recognitions/{id}/preview (see RecognitionController.ConfirmBody).
export type RecognitionConfirm = {
  name: string;
  ingredientNames: string[];
  servings: number;
  unit: string;
  kitchen: string;
  host: string;
  voice: string;
};

export type FridgeScannedItem = { name: string; category: string; quantity: string | null };

export type FridgeScanView = {
  id: string;
  status: 'succeeded' | 'failed' | string;
  error: string | null;
  items: FridgeScannedItem[];
  createdAt: string;
};

export type FridgeItem = {
  id: string;
  name: string;
  category: string;
  quantity: string | null;
  addedAt: string;
  expiresOn: string;
  daysInFridge: number;
  daysLeft: number;
  expired: boolean;
};

export type DishIdea = {
  name: string;
  why: string;
  usesItems: string[];
  extraIngredients: string[];
  minutes: number;
  servings: number;
};
