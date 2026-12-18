"use client";

import { create } from "zustand";

type UiState = {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  detailPanelOpen: boolean;
  setDetailPanelOpen: (open: boolean) => void;
  workView: "table" | "cards";
  setWorkView: (v: "table" | "cards") => void;
};

export const useUiStore = create<UiState>((set) => ({
  sidebarCollapsed: false,
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  mobileNavOpen: false,
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  commandOpen: false,
  setCommandOpen: (open) => set({ commandOpen: open }),
  detailPanelOpen: true,
  setDetailPanelOpen: (open) => set({ detailPanelOpen: open }),
  workView: "table",
  setWorkView: (v) => set({ workView: v }),
}));
