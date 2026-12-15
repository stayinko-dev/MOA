/**
 * Empty state with a next action, the Instagram/Facebook pattern: a
 * blank list always offers the one thing that fills it (create the
 * first group / meetup / challenge, write the first post) instead of
 * dead-ending on a sentence. Ivory-luxury styling lives in
 * global.css (.empty-state).
 */
export function EmptyState({ title, body, actionLabel, onAction, secondaryLabel, onSecondary, headingLevel = 3 }: {
  title: string;
  /** Match the surrounding outline so the title never skips a level. */
  headingLevel?: 2 | 3 | 4;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  const Heading = `h${headingLevel}` as 'h2' | 'h3' | 'h4';
  return (
    <section className="empty-state">
      <Heading>{title}</Heading>
      {body && <p>{body}</p>}
      {(actionLabel || secondaryLabel) && (
        <div className="empty-state-actions">
          {actionLabel && onAction && (
            <button type="button" className="empty-state-primary" onClick={onAction}>
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondary && (
            <button type="button" className="empty-state-secondary" onClick={onSecondary}>
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
