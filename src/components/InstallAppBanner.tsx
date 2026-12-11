import { useEffect, useState } from "react";
import { Download, Share2, X } from "lucide-react";
import { Button } from "./ui/Button";
import styles from "./InstallAppBanner.module.css";

// Separate from recipe data on purpose, same pattern as the FAQ nudge -
// dismissing this should survive clearing/importing recipes.
const DISMISSED_KEY = "recipetempo.installBannerDismissed.v1";

// Chrome/Edge (desktop and Android) fire this instead of letting the
// browser show its own install UI, so a page can offer its own button.
// Not in the DOM lib yet, hence the manual type.
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone;
  return window.matchMedia("(display-mode: standalone)").matches || iosStandalone === true;
}

function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return true;
  // iPadOS 13+ identifies itself as "Macintosh" but is still touch-only.
  return ua.includes("Macintosh") && navigator.maxTouchPoints > 1;
}

export function InstallAppBanner() {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(() => isStandalone());
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(DISMISSED_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // Ignore - worst case it reappears next visit.
    }
    setDismissed(true);
  };

  const handleInstallClick = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    // Whether accepted or dismissed, this specific prompt can't be reused.
    setInstallEvent(null);
  };

  if (installed || dismissed) return null;

  // Safari on iOS never fires beforeinstallprompt - it's the one platform
  // with no programmatic install, so it gets instructions instead of a
  // button. Everywhere else without the event (older/other browsers) just
  // gets nothing, since there's no real install path to offer.
  const showIosInstructions = isIos() && !installEvent;
  if (!installEvent && !showIosInstructions) return null;

  return (
    <div className={styles.banner}>
      <Download size={18} className={styles.icon} aria-hidden="true" />
      <div className={styles.text}>
        <strong>Install RecipeTempo</strong>
        {installEvent ? (
          <span>Add it to your home screen or desktop for a full-screen app, with offline access.</span>
        ) : (
          <span>
            Tap <Share2 size={13} className={styles.inlineIcon} aria-hidden="true" /> Share, then "Add to Home
            Screen", for a full-screen app icon with offline access.
          </span>
        )}
      </div>
      {installEvent && (
        <Button variant="solid" size="sm" onClick={handleInstallClick}>
          Install
        </Button>
      )}
      <button type="button" className={styles.close} onClick={dismiss} aria-label="Dismiss install banner">
        <X size={15} />
      </button>
    </div>
  );
}
