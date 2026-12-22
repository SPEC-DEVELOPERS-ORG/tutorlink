const publicFields = [
  'picture',
  'fullName',
  'education',
  'category',
  'institution',
  'experienceYears',
  'gender',
  'subjects',
  'gradeLevels',
  'languages',
  'serviceAreas',
  'availability',
  'rates',
  'ratingAvg',
  'ratingCount',
];
const rateFields = ['amount', 'pricingUnit', 'currency'];
const availabilityFields = ['dayOfWeek', 'startTime', 'endTime'];

function pickFields(value, fields) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  return Object.fromEntries(
    fields
      .filter((field) => value[field] !== undefined)
      .map((field) => [field, value[field]]),
  );
}

function normalizeRateStage() {
  const input = '$publishedProfile.rates.amount';
  return {
    $addFields: {
      searchRateAmount: {
        $cond: [
          { $in: [{ $type: input }, ['int', 'long', 'double', 'decimal', 'string']] },
          { $convert: { input, to: 'double', onError: null, onNull: null } },
          null,
        ],
      },
    },
  };
}

function buildFilter(query) {
  const filter = {
    approvalStatus: 'Approved',
    'publishedProfile': { $type: 'object' },
  };
  if (query.subject) filter['publishedProfile.subjects'] = query.subject;
  if (query.gradeLevel) filter['publishedProfile.gradeLevels'] = query.gradeLevel;
  if (query.neighborhood) filter['publishedProfile.serviceAreas'] = query.neighborhood;
  if (query.language) filter['publishedProfile.languages'] = query.language;
  if (query.gender) filter['publishedProfile.gender'] = query.gender;
  if (query.minRate !== undefined || query.maxRate !== undefined) {
    filter.searchRateAmount = {
      ...(query.minRate !== undefined ? { $gte: query.minRate } : {}),
      ...(query.maxRate !== undefined ? { $lte: query.maxRate } : {}),
    };
  }
  if (query.dayOfWeek) {
    filter['publishedProfile.availability'] = {
      $elemMatch: {
        dayOfWeek: query.dayOfWeek,
        startTime: { $lte: query.startTime },
        endTime: { $gte: query.endTime },
      },
    };
  }
  return filter;
}

function sortStage(sort) {
  if (sort === 'lowestPrice') return { searchRateAmount: 1, _id: 1 };
  if (sort === 'highestPrice') return { searchRateAmount: -1, _id: 1 };
  if (sort === 'experience') return { 'publishedProfile.experienceYears': -1, _id: 1 };
  if (sort === 'rating') return { 'publishedProfile.ratingAvg': -1, 'publishedProfile.ratingCount': -1, _id: 1 };
  return { completedEngagements: -1, hasReviews: -1, 'publishedProfile.ratingAvg': -1, _id: 1 };
}

function profileDto(profile) {
  const publishedProfile = profile.publishedProfile ?? {};
  const data = { id: String(profile.userId), credentialStatus: profile.credentialStatus };
  for (const field of publicFields) {
    if (field === 'rates') {
      const rates = pickFields(publishedProfile.rates, rateFields);
      if (rates) {
        const amount = ['number', 'string'].includes(typeof rates.amount)
          ? Number(rates.amount)
          : Number.NaN;
        if (Number.isFinite(amount) && amount > 0) {
          data.rates = { ...rates, amount };
        }
      }
    } else if (field === 'availability') {
      if (Array.isArray(publishedProfile.availability)) {
        data.availability = publishedProfile.availability
          .map((window) => pickFields(window, availabilityFields))
          .filter(Boolean);
      }
    } else if (publishedProfile[field] !== undefined) {
      data[field] = publishedProfile[field];
    }
  }
  return data;
}

export default function createTutorSearchService({ TutorProfile }) {
  async function search(query) {
    const skip = (query.page - 1) * query.limit;
    const normalizeRate = query.minRate !== undefined || query.maxRate !== undefined || ['lowestPrice', 'highestPrice'].includes(query.sort);
    const defaultRankingStages = query.sort ? [] : [
      {
        $lookup: {
          from: 'tutoringRequests',
          let: { tutorUserId: '$userId' },
          pipeline: [
            { $match: { $expr: { $and: [{ $eq: ['$tutorId', '$$tutorUserId'] }, { $eq: ['$status', 'Completed'] }] } } },
            { $count: 'count' },
          ],
          as: 'engagementSummary',
        },
      },
      {
        $addFields: {
          completedEngagements: { $ifNull: [{ $arrayElemAt: ['$engagementSummary.count', 0] }, 0] },
          hasReviews: { $gt: ['$publishedProfile.ratingCount', 0] },
        },
      },
    ];
    const pipeline = [
      ...(normalizeRate ? [normalizeRateStage()] : []),
      { $match: buildFilter(query) },
      {
        $lookup: {
          from: 'users',
          let: { ownerId: '$userId' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$_id', '$$ownerId'] },
                    { $eq: ['$role', 'tutor'] },
                    { $eq: ['$status', 'active'] },
                  ],
                },
              },
            },
            { $project: { _id: 1 } },
          ],
          as: 'eligibleOwner',
        },
      },
      { $match: { 'eligibleOwner.0': { $exists: true } } },
      {
        $facet: {
          metadata: [{ $count: 'totalItems' }],
          data: [
            ...defaultRankingStages,
            { $sort: sortStage(query.sort) },
            { $skip: skip },
            { $limit: query.limit },
            { $project: { _id: 0, userId: 1, credentialStatus: 1, publishedProfile: 1 } },
          ],
        },
      },
    ];

    const [result = { metadata: [], data: [] }] = await TutorProfile.aggregate(pipeline).exec();
    const totalItems = result.metadata[0]?.totalItems ?? 0;
    return {
      data: result.data.map(profileDto),
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / query.limit),
      },
    };
  }

  return { search };
}

export { buildFilter, normalizeRateStage, sortStage };
