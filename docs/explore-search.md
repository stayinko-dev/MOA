# Explore / search

## What exists

- One search box with posts / people / meetups / challenges tabs,
  interest chips, region filter, relevance/latest/popular sort.
  Relevance weights title/name and topic fields above body text;
  popularity is only a capped tie-breaker.
- Eight plan categories (sports & health, travel & outings, food,
  culture & arts, self-development, hobbies & life, pets,
  volunteering) map to the canonical interest topics. A topic can
  belong to two categories. Category filtering matches any of its
  topics, so no schema change was needed.
- Meetup filters: today / this week, recruiting only (not past, not
  full), free / paid, open / approval joining.
- Explore home: category tiles, upcoming meetups, popular
  challenges, newest groups. Sample fallbacks stay labeled.
- Empty results suggest popular topics and recent searches (never
  the failed query itself) and offer one-tap filter clearing.
- Home recommendations weight declared interests, same area, and
  the member's own visible activity (joined/hosted meetups and
  challenges, own posts), deduped by id, with the reason shown.
- Popular interests use exact per-topic post_topics counts, not an
  unordered sample.
- Recent searches are stored only in the browser (localStorage).
  Suggested searches come from real post-topic counts when present
  and are labeled suggested, not popular, when there is no data.

## Admin / privacy decision still needed

No search log is written. The admin ops panel shows aggregate
quality counters from the admin's own device only (searches,
zero-result searches, recommendation clicks — counts, never query
text or member ids) as a placeholder. Popular search terms and zero-result
rates in the admin dashboard would need a search-log table plus a
retention and privacy decision (what is stored, for how long, who
can see raw terms). Until that decision is made, "popular" on
screen is derived from real post_topics counts only, never invented
search numbers.

## Explore unit 2 (region / calendar / category detail)

- Region browse groups upcoming meetups by a region derived from the
  free-text location (known city names first, first token otherwise).
  No map and no coordinates are involved.
- The meetup calendar shows a Sunday-first month grid with real
  per-day upcoming counts; selecting a day lists that day's meetups.
- Category tiles open a category detail (description, topic chips,
  meetups / groups / challenges / posts in the category) instead of
  only filtering. Topic chips inside still jump to filtered search.
- Admin explore metrics (meetups in the next 30 days, active
  regions, active categories) derive from real community_events
  rows. Still no search log.
