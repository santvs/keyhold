import type { SectionDef } from '../registry/types';
import { Icon } from '../lib/icons';

/** A section whose screen ships in a later phase. */
export function ComingSoon({ section }: { section: SectionDef }) {
  return (
    <div className="empty">
      <Icon name={section.icon} size={32} />
      <p style={{ fontSize: 17, color: 'var(--ink)', margin: '12px 0 4px' }}>{section.summary}</p>
      <p style={{ margin: 0 }}>Arrives in Phase {section.phase}. See docs/plan/phases.md.</p>
    </div>
  );
}
