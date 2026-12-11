import type { SVGProps } from "react";

export type IconName =
  | "arrow-left"
  | "arrow-right"
  | "calendar"
  | "car"
  | "check"
  | "check-circle"
  | "chat"
  | "chevron-down"
  | "chevron-up"
  | "clipboard"
  | "clock"
  | "handshake"
  | "home"
  | "location"
  | "megaphone"
  | "paperclip"
  | "search"
  | "send"
  | "sparkle"
  | "store"
  | "tag"
  | "ticket"
  | "users"
  | "wallet"
  | "x"
  | "bell"
  | "bowl"
  | "grid"
  | "chart"
  | "pen"
  | "shield"
  | "file"
  | "globe"
  | "upload"
  | "refresh"
  | "info"
  | "external"
  | "calculator"
  | "filter"
  | "monitor"
  | "phone"
  | "lock"
  | "log-out"
  | "mail"
  | "eye"
  | "eye-off";

/**
 * One stroke-based icon set for the whole prototype, so nothing falls back
 * to emoji (which render differently on every machine — including a judge's).
 */
const paths: Record<IconName, string> = {
  "arrow-left": "M15 6l-6 6 6 6",
  "arrow-right": "M9 6l6 6-6 6",
  "chevron-down": "M6 9l6 6 6-6",
  "chevron-up": "M6 15l6-6 6 6",
  calendar:
    "M7 4v3M17 4v3M4 10h16M6 7h12a2 2 0 012 2v9a2 2 0 01-2 2H6a2 2 0 01-2-2V9a2 2 0 012-2z",
  car: "M4 14.5V18h2v-1.5M20 14.5V18h-2v-1.5M4 14.5l1.7-4.8A2 2 0 017.6 8.4h8.8a2 2 0 011.9 1.3l1.7 4.8M4 14.5h16v2H4v-2zM7 11h10",
  check: "M5 13l4 4L19 7",
  "check-circle": "M8.5 12.5l2.5 2.5 5-5M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  chat: "M20 14a3 3 0 01-3 3H9l-5 4V6a3 3 0 013-3h10a3 3 0 013 3v8z",
  clipboard:
    "M9 4h6v3H9V4zM9 5.5H7a2 2 0 00-2 2V19a2 2 0 002 2h10a2 2 0 002-2V7.5a2 2 0 00-2-2h-2M9 12h6M9 16h4",
  clock: "M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  handshake:
    "M10.4 13.6a3.6 3.6 0 005.1 0l2.9-2.9a3.6 3.6 0 10-5.1-5.1l-1 1M13.6 10.4a3.6 3.6 0 00-5.1 0l-2.9 2.9a3.6 3.6 0 105.1 5.1l1-1",
  home: "M4 11l8-7 8 7v8a2 2 0 01-2 2H6a2 2 0 01-2-2v-8zM10 21v-6h4v6",
  location:
    "M12 21s7-5.2 7-11a7 7 0 10-14 0c0 5.8 7 11 7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
  megaphone:
    "M4 11v2a1 1 0 001 1h2l9 4V6l-9 4H5a1 1 0 00-1 1zM8 14v5M19 9a4 4 0 010 6",
  paperclip:
    "M9 12.5l6-6a3 3 0 014.2 4.2l-8.4 8.4a5 5 0 01-7-7l7.6-7.6",
  search: "M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4",
  send: "M4 12l16-8-6 16-3-6-7-2z",
  sparkle:
    "M12 3l1.8 4.9L19 9.7l-5.2 1.8L12 16.4l-1.8-4.9L5 9.7l5.2-1.8L12 3zM18.5 16l.8 2.1 2.2.8-2.2.8-.8 2.1-.8-2.1-2.2-.8 2.2-.8.8-2.1z",
  store: "M4 9.5L6 5h12l2 4.5M4 9.5h16V19a2 2 0 01-2 2H6a2 2 0 01-2-2V9.5zM10 21v-6h4v6",
  bowl: "M3.5 11h17a8.5 8.5 0 01-17 0zM6 19h12M9.5 4c0 1.2.8 1.6.8 2.8M14.5 4c0 1.2-.8 1.6-.8 2.8",
  tag: "M12.5 3H20v7.5L10 20.5 3.5 14 12.5 3zM16.5 7.5h.01",
  ticket:
    "M4 8.5h16v2.2a1.3 1.3 0 000 2.6v2.2H4v-2.2a1.3 1.3 0 000-2.6V8.5zM9.5 8.5v7",
  users:
    "M8 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20v-1a4.5 4.5 0 014.5-4.5h2A4.5 4.5 0 0113.5 19v1M16 4.5a3.5 3.5 0 010 6.8M17.5 14.5h.5a4.5 4.5 0 014.5 4.5v1",
  wallet:
    "M4 8a2 2 0 012-2h12a2 2 0 012 2v9a2 2 0 01-2 2H6a2 2 0 01-2-2V8zM16 12.5h2M4 10h16",
  x: "M6 6l12 12M18 6L6 18",
  bell: "M18 15V10a6 6 0 10-12 0v5l-1.5 2.5h15L18 15zM10 20.5a2.2 2.2 0 004 0",
  grid: "M4 5h6v6H4V5zM14 5h6v6h-6V5zM4 15h6v4H4v-4zM14 15h6v4h-6v-4z",
  chart: "M5 20V11M12 20V5M19 20v-6M3.5 20h17",
  pen: "M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4",
  shield: "M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3zM9 12l2 2 4-4",
  file: "M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5zM14 3v5h5M9 13h6M9 17h4",
  globe:
    "M21 12a9 9 0 11-18 0 9 9 0 0118 0zM3 12h18M12 3c2.5 2.7 3.5 5.7 3.5 9s-1 6.3-3.5 9c-2.5-2.7-3.5-5.7-3.5-9s1-6.3 3.5-9z",
  upload: "M12 16V4M7 9l5-5 5 5M5 20h14",
  refresh: "M20 11a8 8 0 10-2.3 5.7M20 5v6h-6",
  info: "M12 11v5M12 8h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  external: "M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 01-2 2H6a2 2 0 01-2-2V8a2 2 0 012-2h4",
  lock: "M8 10V8a4 4 0 118 0v2M6.5 10h11a1.5 1.5 0 011.5 1.5v7a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 015 18.5v-7A1.5 1.5 0 016.5 10z",
  "log-out": "M15 5H6a1 1 0 00-1 1v12a1 1 0 001 1h9M14 8l4 4-4 4M18 12H9",
  mail: "M4 7h16v10a1 1 0 01-1 1H5a1 1 0 01-1-1V7zM4.5 7.5l7.5 5.5 7.5-5.5",
  eye: "M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
  "eye-off": "M4 4l16 16M9.6 9.7A2.5 2.5 0 0012 14.5c.7 0 1.3-.3 1.8-.7M6.2 6.9C3.9 8.5 2.5 12 2.5 12S6 17.5 12 17.5c1.7 0 3.1-.4 4.3-1M18.4 15c1.9-1.6 3.1-3 3.1-3S18 6.5 12 6.5c-.5 0-1 0-1.5.1",
  filter: "M4 6h16M7 12h10M10 18h4",
  monitor: "M4 5h16a1 1 0 011 1v9a1 1 0 01-1 1H4a1 1 0 01-1-1V6a1 1 0 011-1zM9 20h6M12 16v4",
  phone: "M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM10.5 18h3",
  calculator:
    "M7 3h10a2 2 0 012 2v14a2 2 0 01-2 2H7a2 2 0 01-2-2V5a2 2 0 012-2zM8 6.5h8v3H8v-3zM8.5 13h.01M12 13h.01M15.5 13h.01M8.5 16.5h.01M12 16.5h.01M15.5 16.5h.01",
};

interface Props extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: IconName;
  size?: number;
}

export default function Icon({ name, size = 18, ...rest }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      <path d={paths[name]} />
    </svg>
  );
}
