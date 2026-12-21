import { describe, expect, it } from 'vitest';
import { focusCardLabels } from './focusCardLabels';

describe('focusCardLabels', () => {
  it('drops the name when the action already says who', () => {
    expect(focusCardLabels('Talk to Draftsperson', 'Draftsperson', 'Bridge Draftsperson')).toEqual({
      name: undefined,
      role: ''
    });
    expect(focusCardLabels('Pet Cicka', 'Cicka')).toEqual({ name: undefined, role: '' });
  });

  it('names the target, with a role, when the action does not', () => {
    expect(focusCardLabels('Practice Riff', 'Steve', 'Band Leader')).toEqual({ name: 'Steve', role: 'Band Leader' });
  });

  it('hides a role that only repeats the name', () => {
    expect(focusCardLabels('Ask for directions', 'Bridge Draftsperson', ' bridge draftsperson ')).toEqual({
      name: 'Bridge Draftsperson',
      role: ''
    });
  });

  it('ignores short shared words like "to" or "of"', () => {
    expect(focusCardLabels('Clear Gate', 'Al of Ox', 'Guard')).toEqual({ name: 'Al of Ox', role: 'Guard' });
  });

  it('shows no role for scenery spots without a name', () => {
    expect(focusCardLabels('Clear Gate', undefined, 'Gatekeeper')).toEqual({ name: undefined, role: '' });
  });
});
