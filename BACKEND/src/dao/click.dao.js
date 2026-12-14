import Click from "../models/click.model.js";

export const saveClick = async (shortId, device, referrer) => {
  await Click.create({ shortId, device, referrer });
};

export const deleteClicksFor = async (shortId) => {
  await Click.deleteMany({ shortId });
};

// Click analytics for one link, done as an aggregation pipeline so MongoDB does
// the counting and we only get small totals back instead of every click.
//
// Stages:
//   1. $match on shortId and a rough date cutoff (uses the compound index)
//   2. $addFields a "day" string (YYYY-MM-DD) in the user's timezone
//   3. $match again on that day string for the exact cutoff
//   4. $facet to run three groupings over the same docs in one go:
//      clicks per day, clicks per device, and the top 5 referrers
//
// Result: { perDay, devices, referrers }
export const getClickAnalytics = async (shortId, since, firstDay, timezone) => {
  const [result] = await Click.aggregate([
    { $match: { shortId, clickedAt: { $gte: since } } },

    // Group by the user's local day, not UTC. A click at 1am in India is
    // still the previous day in UTC.
    { $addFields: { day: { $dateToString: { format: "%Y-%m-%d", date: "$clickedAt", timezone } } } },

    // YYYY-MM-DD strings sort the same as dates, so $gte works here
    { $match: { day: { $gte: firstDay } } },

    {
      $facet: {
        perDay: [
          {
            $group: {
              _id: "$day",
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } }, // oldest day first
        ],
        devices: [{ $group: { _id: "$device", count: { $sum: 1 } } }],
        referrers: [
          { $group: { _id: "$referrer", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 5 },
        ],
      },
    },
  ]);
  return result;
};
