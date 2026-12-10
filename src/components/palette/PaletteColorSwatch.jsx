import { useState, useCallback } from 'react';
import { ActionIcon, Flex, Text, Tooltip } from '@mantine/core';
import { Copy, Trash2 } from 'lucide-react';

/**
 * PaletteColorSwatch — один цвет палитры.
 *
 * Props:
 * - color: { id, hex, source }
 * - index: number
 * - totalCount: number
 * - onDelete: (id) => void
 * - disabled?: boolean
 */
export default function PaletteColorSwatch({
  color,
  index,
  totalCount,
  onDelete,
  disabled = false,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    navigator.clipboard?.writeText(color.hex).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {
      // Fallback для случаев, когда clipboard API недоступен
      const textarea = document.createElement('textarea');
      textarea.value = color.hex;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }, [color.hex]);

  return (
    <Flex
      direction="column"
      align="center"
      gap="4"
      style={{ flexShrink: 0, minWidth: 0 }}
    >
      {/* Цветовой образец */}
      <Flex
        style={{
          width: 48,
          height: 48,
          borderRadius: 6,
          backgroundColor: color.hex,
          border: '1px solid var(--ra-border-default)',
        }}
        title={color.hex}
      />

      {/* HEX-код */}
      <Text
        c="textMuted"
        size="xs"
        style={{
          fontFamily: 'monospace',
          userSelect: 'none',
        }}
      >
        {color.hex}
      </Text>

      {/* Кнопки действий */}
      <Flex direction="column" gap="2">
        {/* Кнопка копирования */}
        <Tooltip label={copied ? 'Скопировано!' : 'Копировать HEX'} position="left" withArrow>
          <ActionIcon
            variant="subtle"
            size="sm"
            onClick={handleCopy}
            disabled={disabled}
            style={{ color: 'var(--ra-text-muted)' }}
            onMouseEnter={(e) => { if (!disabled) e.currentTarget.style.color = 'var(--ra-accent-secondary)'; }}
            onMouseLeave={(e) => { if (!disabled) e.currentTarget.style.color = 'var(--ra-text-muted)'; }}
            aria-label="Копировать HEX"
          >
            <Copy size={14} />
          </ActionIcon>
        </Tooltip>

        {/* Кнопка удаления */}
        <Tooltip label="Удалить цвет" position="left" withArrow>
          <ActionIcon
            variant="subtle"
            size="sm"
            onClick={() => onDelete(color.id)}
            disabled={disabled}
            style={{ color: 'var(--ra-text-muted)' }}
            onMouseEnter={(e) => { if (!disabled) e.currentTarget.style.color = 'var(--ra-error)'; }}
            onMouseLeave={(e) => { if (!disabled) e.currentTarget.style.color = 'var(--ra-text-muted)'; }}
            aria-label="Удалить цвет"
          >
            <Trash2 size={14} />
          </ActionIcon>
        </Tooltip>
      </Flex>
    </Flex>
  );
}
