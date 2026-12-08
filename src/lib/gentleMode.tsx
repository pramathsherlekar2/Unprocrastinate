import React, { createContext, useContext } from 'react';

/** True while gentle mode is on (manually, or automatically on a results day). */
const GentleModeContext = createContext(false);

export const GentleModeProvider: React.FC<{ value: boolean; children: React.ReactNode }> = ({ value, children }) => (
  <GentleModeContext.Provider value={value}>{children}</GentleModeContext.Provider>
);

export function useGentleMode(): boolean {
  return useContext(GentleModeContext);
}

/** Kinder wording for missed things. */
export function kindDueLabel(dueText: string, overdue: boolean, gentle: boolean): string {
  if (!overdue || !gentle) return dueText;
  return 'whenever you’re ready';
}
