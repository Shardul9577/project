'use client';

import { createContext, useContext, useState, useCallback } from 'react';

const SnackbarContext = createContext(null);

export function SnackbarProvider({ children }) {
  const [snackbars, setSnackbars] = useState([]);

  const enqueueSnackbar = useCallback((message, options = {}) => {
    const id = Date.now() + Math.random();
    const snackbar = {
      id,
      message,
      variant: options.variant || 'default', 
      autoHideDuration: options.autoHideDuration || 4000,
    };

    setSnackbars((prev) => [...prev, snackbar]);

    // Auto remove after duration
    setTimeout(() => {
      setSnackbars((prev) => prev.filter((sb) => sb.id !== id));
    }, snackbar.autoHideDuration);

    return id;
  }, []);

  const closeSnackbar = useCallback((id) => {
    setSnackbars((prev) => prev.filter((sb) => sb.id !== id));
  }, []);

  return (
    <SnackbarContext.Provider value={{ enqueueSnackbar, closeSnackbar }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {snackbars.map((snackbar) => (
          <Snackbar
            key={snackbar.id}
            snackbar={snackbar}
            onClose={() => closeSnackbar(snackbar.id)}
          />
        ))}
      </div>
    </SnackbarContext.Provider>
  );
}

function Snackbar({ snackbar, onClose }) {
  const getVariantStyles = () => {
    switch (snackbar.variant) {
      case 'success':
        return 'bg-green-600 text-white';
      case 'error':
        return 'bg-red-600 text-white';
      case 'warning':
        return 'bg-yellow-600 text-white';
      case 'info':
        return 'bg-blue-600 text-white';
      default:
        return 'bg-gray-800 dark:bg-gray-700 text-white';
    }
  };

  return (
    <div
      className={`${getVariantStyles()} rounded-lg shadow-lg px-6 py-4 min-w-[300px] max-w-md flex items-center justify-between gap-4 animate-slide-in-right`}
    >
      <p className="flex-1">{snackbar.message}</p>
      <button
        onClick={onClose}
        className="text-white hover:text-gray-200 focus:outline-none"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

export function useSnackbar() {
  const context = useContext(SnackbarContext);
  if (!context) {
    throw new Error('useSnackbar must be used within SnackbarProvider');
  }
  return context;
}
