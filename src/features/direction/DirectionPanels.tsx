import { useLocale } from '../../i18n/locale';
import {
  KNOWHOW_FIELDS, LIFE_HELP_TOPICS, priceBadge,
} from './direction169';

/** Home strip: life-help + know-how categories, one structure. */
export function DirectionHomePanel({ onPickTopic }: {
  onPickTopic: (topic: string) => void;
}) {
  const { copy } = useLocale();
  const d = copy.direction169;
  const label = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;
  return (
    <section className="home-section direction169" aria-label={d.lifeHelpTitle}>
      <h2 className="home-section-title">{d.lifeHelpTitle}</h2>
      <p className="direction169-body">{d.lifeHelpBody}</p>
      <div className="feed-chips">
        {LIFE_HELP_TOPICS.map((t) => (
          <button key={t} type="button" className="feed-chip"
            onClick={() => onPickTopic(t)}>{label(t)}</button>
        ))}
      </div>
      <h3 className="direction169-sub">{d.knowhowTitle}</h3>
      <p className="direction169-body">{d.knowhowBody}</p>
      <div className="feed-chips">
        {KNOWHOW_FIELDS.map((t) => (
          <button key={t} type="button" className="feed-chip"
            onClick={() => onPickTopic(t)}>{label(t)}</button>
        ))}
      </div>
      <p className="direction169-note">
        <span className="direction169-badge">{d.free}</span>{' '}
        <span className="direction169-badge is-paid">{d.paid}</span>{' '}
        {d.paidNote}
      </p>
    </section>
  );
}

/** Guest / stay-guest view: look freely, join only to take part. */
export function GuestNeighborhoodCards({ onJoin }: { onJoin: () => void }) {
  const { copy } = useLocale();
  const d = copy.direction169;
  return (
    <div className="guest-neighborhood">
      <p className="guest-neighborhood-eyebrow">{d.neighborhoodTitle}</p>
      <h3>{d.guestTitle}</h3>
      <p>{d.guestBody}</p>
      <ul className="guest-meetups">
        {copy.guest.meetups.map((meetup) => (
          <li key={meetup.title}>
            <button type="button" onClick={onJoin}>
              <strong>{meetup.title}</strong>
              <span>{meetup.meta} · {d.free}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="guest-join" onClick={onJoin}>
        {d.guestJoin}
      </button>
      <p className="guest-preview-note">{copy.guest.previewNote}</p>
    </div>
  );
}

export function PriceBadge({ priceKrw }: { priceKrw: number }) {
  const { copy } = useLocale();
  const kind = priceBadge(priceKrw);
  return (
    <span className={kind === 'paid'
      ? 'direction169-badge is-paid' : 'direction169-badge'}>
      {kind === 'paid' ? copy.direction169.paid : copy.direction169.free}
    </span>
  );
}
