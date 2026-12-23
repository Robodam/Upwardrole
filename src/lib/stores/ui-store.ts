"use client";

import { create } from "zustand";
import type { AssistantContextScope } from "@/types/domain";

export type AutosaveState = "idle" | "dirty" | "saving" | "saved" | "offline" | "error";

interface UiState {
  mobileNavOpen: boolean;
  assistantOpen: boolean;
  assistantContext: AssistantContextScope;
  resumeMobileTab: "edit" | "preview" | "checks";
  autosaveState: AutosaveState;
  lastSavedAt: string | null;
  setMobileNavOpen: (open: boolean) => void;
  setAssistantOpen: (open: boolean) => void;
  toggleAssistant: () => void;
  setAssistantContext: (scope: AssistantContextScope) => void;
  setResumeMobileTab: (tab: "edit" | "preview" | "checks") => void;
  setAutosaveState: (state: AutosaveState, savedAt?: string) => void;
}

export const useUiStore = create<UiState>((set) => ({
  mobileNavOpen: false,
  assistantOpen: false,
  assistantContext: "global",
  resumeMobileTab: "edit",
  autosaveState: "idle",
  lastSavedAt: null,
  setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
  setAssistantOpen: (assistantOpen) => set({ assistantOpen }),
  toggleAssistant: () => set((state) => ({ assistantOpen: !state.assistantOpen })),
  setAssistantContext: (assistantContext) => set({ assistantContext }),
  setResumeMobileTab: (resumeMobileTab) => set({ resumeMobileTab }),
  setAutosaveState: (autosaveState, savedAt) =>
    set((state) => ({
      autosaveState,
      lastSavedAt: savedAt ?? state.lastSavedAt,
    })),
}));
