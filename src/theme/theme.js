import { createTheme } from '@mantine/core';

/**
 * Кастомная тема Mantine для Reference Archive.
 * Цветовые токены определены в DESIGN.md.
 */
export const theme = createTheme({
  // ----------------------------------------------------------------
  // Основная палитра — поверхности (DESIGN.md §2.1)
  // ----------------------------------------------------------------
  colors: {
    // Deep Burgundy — основной акцент
    burgundy: [
      '#F2E6EB',
      '#E5CCD6',
      '#D1A3B3',
      '#BC7A90',
      '#A8556E',
      '#963752',
      '#87334D',  // 6 — default hover
      '#7A2E45',
      '#641E35',  // 8 — primary
      '#4A1526',
    ],
    // Powder Blue — дополнительный акцент
    powderBlue: [
      '#F5F9FC',
      '#E8F0F6',
      '#D4E3ED',
      '#B8D8EC',  // 3
      '#99C8DF',
      '#7BB3D1',
      '#5E9DC3',
      '#4587B3',
      '#3372A3',
      '#245E93',
    ],
  },

  // ----------------------------------------------------------------
  // Базовые цвета
  // ----------------------------------------------------------------
  primaryColor: 'burgundy',
  primaryBg: '#641E35',
  primaryHover: '#87334D',
  primarySubtle: '#3B202C',

  // Поверхности
  bgMain: '#0B0B0E',          // Deep Black
  bgSidebar: '#111014',       // Sidebar
  bgSurface: '#17151A',       // Surface
  bgElevated: '#252128',      // Elevated
  bgHover: '#302A33',         // Hover

  // Текст
  textPrimary: '#F2EEF2',
  textSecondary: '#B6ADB7',
  textMuted: '#827984',

  // Границы
  borderDefault: '#39313D',
  borderSubtle: '#29242D',

  // Служебные
  error: '#D96878',
  success: '#82BFA5',

  lightDarkColorScheme: 'dark',

  // ----------------------------------------------------------------
  // Типографика (DESIGN.md §3)
  // ----------------------------------------------------------------
  fontFamily: 'Exo2, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  fontSize: '14px',

  headings: {
    fontFamily: 'RussoOne, sans-serif',
    fontSize: {
      h1: '26px',
      h2: '20px',
      h3: '18px',
      h4: '16px',
      h5: '14px',
      h6: '14px',
    },
    fontWeight: {
      h1: '400',
      h2: '400',
      h3: '400',
      h4: '400',
      h5: '400',
      h6: '400',
    },
    lineHeight: '1.3',
  },

  // ----------------------------------------------------------------
  // Скругления (DESIGN.md §5)
  // ----------------------------------------------------------------
  radius: {
    xs: '4px',
    sm: '6px',
    md: '8px',
    lg: '10px',
    xl: '12px',
  },

  // ----------------------------------------------------------------
  // Компоненты Mantine — кастомизация
  // ----------------------------------------------------------------

  components: {
    Button: {
      styles: {
        root: {
          fontWeight: 500,
          borderRadius: '6px',
          height: '36px',
          padding: '0 16px',
        },
      },
    },

    ActionIcon: {
      defaults: {
        radius: '6px',
        variant: 'transparent',
        color: 'var(--mantine-color-text-secondary)',
      },
    },

    TextInput: {
      styles: {
        input: {
          borderRadius: '6px',
          height: '36px',
        },
        wrapper: {
          marginBottom: '12px',
        },
      },
    },

    Textarea: {
      styles: {
        input: {
          borderRadius: '6px',
          minHeight: '80px',
        },
        wrapper: {
          marginBottom: '12px',
        },
      },
    },

    Notification: {
      styles: {
        root: {
          borderRadius: '8px',
        },
      },
    },

    NavLink: {
      styles: {
        label: {
          height: '36px',
          display: 'flex',
          alignItems: 'center',
          padding: '0 12px',
          fontSize: '14px',
          color: 'var(--mantine-color-text-primary)',
        },
        chevron: {
          color: 'var(--mantine-color-text-muted)',
        },
      },
    },

    Modal: {
      styles: {
        header: {
          borderBottom: `1px solid var(--mantine-color-border-default)`,
        },
        body: {
          padding: '24px',
        },
        content: {
          borderRadius: '10px',
          backgroundColor: 'var(--mantine-color-bg-surface)',
        },
      },
    },

    Tooltip: {
      styles: {
        tooltip: {
          borderRadius: '4px',
          fontSize: '12px',
          backgroundColor: 'var(--mantine-color-bg-elevated)',
          color: 'var(--mantine-color-text-primary)',
          border: `1px solid var(--mantine-color-border-default)`,
        },
      },
    },

    Menu: {
      styles: {
        item: {
          borderRadius: '6px',
          height: '32px',
          fontSize: '14px',
        },
        label: {
          color: 'var(--mantine-color-text-primary)',
        },
      },
    },

    ScrollArea: {
      styles: {
        scrollbar: {
          borderColor: 'var(--mantine-color-border-subtle)',
        },
      },
    },

    Divider: {
      styles: {
        divider: {
          borderColor: 'var(--mantine-color-border-subtle)',
        },
      },
    },

    Tabs: {
      styles: {
        tab: {
          borderRadius: '6px',
          height: '32px',
          fontSize: '14px',
        },
      },
    },
  },
});
