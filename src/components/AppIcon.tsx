import type { SVGProps } from 'react';

export type AppIconName =
  | 'home'
  | 'building'
  | 'store'
  | 'warehouse'
  | 'briefcase'
  | 'land'
  | 'map-pin'
  | 'map'
  | 'compass'
  | 'search'
  | 'sparkles'
  | 'scale'
  | 'heart'
  | 'user'
  | 'whatsapp'
  | 'calendar'
  | 'clock'
  | 'check-circle'
  | 'x-circle'
  | 'alert-circle'
  | 'shield-check'
  | 'bed'
  | 'bath'
  | 'ruler'
  | 'layers'
  | 'sliders'
  | 'chevron-down'
  | 'chevron-left'
  | 'chevron-right'
  | 'arrow-left'
  | 'arrow-right'
  | 'check'
  | 'close'
  | 'plus'
  | 'minus'
  | 'trash'
  | 'bookmark'
  | 'award'
  | 'eye'
  | 'eye-off'
  | 'chat'
  | 'send'
  | 'phone'
  | 'sort'
  | 'list'
  | 'mall'
  | 'school'
  | 'hospital'
  | 'highway'
  | 'dashboard'
  | 'users'
  | 'kanban'
  | 'settings'
  | 'upload'
  | 'download'
  | 'printer'
  | 'chart'
  | 'trending-up'
  | 'trending-down'
  | 'edit'
  | 'logout';

export interface AppIconProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  name: AppIconName;
  size?: number;
}

const DUOTONE = 'var(--icon-duotone-fill)';

