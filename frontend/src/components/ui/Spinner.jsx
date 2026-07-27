import React from "react";
import { Loader2 } from "lucide-react";

const sizes = {
  sm: "h-4 w-4",
  md: "h-8 w-8",
  lg: "h-12 w-12",
};

export const Spinner = ({ size = "md", className = "" }) => {
  return (
    <Loader2
      className={`animate-spin text-blue-600 dark:text-blue-400 ${sizes[size]} ${className}`}
    />
  );
};
