/**
 * Empty state with a next action, the Instagram/Facebook pattern: a
 * blank list always offers the one thing that fills it (create the
 * first group / meetup / challenge, write the first post) instead of
 * dead-ending on a sentence. Ivory-luxury styling lives in
 * global.css (.empty-state).
 */
export function EmptyState({ title, body, actionLabel, onAction, secondaryLabel, onSecondary }: {
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  return (
    <section className="empty-state">
      <h3>{title}</h3>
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
