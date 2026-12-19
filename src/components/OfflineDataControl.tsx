import { useEffect, useRef, useState } from "react";

export function OfflineDataControl() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const port = useRef<MessagePort | null>(null);
  const timer = useRef<number | null>(null);
  const mounted = useRef(true);
  function closeChannel() {
    port.current?.close(); port.current = null;
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  }
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; closeChannel(); };
  }, []);
  async function save() {
    setBusy(true); setMessage("저장 준비 중이에요.");
    try {
      if (!("serviceWorker" in navigator) || !("MessageChannel" in window)) throw new Error();
      const registration = await navigator.serviceWorker.getRegistration();
      if (!mounted.current) return;
      if (!registration?.active) throw new Error();
      const channel = new MessageChannel();
      port.current = channel.port1;
      const fail = () => {
        closeChannel(); setBusy(false); setMessage("오프라인 저장을 완료하지 못했어요. 연결을 확인하고 다시 시도해 주세요.");
      };
      channel.port1.onmessage = (event: MessageEvent<{ type: string; done: number; total: number; failed: number }>) => {
        const data = event.data;
        if (data.type === "PROGRESS") setMessage(`자료 저장 중 ${data.done}/${data.total}`);
        else if (data.type === "COMPLETE") {
          closeChannel(); setBusy(false);
          setMessage(data.failed ? `${data.failed}개 자료는 저장하지 못했어요. 다시 시도해 주세요.` : "오프라인 자료 저장을 마쳤어요.");
        } else if (data.type === "FAILED") fail();
      };
      timer.current = window.setTimeout(fail, 180000);
      registration.active.postMessage({ type: "SAVE_OFFLINE" }, [channel.port2]);
    } catch {
      if (mounted.current) { closeChannel(); setBusy(false); setMessage("오프라인 저장 기능을 사용할 수 없어요. HTTPS에서 다시 시도해 주세요."); }
    }
  }
  return <div className="offline-data-control">
    <button type="button" className="secondary-button full" disabled={busy} onClick={() => void save()}>오프라인 자료 저장</button>
    <p className="field-help">도로망·매장 자료·상품 사진을 이 기기에 저장해요. 외부 지도 타일과 주소 검색은 연결이 필요해요.
      앱 업데이트 뒤에는 다시 저장해야 할 수 있어요.</p>
    {message && <p className="field-help" role="status">{message}</p>}
  </div>;
}
