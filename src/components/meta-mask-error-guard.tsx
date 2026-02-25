"use client";

import { useEffect } from "react";

const METAMASK_EXTENSION_ID = "nkbihfbeogaeaoehlefnkodbefgpgknn";
const METAMASK_EXTENSION_URL = `chrome-extension://${METAMASK_EXTENSION_ID}`;

function getText(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }

  if (value instanceof Error) {
    return `${value.message}\n${value.stack ?? ""}`;
  }

  if (!value || typeof value !== "object") {
    return "";
  }

  const maybeMessage = "message" in value ? String((value as { message?: unknown }).message ?? "") : "";
  const maybeStack = "stack" in value ? String((value as { stack?: unknown }).stack ?? "") : "";
  return `${maybeMessage}\n${maybeStack}`;
}

function isMetaMaskExtensionError(message: string, filename?: string | null): boolean {
  const haystack = `${message}\n${filename ?? ""}`;
  const hasExtensionSource = haystack.includes(METAMASK_EXTENSION_URL);
  const hasMetaMaskSignal = /metamask|failed to connect/i.test(haystack);
  return hasExtensionSource && hasMetaMaskSignal;
}

export function MetaMaskErrorGuard() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      const message = `${event.message}\n${getText(event.error)}`;
      if (!isMetaMaskExtensionError(message, event.filename)) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reasonText = getText(event.reason);
      if (!isMetaMaskExtensionError(reasonText)) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();
    };

    window.addEventListener("error", onError, true);
    window.addEventListener("unhandledrejection", onUnhandledRejection, true);

    return () => {
      window.removeEventListener("error", onError, true);
      window.removeEventListener("unhandledrejection", onUnhandledRejection, true);
    };
  }, []);

  return null;
}

