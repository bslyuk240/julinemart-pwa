import { describe, expect, it } from 'vitest';
import { huntShareText } from './share-hunt';

describe('huntShareText', () => {
  it('puts the message first and the join link last', () => {
    expect(huntShareText('  Win a fan!\nFind 5 treasures.  ', 'https://julinemart.com/campaigns/xmas?src=share')).toBe(
      'Win a fan!\nFind 5 treasures.\n\nJoin the hunt: https://julinemart.com/campaigns/xmas?src=share'
    );
  });

  it('still carries the link without a message', () => {
    expect(huntShareText(null, 'https://julinemart.com/campaigns/xmas')).toBe('Join the hunt: https://julinemart.com/campaigns/xmas');
  });
});
