import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Syncs modal/dialog open state with a URL search parameter (default `?dialog=`).
 */
export function useDialogParam<T extends string>(paramName = "dialog") {
  const [searchParams, setSearchParams] = useSearchParams();

  const activeDialog = (searchParams.get(paramName) as T | null) ?? null;

  const openDialog = useCallback(
    (dialog: T | null) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (dialog) {
            next.set(paramName, dialog);
          } else {
            next.delete(paramName);
          }
          return next;
        },
        { replace: true }
      );
    },
    [paramName, setSearchParams]
  );

  const closeDialog = useCallback(() => {
    openDialog(null);
  }, [openDialog]);

  const isDialogOpen = useCallback(
    (dialog: T) => activeDialog === dialog,
    [activeDialog]
  );

  return {
    activeDialog,
    openDialog,
    closeDialog,
    isDialogOpen,
  };
}
