import type { CSSProperties } from "react";

type IconName = "basket" | "pin" | "locate" | "search" | "plus" | "minus" | "close" | "settings" |
  "bookmark" | "layers" | "route" | "store" | "car" | "walk" | "chevron" | "external" | "info" |
  "check" | "refresh" | "trash" | "clock" | "arrow" | "list" | "map" | "wallet" | "heart";
const paths: Record<IconName, React.ReactNode> = {
  basket: <><path d="M3 10h18l-2 10H5z"/><path d="m7 10 5-7 5 7M9 14v3m6-3v3"/></>,
  pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  locate: <><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
  plus: <path d="M12 5v14M5 12h14"/>, minus: <path d="M5 12h14"/>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  settings: <><path d="m9 3-.7 2.3-2 .9L4 5.4 2.3 8.3 4 10v2l-1.7 1.7L4 16.6l2.3-.8 2 .9L9 19h3l.7-2.3 2-.9 2.3.8 1.7-2.9L17 12v-2l1.7-1.7L17 5.4l-2.3.8-2-.9L12 3z" transform="translate(1 1)"/><circle cx="11.5" cy="12" r="3"/></>,
  bookmark: <path d="M6 3h12v18l-6-4-6 4z"/>,
  heart: <path d="M20.8 8.5c0 4.2-4.4 7.7-8.8 11.2-4.4-3.5-8.8-7-8.8-11.2a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3z"/>,
  layers: <><path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
  route: <><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18h5a4 4 0 0 0 0-8h-3a4 4 0 0 1 0-8h4"/></>,
  store: <><path d="M3 9 5 3h14l2 6M4 10v10h16V10M3 9c0 3 4 4 5 1 1 3 5 3 6 0 1 3 5 3 7-1M9 20v-6h5v6"/></>,
  car: <><path d="m4 11 2-6h12l2 6M3 11h18v7H3zM5 18v3m14-3v3M6 14h3m6 0h3"/></>,
  walk: <><circle cx="13" cy="4" r="2"/><path d="m11 8 3 3 4 1m-7-4-3 5-3 1m8-3-2 5-4 5m6-8 3 4 1 4"/></>,
  chevron: <path d="m7 10 5 5 5-5"/>,
  external: <><path d="M13 4h7v7m0-7L9 15"/><path d="M10 5H5v14h14v-5"/></>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/></>,
  check: <path d="m4 12 5 5L20 6"/>,
  refresh: <><path d="M20 8a8 8 0 0 0-14-2L3 9m0-5v5h5m-4 7a8 8 0 0 0 14 2l3-3m0 5v-5h-5"/></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 10v7m4-7v7"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  list: <><path d="M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1"/></>,
  map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/></>,
  wallet: <><rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 9h18m-6 4h6v4h-6z"/></>,
};
export function Icon({ name, size = 20, className, style }: { name: IconName; size?: number; className?: string; style?: CSSProperties }) {
  return <svg className={className} style={style} width={size} height={size} viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
export function BrandMark() {
  return <svg viewBox="0 0 44 44" className="brand-mark" aria-hidden="true">
    <rect width="44" height="44" rx="13" fill="currentColor"/>
    <g fill="none" stroke="var(--brand-gold)" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 19h24l-3 15H13zM15 19l7-10 7 10M17 24v5m5-5v5m5-5v5"/>
    </g>
  </svg>;
}
export function ProductArt({ name, category }: { name: string; category: string }) {
  const kind = /우유|두유|주스|음료/.test(name) ? "milk" : /햇반|쌀|밥/.test(name) ? "rice" :
    /라면|면|과자|쿠키/.test(name) ? "pack" : /곰탕|국|찌개/.test(name) ? "soup" :
    category === "조미료" ? "bottle" : "box";
  return <span className={"product-art art-" + kind} aria-hidden="true">
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
      {kind === "milk" ? <><path d="M16 15l4-7h12l4 7v24H14V15z" fill="var(--art-fill)"/><path d="M16 15h16l4 0m-4 0v24M20 8l-1 7m1 17c3-5 7-5 10-9"/><path d="M19 22h8"/></> :
       kind === "rice" ? <><path d="M9 23c1-7 7-12 15-12s14 5 15 12" fill="var(--art-fill)"/><path d="M8 23h32l-4 11c-4 4-20 4-24 0z" fill="var(--art-fill)"/><path d="M11 28h26m-19-9 2-2m5 1 2-2m3 5 2-2"/></> :
       kind === "pack" ? <><path d="m13 9 5 2 6-2 6 2 5-2-2 8v14l2 8-5-2-6 2-6-2-5 2 2-8V17z" fill="var(--art-fill)"/><path d="M16 16h16m-15 17h14m-12-9c3-5 7-5 11 0-4 5-8 5-11 0z"/></> :
       kind === "soup" ? <><path d="M9 19h30l-4 15c-7 5-15 5-22 0z" fill="var(--art-fill)"/><path d="M10 19c3-5 25-5 28 0-3 5-25 5-28 0zm8-9 2 4m5-6 1 5m6-3 1 4"/></> :
       kind === "bottle" ? <><path d="M19 9h10v6l4 6v17H15V21l4-6z" fill="var(--art-fill)"/><path d="M19 12h10m-14 13h18m-18 8h18"/></> :
       <><path d="m10 16 14-7 14 7v19l-14 6-14-6z" fill="var(--art-fill)"/><path d="m10 16 14 7 14-7m-14 7v18m-7-28 14 7"/></>}
    </svg>
  </span>;
}
