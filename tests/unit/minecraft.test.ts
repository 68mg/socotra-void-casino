import { describe, it, expect } from 'vitest';
import { plainMcText } from '../../src/utils/format';
import { MC_NAME } from '../../src/components/McHead';

describe('Minecraft text and names', () => {
  it('strips MiniMessage tags and legacy colour codes from titles', () => {
    expect(plainMcText('<gradient:#023AFF:#7A00FF>Lord</gradient>')).toBe('Lord');
    expect(plainMcText('<#ff00aa><bold>The Great</bold>')).toBe('The Great');
    expect(plainMcText('&6Golden §lKing')).toBe('Golden King');
    expect(plainMcText(null)).toBe('');
  });

  it('accepts only valid Java usernames', () => {
    for (const ok of ['Notch', 'abc', 'Player_123', 'A1234567890123_5']) expect(MC_NAME.test(ok), ok).toBe(true);
    for (const bad of ['ab', 'has space', 'way_too_long_username', 'émile', '.BedrockName', '']) expect(MC_NAME.test(bad), bad).toBe(false);
  });
});
