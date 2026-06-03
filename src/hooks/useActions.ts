import { useCallback } from "react";
import { useExport } from "../modules/export";

export const useActions = () => {
  const { exportToFigma } = useExport();

  return {
    exportToFigma
  };
}; 