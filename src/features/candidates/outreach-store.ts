"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

// Per-browser preferences for writing to candidates. This is the kind of state Zustand is for:
// it is not server data, it is not a form, and it should survive a reload.
type OutreachState = {
  sender: string;
  templateByRole: Record<string, string>; // role name -> chosen template id ("" = the role's default)
  setSender: (sender: string) => void;
  setTemplate: (role: string, templateId: string) => void;
};

export const useOutreachStore = create<OutreachState>()(
  persist(
    (set) => ({
      sender: "",
      templateByRole: {},
      setSender: (sender) => set({ sender }),
      setTemplate: (role, templateId) => set((s) => ({ templateByRole: { ...s.templateByRole, [role]: templateId } })),
    }),
    { name: "talent-sourcer-outreach" },
  ),
);
