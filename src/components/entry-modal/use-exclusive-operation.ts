import { useCallback, useRef, useState } from "react";

export type EntryOperation = "save" | "retry" | "upload" | "delete";

export type RunOperation = (operation: EntryOperation, task: () => Promise<void>) => Promise<void>;

/**
 * Runs one entry operation at a time. The ref locks synchronously, before React can disable the
 * controls, so two quick clicks never send two requests.
 */
export function useExclusiveOperation() {
  const isLocked = useRef(false);
  const [activeOperation, setActiveOperation] = useState<EntryOperation | null>(null);

  const runOperation = useCallback<RunOperation>(async (operation, task) => {
    if (isLocked.current) return;
    isLocked.current = true;
    setActiveOperation(operation);
    try {
      await task();
    } finally {
      isLocked.current = false;
      setActiveOperation(null);
    }
  }, []);

  return { activeOperation, runOperation };
}
