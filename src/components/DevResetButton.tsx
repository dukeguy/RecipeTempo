// TEMPORARY - remove before going live.
//
// Lets you (and only you, while testing) wipe everything the app has
// stored - recipes, the FAQ nudge flag, the install-banner dismissal, the
// service worker and its offline cache - and reload, so the app looks
// exactly like a brand-new visitor is opening it for the first time.
// Much faster than clearing site data in Chrome's settings each time.
//
// To remove this feature when going live, delete:
//   1. This file (DevResetButton.tsx)
//   2. DevResetButton.module.css
//   3. The import and <DevResetButton /> line in App.tsx
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import styles from "./DevResetButton.module.css";

export function DevResetButton() {
  const [confirming, setConfirming] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleReset = async () => {
    setResetting(true);
    try {
      window.localStorage.clear();
    } catch {
      // Ignore - still try the rest.
    }
    try {
      if ("serviceWorker" in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((registration) => registration.unregister()));
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
    } catch {
      // Ignore - a leftover cache/service worker isn't the end of the world.
    }
    window.location.href = "/";
  };

  return (
    <div className={styles.wrap}>
      {confirming ? (
        <div className={styles.confirm}>
          <span>Wipe all local data (recipes included) and reload as a brand-new visitor?</span>
          <div className={styles.confirmActions}>
            <button type="button" className={styles.confirmButton} onClick={handleReset} disabled={resetting}>
              {resetting ? "Resetting..." : "Yes, reset"}
            </button>
            <button type="button" className={styles.cancelButton} onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className={styles.button} onClick={() => setConfirming(true)}>
          <RotateCcw size={13} />
          Reset as new visitor (dev only)
        </button>
      )}
    </div>
  );
}
