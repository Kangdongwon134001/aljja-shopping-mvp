import type { Point } from "./types";

export type Origin = Point & { label: string; source: "example" | "gps" | "manual" };
export type LocationFailure = "denied" | "unavailable" | "timeout" | "unsupported" | "insecure";
export type DeviceLocation = { ok: true; point: Point } | { ok: false; reason: LocationFailure };
export type LocationStatus = "idle" | "locating" | "located" | "manual" | LocationFailure;

export const DEMO_ORIGIN: Origin = {
  lat: 37.440127, lng: 126.807850, label: "시흥 은계 · 예시 위치", source: "example",
};

export function isMobileLocationDevice() {
  return window.matchMedia("(max-width: 760px), (pointer: coarse) and (hover: none)").matches;
}

export function requestDeviceLocation(): Promise<DeviceLocation> {
  if (!window.isSecureContext) return Promise.resolve({ ok: false, reason: "insecure" });
  if (!navigator.geolocation) return Promise.resolve({ ok: false, reason: "unsupported" });
  return new Promise(resolve => {
    try {
      navigator.geolocation.getCurrentPosition(position => {
        const { latitude: lat, longitude: lng } = position.coords;
        if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
          resolve({ ok: true, point: { lat, lng } });
        } else resolve({ ok: false, reason: "unavailable" });
      }, error => {
        resolve({ ok: false, reason: error?.code === 1 ? "denied" : error?.code === 3 ? "timeout" : "unavailable" });
      }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
    } catch { resolve({ ok: false, reason: "unavailable" }); }
  });
}

export function locationFailureMessage(reason: LocationFailure) {
  switch (reason) {
    case "denied": return "위치 권한이 꺼져 있어요. 위치를 허용하거나 주소를 선택해 주세요.";
    case "timeout": return "위치 확인이 지연되고 있어요. 다시 시도하거나 주소를 선택해 주세요.";
    case "unsupported": return "이 브라우저는 위치 확인을 지원하지 않아요. 주소를 선택해 주세요.";
    case "insecure": return "위치 확인은 HTTPS에서 사용할 수 있어요. 주소를 선택해 주세요.";
    default: return "위치를 확인하지 못했어요. 기기의 위치 서비스를 확인하거나 주소를 선택해 주세요.";
  }
}
