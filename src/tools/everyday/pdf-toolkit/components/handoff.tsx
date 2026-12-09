"use client";

import { createContext, useContext } from "react";

interface Handoff {
  /** The tool on screen. */
  id: string;
  /** Files another tool passed to this one. */
  files: File[];
  /** Open another tool with these files already loaded. */
  open: (id: string, files: File[]) => void;
}

export const HandoffContext = createContext<Handoff>({ id: "", files: [], open: () => {} });
export const useHandoff = () => useContext(HandoffContext);
