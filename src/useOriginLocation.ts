import { useCallback, useEffect, useRef, useState } from "react";
import { isMobileLocationDevice, requestDeviceLocation,
  type DeviceLocation, type LocationStatus, type Origin } from "./location";

const REFRESH_AFTER_MS = 5 * 60 * 1000;

export function useOriginLocation(automaticEnabled = true) {
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [status, setStatus] = useState<LocationStatus>("idle");
  const pending = useRef<Promise<DeviceLocation> | null>(null);
  const sequence = useRef(0);
  const mounted = useRef(false);
  const attempted = useRef(false);
  const automatic = useRef(false);
  const lastFix = useRef(0);

  const locate = useCallback(() => {
    attempted.current = true;
    automatic.current = true;
    const current = ++sequence.current;
    setStatus("locating");
    // Reuse the pending request during Strict Mode's effect replay or a retry.
    const request = pending.current ?? requestDeviceLocation();
    pending.current = request;
    void request.then(result => {
      if (pending.current === request) pending.current = null;
      if (!mounted.current || current !== sequence.current) return;
      if (result.ok) {
        lastFix.current = Date.now();
        setOrigin({ ...result.point, label: "현재 위치", source: "gps" });
        setStatus("located");
      } else {
        automatic.current = false;
        setStatus(result.reason);
      }
    });
  }, []);

  const chooseOrigin = useCallback((value: Origin) => {
    // A late GPS response must never replace a location chosen by the user.
    ++sequence.current;
    attempted.current = true;
    automatic.current = value.source === "gps";
    if (automatic.current) lastFix.current = Date.now();
    setOrigin(value);
    setStatus(automatic.current ? "located" : "manual");
  }, []);

  useEffect(() => {
    mounted.current = true;
    const mobile = automaticEnabled && isMobileLocationDevice();
    if (mobile && !attempted.current) {
      attempted.current = true;
      locate();
    } else if (automaticEnabled && !attempted.current && navigator.permissions?.query) {
      // Reuse an existing grant on desktop without prompting unexpectedly.
      void navigator.permissions.query({ name: "geolocation" }).then(permission => {
        if (mounted.current && !attempted.current && permission.state === "granted") locate();
      }).catch(() => {});
    }
    function resume() {
      if (mobile && document.visibilityState === "visible" && automatic.current &&
          lastFix.current && Date.now() - lastFix.current > REFRESH_AFTER_MS) locate();
    }
    document.addEventListener("visibilitychange", resume);
    return () => {
      mounted.current = false;
      document.removeEventListener("visibilitychange", resume);
    };
  }, [locate, automaticEnabled]);

  return { origin, status, locate, chooseOrigin };
}
