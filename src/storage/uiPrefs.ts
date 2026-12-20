import { UIPreferences, UIThemeVariant, NavSection } from '../types';

const KEYS = {
  theme: 'impr0vo_ui_theme',
  sidebar: 'impr0vo_sidebar_collapsed',
  prefs: 'impr0vo_ui_prefs',
} as const;

const DEFAULT_UI_PREFS: UIPreferences = {
  sidebarCollapsed: false,
  themeVariant: 'classic',
  lastSection: 'dashboard',
  dismissedLocalNotice: false,
};

const VALID_SECTIONS: NavSection[] = [
  'dashboard',
  'transactions',
  'budgets',
  'goals',
  'analytics',
  'settings',
];

export function loadUIPreferences(): UIPreferences {
  try {
    const rawTheme = window.localStorage.getItem(KEYS.theme);
    const rawSidebar = window.localStorage.getItem(KEYS.sidebar);
    const rawPrefs = window.localStorage.getItem(KEYS.prefs);
    const parsedPrefs = rawPrefs ? (JSON.parse(rawPrefs) as Partial<UIPreferences>) : {};

    const themeVariant: UIThemeVariant =
      rawTheme === 'linen' || rawTheme === 'classic' ? rawTheme : DEFAULT_UI_PREFS.themeVariant;

    const sidebarCollapsed =
      rawSidebar !== null ? rawSidebar === 'true' : DEFAULT_UI_PREFS.sidebarCollapsed;

    const lastSection =
      parsedPrefs.lastSection && VALID_SECTIONS.includes(parsedPrefs.lastSection)
        ? parsedPrefs.lastSection
        : DEFAULT_UI_PREFS.lastSection;

    return {
      sidebarCollapsed,
      themeVariant,
      lastSection,
      dismissedLocalNotice: Boolean(parsedPrefs.dismissedLocalNotice),
    };
  } catch {
    return { ...DEFAULT_UI_PREFS };
  }
}

export function saveUITheme(theme: UIThemeVariant): void {
  try {
    window.localStorage.setItem(KEYS.theme, theme);
  } catch {
    // Lightweight UI preference — ignore if restricted
  }
}

export function saveSidebarState(collapsed: boolean): void {
  try {
    window.localStorage.setItem(KEYS.sidebar, String(collapsed));
  } catch {
    // Lightweight UI preference — ignore if restricted
  }
}

export function saveUIPrefsExtra(partial: Pick<UIPreferences, 'lastSection' | 'dismissedLocalNotice'>): void {
  try {
    window.localStorage.setItem(KEYS.prefs, JSON.stringify(partial));
  } catch {
    // Lightweight UI preference — ignore if restricted
  }
}
