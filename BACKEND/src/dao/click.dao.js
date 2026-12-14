import Click from "../models/click.model.js";

export const saveClick = async (shortId, device, referrer) => {
  await Click.create({ shortId, device, referrer });
};

export const deleteClicksFor = async (shortId) => {
  await Click.deleteMany({ shortId });
};

// ─────────────────────────────────────────────────────────────
// AGGREGATION = a "pipeline": documents flow through STAGES, like a factory line.
//
//   all clicks
//     │  $match   → keep only this link's recent clicks          (like a filter)
//     │  $addFields → add a "day" field: "2026-12-14" in the USER's timezone
//     │  $match   → keep only days from `firstDay` onwards
//     │  $facet   → run 3 small pipelines on the SAME data at once:
//     │     perDay:    $group by date  → [{ _id: "2026-12-14", count: 5 }, ...]
//     │     devices:   $group by device → [{ _id: "mobile", count: 3 }, ...]
//     │     referrers: $group by site   → top 5, biggest first
//     ▼
//   ONE result: { perDay: [...], devices: [...], referrers: [...] }
//
// The counting happens INSIDE MongoDB. We never download thousands of
// clicks into Node just to count them: only the small totals come back.
// ─────────────────────────────────────────────────────────────
export const getClickAnalytics = async (shortId, since, firstDay, timezone) => {
  const [result] = await Click.aggregate([
    // Stage 1: rough filter (uses the compound index → fast)
    { $match: { shortId, clickedAt: { $gte: since } } },

    // Stage 2: turn each click's time into "YYYY-MM-DD" in the USER's timezone.
    // (A click at 1am in India is still "yesterday" in UTC, so this matters!)
    { $addFields: { day: { $dateToString: { format: "%Y-%m-%d", date: "$clickedAt", timezone } } } },

    // Stage 3: exact filter. "YYYY-MM-DD" text sorts like dates, so >= works.
    { $match: { day: { $gte: firstDay } } },

    // Stage 4: three groupings in one query
    {
      $facet: {
        perDay: [
          {
            $group: {
              _id: "$day",        // one group per day
              count: { $sum: 1 }, // +1 for every click in that group
            },
          },
          { $sort: { _id: 1 } }, // oldest day first
        ],
        devices: [{ $group: { _id: "$device", count: { $sum: 1 } } }],
        referrers: [
          { $group: { _id: "$referrer", count: { $sum: 1 } } },
          { $sort: { count: -1 } }, // biggest first
          { $limit: 5 },
        ],
      },
    },
  ]);
  return result; // { perDay, devices, referrers }
};