function renderIconGeometry(name: AppIconName) {
  switch (name) {
    case 'home':
      return (
        <>
          <path d="M4 10.5L12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.5Z" fill={DUOTONE} stroke="none" />
          <path d="M3 10.5 12 3.5l9 7" />
          <path d="M5 9.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V9.5" />
          <path d="M9.5 20.5v-6h5v6" />
        </>
      );
    case 'building':
      return (
        <>
          <rect x="5" y="3.5" width="14" height="17" rx="1.5" fill={DUOTONE} stroke="none" />
          <rect x="5" y="3.5" width="14" height="17" rx="1.5" />
          <path d="M9 7.5h1.5M13.5 7.5H15M9 11.5h1.5M13.5 11.5H15M10 20.5v-4h4v4" />
        </>
      );
    case 'store':
      return (
        <>
          <path d="M4 9.5h16V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19V9.5Z" fill={DUOTONE} stroke="none" />
          <path d="M3.5 9.5 5 4.5h14l1.5 5" />
          <path d="M3.5 9.5a2.5 2.5 0 0 0 4.25 0 2.5 2.5 0 0 0 4.25 0 2.5 2.5 0 0 0 4.25 0 2.5 2.5 0 0 0 4.25 0" />
          <path d="M5 10.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-8.5" />
        </>
      );
    case 'warehouse':
      return (
        <>
          <path d="M3.5 9.5 12 4.5l8.5 5V19.5h-17V9.5Z" fill={DUOTONE} stroke="none" />
          <path d="M3 9.5 12 4l9 5.5V19.5H3V9.5Z" />
          <path d="M7.5 19.5v-6.5h9v6.5" />
          <path d="M7.5 16h9" />
        </>
      );
    case 'briefcase':
      return (
        <>
          <rect x="3.5" y="7.5" width="17" height="12.5" rx="2" fill={DUOTONE} stroke="none" />
          <rect x="3.5" y="7.5" width="17" height="12.5" rx="2" />
          <path d="M8.5 7.5V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5v2" />
          <path d="M3.5 13h17" />
        </>
      );
    case 'land':
      return (
        <>
          <polygon points="4,17 9,7 19,9 16,19" fill={DUOTONE} stroke="none" />
          <polygon points="4,17 9,7 19,9 16,19" />
          <circle cx="9" cy="7" r="1.5" />
          <circle cx="19" cy="9" r="1.5" />
          <circle cx="16" cy="19" r="1.5" />
          <circle cx="4" cy="17" r="1.5" />
        </>
      );
    case 'map-pin':
      return (
        <>
          <path d="M12 21s-6.5-5.35-6.5-10.5a6.5 6.5 0 1 1 13 0C18.5 15.65 12 21 12 21Z" fill={DUOTONE} stroke="none" />
          <path d="M12 21s-6.5-5.35-6.5-10.5a6.5 6.5 0 1 1 13 0C18.5 15.65 12 21 12 21Z" />
          <circle cx="12" cy="10.5" r="2.25" />
        </>
      );
    case 'map':
      return (
        <>
          <polygon points="3.5,6.5 9,4.5 15,6.5 20.5,4.5 20.5,17.5 15,19.5 9,17.5 3.5,19.5" fill={DUOTONE} stroke="none" />
          <polygon points="3.5,6.5 9,4.5 15,6.5 20.5,4.5 20.5,17.5 15,19.5 9,17.5 3.5,19.5" />
          <path d="M9 4.5v13M15 6.5v13" />
        </>
      );
    case 'compass':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill={DUOTONE} stroke="none" />
          <circle cx="12" cy="12" r="8.5" />
          <polygon points="15.2,8.8 13.4,13.4 8.8,15.2 10.6,10.6" />
        </>
      );
    case 'search':
      return (
        <>
          <circle cx="11" cy="11" r="6.5" fill={DUOTONE} stroke="none" />
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </>
      );
    case 'sparkles':
      return (
        <>
          <path d="M12 3.5 13.9 8.6 19 10.5 13.9 12.4 12 17.5 10.1 12.4 5 10.5 10.1 8.6 12 3.5Z" fill={DUOTONE} stroke="none" />
          <path d="M12 3.5 13.9 8.6 19 10.5 13.9 12.4 12 17.5 10.1 12.4 5 10.5 10.1 8.6 12 3.5Z" />
          <path d="M18.5 16v3M17 17.5h3" />
        </>
      );
    case 'scale':
      return (
        <>
          <path d="M5 14h4l-2-4-2 4Zm10 0h4l-2-4-2 4Z" fill={DUOTONE} stroke="none" />
          <path d="M12 4v16M7 20h10M5 7.5h14" />
          <path d="m7 7.5-2.5 6.5h5L7 7.5Zm10 0-2.5 6.5h5L17 7.5Z" />
        </>
      );
    case 'heart':
      return (
        <>
          <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 8.8 5.5c1.4 0 2.6.7 3.2 1.8.6-1.1 1.8-1.8 3.2-1.8a4.3 4.3 0 0 1 4.3 4.3C19.5 15.4 12 20 12 20Z" fill={DUOTONE} stroke="none" />
          <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 8.8 5.5c1.4 0 2.6.7 3.2 1.8.6-1.1 1.8-1.8 3.2-1.8a4.3 4.3 0 0 1 4.3 4.3C19.5 15.4 12 20 12 20Z" />
        </>
      );
    case 'user':
      return (
        <>
          <circle cx="12" cy="8.5" r="3.5" fill={DUOTONE} stroke="none" />
          <circle cx="12" cy="8.5" r="3.5" />
          <path d="M5 19.5c1.4-3.1 4-4.5 7-4.5s5.6 1.4 7 4.5" />
        </>
      );
    case 'whatsapp':
      return (
        <>
          <path d="M12 3.5a8.5 8.5 0 0 0-7.35 12.75L3.7 20.3l4.15-.95A8.5 8.5 0 1 0 12 3.5Z" fill={DUOTONE} stroke="none" />
          <path d="M12 3.5a8.5 8.5 0 0 0-7.35 12.75L3.7 20.3l4.15-.95A8.5 8.5 0 1 0 12 3.5Z" />
          <path d="M9.4 8.8c-.2-.5-.4-.5-.7-.5h-.5c-.2 0-.6.1-.9.4-.3.3-1.1 1.1-1.1 2.6s1.1 3 1.3 3.2c.2.2 2.2 3.4 5.4 4.6 2.6 1 3.1.8 3.7.7.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.7-.4l-1.9-.9c-.3-.1-.5-.2-.7.1l-.8 1c-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.5-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.6c.2-.2.2-.4.3-.6.1-.2 0-.4 0-.5l-.9-2.1Z" />
        </>
      );
    case 'calendar':
      return (
        <>
          <rect x="4" y="6" width="16" height="14" rx="2" fill={DUOTONE} stroke="none" />
          <rect x="4" y="6" width="16" height="14" rx="2" />
          <path d="M8 3.5v4M16 3.5v4M4 10.5h16" />
        </>
      );
    case 'clock':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill={DUOTONE} stroke="none" />
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5v4.75l3 1.75" />
        </>
      );
    case 'check-circle':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill={DUOTONE} stroke="none" />
          <circle cx="12" cy="12" r="8.5" />
          <path d="m8.75 12.25 2.2 2.2 4.3-4.6" />
        </>
      );
    case 'x-circle':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill={DUOTONE} stroke="none" />
          <circle cx="12" cy="12" r="8.5" />
          <path d="m9.5 9.5 5 5m0-5-5 5" />
        </>
      );
    case 'alert-circle':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill={DUOTONE} stroke="none" />
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 8v4.5M12 16h.01" />
        </>
      );
    case 'shield-check':
      return (
        <>
          <path d="M12 3.5 19 6.5v5.5c0 4.4-3 7.5-7 8.8-4-1.3-7-4.4-7-8.8V6.5l7-3Z" fill={DUOTONE} stroke="none" />
          <path d="M12 3.5 19 6.5v5.5c0 4.4-3 7.5-7 8.8-4-1.3-7-4.4-7-8.8V6.5l7-3Z" />
          <path d="m9.2 12.2 2 2 3.8-4" />
        </>
      );
    case 'bed':
      return (
        <>
          <rect x="3.5" y="11" width="17" height="5.5" rx="1" fill={DUOTONE} stroke="none" />
          <path d="M3.5 19v-8a1.5 1.5 0 0 1 1.5-1.5h14A1.5 1.5 0 0 1 20.5 11v8" />
          <path d="M3.5 15.5h17M6.5 9.5V7A1.5 1.5 0 0 1 8 5.5h8A1.5 1.5 0 0 1 17.5 7v2.5" />
        </>
      );
    case 'bath':
      return (
        <>
          <path d="M4 12h16v2.5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V12Z" fill={DUOTONE} stroke="none" />
          <path d="M3.5 12h17v2.5a4 4 0 0 1-4 4h-9a4 4 0 0 1-4-4V12Z" />
          <path d="M6.5 12V6.5A2 2 0 0 1 8.5 4.5a2 2 0 0 1 2 2V7" />
          <path d="M7 18.5 6 20.5M17 18.5l1 2" />
        </>
      );
    case 'ruler':
      return (
        <>
          <rect x="4" y="8" width="16" height="8" rx="1.5" fill={DUOTONE} stroke="none" />
          <rect x="4" y="8" width="16" height="8" rx="1.5" />
          <path d="M8 8v3M12 8v4M16 8v3" />
        </>
      );
    case 'layers':
      return (
        <>
          <polygon points="12,4 20,8.5 12,13 4,8.5" fill={DUOTONE} stroke="none" />
          <polygon points="12,4 20,8.5 12,13 4,8.5" />
          <path d="m4 12.5 8 4.5 8-4.5M4 16.5l8 4.5 8-4.5" />
        </>
      );
    case 'sliders':
      return (
        <>
          <circle cx="9" cy="8" r="2" fill={DUOTONE} stroke="none" />
          <circle cx="15" cy="16" r="2" fill={DUOTONE} stroke="none" />
          <path d="M4 8h3m4 0h9M4 16h9m4 0h3" />
          <circle cx="9" cy="8" r="2" />
          <circle cx="15" cy="16" r="2" />
        </>
      );
    case 'chevron-down':
      return <path d="m6 9 6 6 6-6" />;
    case 'chevron-left':
      return <path d="m15 6-6 6 6 6" />;
    case 'chevron-right':
      return <path d="m9 6 6 6-6 6" />;
    case 'arrow-left':
      return (
        <>
          <path d="M19 12H5" />
          <path d="m11 6-6 6 6 6" />
        </>
      );
    case 'arrow-right':
      return (
        <>
          <path d="M5 12h14" />
          <path d="m13 6 6 6-6 6" />
        </>
      );
    case 'check':
      return <path d="m5.5 12.5 4.2 4.2 8.8-9.2" />;
    case 'close':
      return <path d="m6.5 6.5 11 11m0-11-11 11" />;
    case 'plus':
      return <path d="M12 5v14M5 12h14" />;
    case 'minus':
      return <path d="M5 12h14" />;
    case 'trash':
      return (
        <>
          <path d="M6.5 7.5h11l-.8 11.5a1.5 1.5 0 0 1-1.5 1.4H8.8a1.5 1.5 0 0 1-1.5-1.4L6.5 7.5Z" fill={DUOTONE} stroke="none" />
          <path d="M4.5 7.5h15M9.5 7.5V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2.5" />
          <path d="M6.5 7.5 7.3 19a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-11.5" />
        </>
      );
    case 'bookmark':
      return (
        <>
          <path d="M6.5 4.5h11v15.5L12 16.5 6.5 20V4.5Z" fill={DUOTONE} stroke="none" />
          <path d="M6.5 4.5h11v15.5L12 16.5 6.5 20V4.5Z" />
        </>
      );
    case 'award':
      return (
        <>
          <circle cx="12" cy="9.5" r="5" fill={DUOTONE} stroke="none" />
          <circle cx="12" cy="9.5" r="5" />
          <path d="m8.8 13.7-1.3 6.3 4.5-2.3 4.5 2.3-1.3-6.3" />
        </>
      );
    case 'eye':
      return (
        <>
          <path d="M2.8 12S6.2 6.5 12 6.5 21.2 12 21.2 12 17.8 17.5 12 17.5 2.8 12 2.8 12Z" fill={DUOTONE} stroke="none" />
          <path d="M2.8 12S6.2 6.5 12 6.5 21.2 12 21.2 12 17.8 17.5 12 17.5 2.8 12 2.8 12Z" />
          <circle cx="12" cy="12" r="2.25" />
        </>
      );
    case 'eye-off':
      return (
        <>
          <path d="M3.5 3.5 20.5 20.5" />
          <path d="M10.5 6.7A9.4 9.4 0 0 1 12 6.5c5.8 0 9.2 5.5 9.2 5.5a15.3 15.3 0 0 1-3.1 3.7" />
          <path d="M6.3 8.4A15.4 15.4 0 0 0 2.8 12S6.2 17.5 12 17.5c1.5 0 2.8-.4 4-.9" />
        </>
      );
    case 'chat':
      return (
        <>
          <path d="M4.5 6.5A2 2 0 0 1 6.5 4.5h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-4.5 3.5V6.5Z" fill={DUOTONE} stroke="none" />
          <path d="M4.5 6.5A2 2 0 0 1 6.5 4.5h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-4.5 3.5V6.5Z" />
          <path d="M8.5 9.5h7M8.5 12.5h4.5" />
        </>
      );
    case 'send':
      return (
        <>
          <polygon points="20,4 13.5,20 10.5,13.5 4,10.5" fill={DUOTONE} stroke="none" />
          <polygon points="20,4 13.5,20 10.5,13.5 4,10.5" />
          <path d="M20 4 10.5 13.5" />
        </>
      );
    case 'phone':
      return (
        <>
          <path d="M6.5 4.5h3l1.4 3.6-1.8 1.6a12.5 12.5 0 0 0 5.2 5.2l1.6-1.8 3.6 1.4v3a1.5 1.5 0 0 1-1.5 1.5C10.5 19 5 13.5 5 6a1.5 1.5 0 0 1 1.5-1.5Z" fill={DUOTONE} stroke="none" />
          <path d="M6.5 4.5h3l1.4 3.6-1.8 1.6a12.5 12.5 0 0 0 5.2 5.2l1.6-1.8 3.6 1.4v3a1.5 1.5 0 0 1-1.5 1.5C10.5 19 5 13.5 5 6a1.5 1.5 0 0 1 1.5-1.5Z" />
        </>
      );
    case 'sort':
      return (
        <>
          <path d="M4 7h16M4 12h11M4 17h6" />
          <path d="m17 11 3 3 3-3" />
        </>
      );
    case 'list':
      return (
        <>
          <circle cx="5" cy="7" r="1" fill="currentColor" />
          <circle cx="5" cy="12" r="1" fill="currentColor" />
          <circle cx="5" cy="17" r="1" fill="currentColor" />
          <path d="M9 7h11M9 12h11M9 17h11" />
        </>
      );
    case 'mall':
      return (
        <>
          <path d="M5.5 8.5h13l1 11.5h-15l1-11.5Z" fill={DUOTONE} stroke="none" />
          <path d="M5.5 8.5h13l1 11.5h-15l1-11.5Z" />
          <path d="M9 8.5V6.5a3 3 0 0 1 6 0v2" />
        </>
      );
    case 'school':
      return (
        <>
          <polygon points="12,4.5 21,9 12,13.5 3,9" fill={DUOTONE} stroke="none" />
          <polygon points="12,4.5 21,9 12,13.5 3,9" />
          <path d="M6.5 11v5.2c0 1.4 2.5 2.8 5.5 2.8s5.5-1.4 5.5-2.8V11" />
        </>
      );
    case 'hospital':
      return (
        <>
          <rect x="4.5" y="4.5" width="15" height="15" rx="2.5" fill={DUOTONE} stroke="none" />
          <rect x="4.5" y="4.5" width="15" height="15" rx="2.5" />
          <path d="M12 8.5v7M8.5 12h7" />
        </>
      );
    case 'highway':
      return (
        <>
          <polygon points="7.5,4.5 16.5,4.5 19.5,19.5 4.5,19.5" fill={DUOTONE} stroke="none" />
          <path d="M7.5 4.5 4.5 19.5M16.5 4.5l3 15M12 6.5v3m0 3.5v3" />
        </>
      );
    case 'dashboard':
      return (
        <>
          <rect x="4" y="4" width="7" height="7" rx="1.5" fill={DUOTONE} stroke="none" />
          <rect x="13" y="13" width="7" height="7" rx="1.5" fill={DUOTONE} stroke="none" />
          <rect x="4" y="4" width="7" height="7" rx="1.5" />
          <rect x="13" y="4" width="7" height="7" rx="1.5" />
          <rect x="4" y="13" width="7" height="7" rx="1.5" />
          <rect x="13" y="13" width="7" height="7" rx="1.5" />
        </>
      );
    case 'users':
      return (
        <>
          <circle cx="9.5" cy="8.5" r="3" fill={DUOTONE} stroke="none" />
          <circle cx="9.5" cy="8.5" r="3" />
          <path d="M4 19c1-2.6 3.1-3.8 5.5-3.8S14 16.4 15 19" />
          <path d="M15.5 6.5a2.5 2.5 0 0 1 0 5M17.5 15.5c1.5.4 2.7 1.5 3.2 3.5" />
        </>
      );
    case 'kanban':
      return (
        <>
          <rect x="4" y="4.5" width="4.5" height="15" rx="1" fill={DUOTONE} stroke="none" />
          <rect x="4" y="4.5" width="4.5" height="15" rx="1" />
          <rect x="10.25" y="4.5" width="4.5" height="10" rx="1" />
          <rect x="16.5" y="4.5" width="4.5" height="13" rx="1" />
        </>
      );
    case 'settings':
      return (
        <>
          <circle cx="12" cy="12" r="3.25" fill={DUOTONE} stroke="none" />
          <circle cx="12" cy="12" r="3.25" />
          <path d="M12 3.5v2M12 18.5v2M4.9 6.5l1.6 1.2M17.5 16.3l1.6 1.2M3.5 12h2M18.5 12h2M4.9 17.5l1.6-1.2M17.5 7.7l1.6-1.2" />
        </>
      );
    case 'upload':
      return (
        <>
          <path d="M4.5 15.5v3A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5v-3" />
          <path d="M12 4.5v11M8 8.5l4-4 4 4" />
        </>
      );
    case 'download':
      return (
        <>
          <path d="M4.5 15.5v3A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5v-3" />
          <path d="M12 4.5v11M8 11.5l4 4 4-4" />
        </>
      );
    case 'printer':
      return (
        <>
          <rect x="6.5" y="13.5" width="11" height="6.5" rx="1" fill={DUOTONE} stroke="none" />
          <path d="M6.5 9V4.5h11V9" />
          <path d="M6.5 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-1.5" />
          <rect x="6.5" y="13.5" width="11" height="6.5" rx="1" />
        </>
      );
    case 'chart':
      return (
        <>
          <rect x="4.5" y="12" width="3.5" height="7.5" rx="1" fill={DUOTONE} stroke="none" />
          <rect x="10.25" y="8" width="3.5" height="11.5" rx="1" fill={DUOTONE} stroke="none" />
          <rect x="16" y="4.5" width="3.5" height="15" rx="1" fill={DUOTONE} stroke="none" />
          <path d="M3.5 19.5h17" />
          <rect x="4.5" y="12" width="3.5" height="7.5" rx="1" />
          <rect x="10.25" y="8" width="3.5" height="11.5" rx="1" />
          <rect x="16" y="4.5" width="3.5" height="15" rx="1" />
        </>
      );
    case 'trending-up':
      return (
        <>
          <path d="m4 16.5 5.5-5.5 4 4L20 8.5" />
          <path d="M15 8.5h5v5" />
        </>
      );
    case 'trending-down':
      return (
        <>
          <path d="m4 7.5 5.5 5.5 4-4L20 15.5" />
          <path d="M15 15.5h5v-5" />
        </>
      );
    case 'edit':
      return (
        <>
          <path d="M4.5 19.5h4.2L19 9.2a2.1 2.1 0 0 0-3-3L5.7 16.5l-1.2 3Z" fill={DUOTONE} stroke="none" />
          <path d="M4.5 19.5h4.2L19 9.2a2.1 2.1 0 0 0-3-3L5.7 16.5l-1.2 3Z" />
          <path d="m14.2 8 2.8 2.8" />
        </>
      );
    case 'logout':
      return (
        <>
          <path d="M10 4.5H6A1.5 1.5 0 0 0 4.5 6v12A1.5 1.5 0 0 0 6 19.5h4" />
          <path d="M15 8l4.5 4-4.5 4M9.5 12h10" />
        </>
      );
  }
}

export function AppIcon({
  name,
  size = 20,
  className = '',
  ...rest
}: AppIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      {...rest}
    >
      {renderIconGeometry(name)}
    </svg>
  );
}
