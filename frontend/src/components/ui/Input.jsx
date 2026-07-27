import React from "react";

export const Input = ({
  label,
  error,
  className = "",
  type = "text",
  ...props
}) => {
  return (
    <div className="w-full">
      {label && (
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {label}
          {props.required && <span className="text-red-500 ml-1">*</span>}
        </label>
      )}
      <input
        type={type}
        className={`
          w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm
          focus:border-blue-500 focus:ring-blue-500
          bg-white dark:bg-gray-700
          text-gray-900 dark:text-gray-100
          placeholder-gray-400 dark:placeholder-gray-500
          disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed
          transition-colors duration-200
          ${error ? "border-red-300 dark:border-red-500 focus:border-red-500 focus:ring-red-500" : ""}
          ${className}
        `}
        {...props}
      />
      {error && (
        <p className="mt-1 text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
};
