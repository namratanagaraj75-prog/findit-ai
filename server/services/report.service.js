import { createSupabaseClient } from '../config/supabase.js';

const REPORT_TYPES = new Set(['lost', 'found']);

const PUBLIC_REPORT_COLUMNS = [
  'id',
  'report_type',
  'title',
  'public_description',
  'category',
  'approx_event_date',
  'coarse_location',
  'status',
  'published_at',
  'created_at',
].join(', ');

const PUBLIC_LISTING_COLUMNS = [
  'id',
  'report_type',
  'title',
  'public_description',
  'category',
  'approx_event_date',
  'coarse_location',
  'status',
  'created_at',
].join(', ');

const DEFAULT_PAGE_LIMIT = 12;
const MAX_PAGE_LIMIT = 50;
const MAX_SEARCH_LENGTH = 120;

const LIMITS = {
  title: 120,
  publicDescription: 2000,
  category: 80,
  coarseLocation: 160,
  privateDescription: 2000,
  distinctiveDetails: 2000,
  exactLocationText: 500,
};

export class HttpError extends Error {
  constructor(statusCode, message, fields = null) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.fields = fields;
  }
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function pickField(body, camelKey, snakeKey) {
  if (hasOwn(body, camelKey)) return body[camelKey];
  if (snakeKey && hasOwn(body, snakeKey)) return body[snakeKey];
  return undefined;
}

function validateRequiredString(value, fieldName, label, maxLength, errors) {
  if (value === undefined || value === null) {
    errors[fieldName] = `${label} is required.`;
    return null;
  }

  if (typeof value !== 'string') {
    errors[fieldName] = `${label} must be text.`;
    return null;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    errors[fieldName] = `${label} is required.`;
    return null;
  }

  if (trimmed.length > maxLength) {
    errors[fieldName] = `${label} must be ${maxLength} characters or fewer.`;
    return null;
  }

  return trimmed;
}

function validateOptionalString(value, fieldName, label, maxLength, errors) {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== 'string') {
    errors[fieldName] = `${label} must be text.`;
    return null;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }

  if (trimmed.length > maxLength) {
    errors[fieldName] = `${label} must be ${maxLength} characters or fewer.`;
    return null;
  }

  return trimmed;
}

function validateEventDate(value, errors) {
  if (value === undefined || value === null || value === '') {
    errors.approxEventDate = 'Date is required.';
    return null;
  }

  if (typeof value !== 'string') {
    errors.approxEventDate = 'Date must be formatted as YYYY-MM-DD.';
    return null;
  }

  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    errors.approxEventDate = 'Date must be formatted as YYYY-MM-DD.';
    return null;
  }

  const [year, month, day] = trimmed.split('-').map(Number);
  if (year < 1900) {
    errors.approxEventDate = 'Date must be in or after 1900.';
    return null;
  }

  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year
    || parsed.getUTCMonth() !== month - 1
    || parsed.getUTCDate() !== day
  ) {
    errors.approxEventDate = 'Enter a valid calendar date.';
    return null;
  }

  // Allow up to UTC+14 so users in any timezone can submit today's date.
  const maxAllowedDate = new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (trimmed > maxAllowedDate) {
    errors.approxEventDate = 'Date cannot be in the future.';
    return null;
  }

  return trimmed;
}

function parseOptionalCoordinate(value) {
  if (value === undefined || value === null) return { present: false, value: null };
  if (typeof value === 'string' && value.trim() === '') return { present: false, value: null };
  if (typeof value === 'boolean') return { present: true, value: Number.NaN };

  const numeric = typeof value === 'number' ? value : Number(value);
  return { present: true, value: numeric };
}

function validateCoordinates(rawLatitude, rawLongitude, errors) {
  const lat = parseOptionalCoordinate(rawLatitude);
  const lng = parseOptionalCoordinate(rawLongitude);

  if (!lat.present && !lng.present) {
    return { exactLatitude: null, exactLongitude: null };
  }

  if (lat.present !== lng.present) {
    errors.exactCoordinates = 'Latitude and longitude must both be provided together.';
    return { exactLatitude: null, exactLongitude: null };
  }

  if (!Number.isFinite(lat.value) || lat.value < -90 || lat.value > 90) {
    errors.exactLatitude = 'Latitude must be a number between -90 and 90.';
  }

  if (!Number.isFinite(lng.value) || lng.value < -180 || lng.value > 180) {
    errors.exactLongitude = 'Longitude must be a number between -180 and 180.';
  }

  return {
    exactLatitude: Number(lat.value.toFixed(6)),
    exactLongitude: Number(lng.value.toFixed(6)),
  };
}

export function validateReportPayload(body, expectedReportType) {
  if (!REPORT_TYPES.has(expectedReportType)) {
    throw new HttpError(400, 'Invalid report type.');
  }

  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Request body must be a JSON object.');
  }

  if (hasOwn(body, 'owner_id') || hasOwn(body, 'ownerId')) {
    throw new HttpError(400, 'Ownership is derived from your authenticated session and cannot be provided.');
  }

  if (hasOwn(body, 'status') || hasOwn(body, 'published_at') || hasOwn(body, 'publishedAt')) {
    throw new HttpError(400, 'Report status and publication metadata cannot be provided by the client.');
  }

  const providedType = pickField(body, 'reportType', 'report_type');
  if (providedType !== undefined && providedType !== null && providedType !== expectedReportType) {
    throw new HttpError(400, `This endpoint only accepts ${expectedReportType} reports.`);
  }

  const errors = {};

  const title = validateRequiredString(
    pickField(body, 'title'),
    'title',
    'Item name',
    LIMITS.title,
    errors,
  );
  const category = validateRequiredString(
    pickField(body, 'category'),
    'category',
    'Category',
    LIMITS.category,
    errors,
  );
  const approxEventDate = validateEventDate(
    pickField(body, 'approxEventDate', 'approx_event_date'),
    errors,
  );
  const coarseLocation = validateRequiredString(
    pickField(body, 'coarseLocation', 'coarse_location'),
    'coarseLocation',
    'General area',
    LIMITS.coarseLocation,
    errors,
  );
  const publicDescription = validateRequiredString(
    pickField(body, 'publicDescription', 'public_description'),
    'publicDescription',
    'Public description',
    LIMITS.publicDescription,
    errors,
  );

  const distinctiveDetails = validateOptionalString(
    pickField(body, 'distinctiveDetails', 'distinctive_details'),
    'distinctiveDetails',
    'Distinctive ownership details',
    LIMITS.distinctiveDetails,
    errors,
  );
  const privateDescription = validateOptionalString(
    pickField(body, 'privateDescription', 'private_description'),
    'privateDescription',
    'Private verification notes',
    LIMITS.privateDescription,
    errors,
  );
  const exactLocationText = validateOptionalString(
    pickField(body, 'exactLocationText', 'exact_location_text'),
    'exactLocationText',
    'Exact location',
    LIMITS.exactLocationText,
    errors,
  );

  const { exactLatitude, exactLongitude } = validateCoordinates(
    pickField(body, 'exactLatitude', 'exact_latitude'),
    pickField(body, 'exactLongitude', 'exact_longitude'),
    errors,
  );

  if (!errors.distinctiveDetails && !errors.privateDescription && !distinctiveDetails && !privateDescription) {
    errors.distinctiveDetails = 'Provide private ownership or distinctive details so ownership can be verified separately.';
  }

  if (publicDescription) {
    const publicNormalized = publicDescription.toLowerCase();
    if (
      (distinctiveDetails && publicNormalized === distinctiveDetails.toLowerCase())
      || (privateDescription && publicNormalized === privateDescription.toLowerCase())
    ) {
      errors.publicDescription = 'Public description must not duplicate private ownership details.';
    }
  }

  if (Object.keys(errors).length > 0) {
    const firstMessage = Object.values(errors)[0];
    throw new HttpError(400, firstMessage, errors);
  }

  return {
    title,
    category,
    approxEventDate,
    coarseLocation,
    publicDescription,
    distinctiveDetails,
    privateDescription,
    exactLocationText,
    exactLatitude,
    exactLongitude,
  };
}

function mapSupabaseError(error, fallbackMessage) {
  if (!error) return new HttpError(500, fallbackMessage);

  const code = String(error.code ?? '');
  if (code === '23514' || code === '22001' || code === '22P02' || code === '22003') {
    return new HttpError(400, 'One or more report fields failed database validation.');
  }

  if (code === '42501') {
    return new HttpError(403, 'You do not have permission to perform this report operation.');
  }

  return new HttpError(502, fallbackMessage);
}

function toPublicReportDto(row) {
  return {
    id: row.id,
    reportType: row.report_type,
    title: row.title,
    publicDescription: row.public_description,
    category: row.category,
    approxEventDate: row.approx_event_date,
    coarseLocation: row.coarse_location,
    status: row.status,
    publishedAt: row.published_at ?? null,
    createdAt: row.created_at,
  };
}

function toPublicListingDto(row) {
  return {
    id: row.id,
    reportType: row.report_type,
    title: row.title,
    publicDescription: row.public_description,
    category: row.category,
    approxEventDate: row.approx_event_date,
    coarseLocation: row.coarse_location,
    status: row.status,
    createdAt: row.created_at,
  };
}

function parsePositiveIntegerQuery(rawValue, fieldName, label, { defaultValue, min, max }, errors) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return defaultValue;
  }

  const rawString = String(rawValue).trim();
  if (!/^\d+$/.test(rawString)) {
    errors[fieldName] = `${label} must be a positive integer.`;
    return defaultValue;
  }

  const parsed = Number.parseInt(rawString, 10);
  if (parsed < min || parsed > max) {
    errors[fieldName] = `${label} must be between ${min} and ${max}.`;
    return defaultValue;
  }

  return parsed;
}

export function validatePublicListingsQuery(query = {}) {
  if (query === null || typeof query !== 'object' || Array.isArray(query)) {
    throw new HttpError(400, 'Invalid query parameters.');
  }

  const errors = {};

  const rawReportType = pickField(query, 'reportType', 'report_type');
  let reportType = null;
  if (rawReportType !== undefined && rawReportType !== null && String(rawReportType).trim() !== '') {
    const normalizedType = String(rawReportType).trim().toLowerCase();
    if (!REPORT_TYPES.has(normalizedType)) {
      errors.reportType = 'Report type must be either "lost" or "found".';
    } else {
      reportType = normalizedType;
    }
  }

  const rawCategory = pickField(query, 'category');
  let category = null;
  if (rawCategory !== undefined && rawCategory !== null && String(rawCategory).trim() !== '') {
    const trimmedCategory = String(rawCategory).trim();
    if (trimmedCategory.length > LIMITS.category) {
      errors.category = `Category must be ${LIMITS.category} characters or fewer.`;
    } else {
      category = trimmedCategory;
    }
  }

  const rawSearch = pickField(query, 'search', 'q');
  let search = null;
  if (rawSearch !== undefined && rawSearch !== null && String(rawSearch).trim() !== '') {
    const trimmedSearch = String(rawSearch).trim();
    if (trimmedSearch.length > MAX_SEARCH_LENGTH) {
      errors.search = `Search query must be ${MAX_SEARCH_LENGTH} characters or fewer.`;
    } else {
      search = trimmedSearch;
    }
  }

  const page = parsePositiveIntegerQuery(
    pickField(query, 'page'),
    'page',
    'Page',
    { defaultValue: 1, min: 1, max: 10000 },
    errors,
  );

  const limit = parsePositiveIntegerQuery(
    pickField(query, 'limit', 'pageSize'),
    'limit',
    'Limit',
    { defaultValue: DEFAULT_PAGE_LIMIT, min: 1, max: MAX_PAGE_LIMIT },
    errors,
  );

  if (Object.keys(errors).length > 0) {
    const firstMessage = Object.values(errors)[0];
    throw new HttpError(400, firstMessage, errors);
  }

  return {
    reportType,
    category,
    search,
    page,
    limit,
  };
}

function buildPublicListingFilterQuery(supabase, { reportType, category, search }, selectOptions) {
  let query = supabase
    .from('public_item_listings')
    .select(PUBLIC_LISTING_COLUMNS, selectOptions);

  if (reportType) {
    query = query.eq('report_type', reportType);
  }

  if (category) {
    query = query.eq('category', category);
  }

  if (search) {
    const escapedLike = search.replace(/[\\%_]/g, '\\$&');
    const quotedPattern = `"${`%${escapedLike}%`.replace(/"/g, '\\"')}"`;
    query = query.or(`title.ilike.${quotedPattern},public_description.ilike.${quotedPattern}`);
  }

  return query;
}

function buildPaginationMeta(page, limit, totalItems) {
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
  return {
    page,
    limit,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1 && totalPages > 0,
  };
}

export async function listPublicReports({ supabase = createSupabaseClient(), filters }) {
  const { page, limit } = filters;
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  const { data, error, count } = await buildPublicListingFilterQuery(
    supabase,
    filters,
    { count: 'exact' },
  )
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, to);

  if (error) {
    if (error.code === 'PGRST103' && page > 1) {
      const { count: totalCount, error: countError } = await buildPublicListingFilterQuery(
        supabase,
        filters,
        { count: 'exact', head: true },
      );

      if (!countError) {
        return {
          reports: [],
          pagination: buildPaginationMeta(page, limit, totalCount ?? 0),
        };
      }
    }

    console.error('Failed to query public_item_listings:', error);
    throw mapSupabaseError(error, 'Unable to load public item reports right now. Please try again.');
  }

  const totalItems = typeof count === 'number' ? count : (data?.length ?? 0);
  return {
    reports: (data ?? []).map(toPublicListingDto),
    pagination: buildPaginationMeta(page, limit, totalItems),
  };
}

async function cleanupDraftReport(supabase, reportId) {
  try {
    await supabase
      .from('item_reports')
      .delete()
      .eq('id', reportId)
      .eq('status', 'draft');
  } catch (cleanupError) {
    console.error('Failed to clean up draft report after error:', cleanupError);
  }
}

export async function createAndPublishReport({ supabase, userId, reportType, input }) {
  if (!supabase || typeof userId !== 'string' || userId.trim().length === 0) {
    throw new HttpError(401, 'Authentication is required to submit a report.');
  }

  const { data: draftReport, error: draftError } = await supabase
    .from('item_reports')
    .insert({
      owner_id: userId,
      report_type: reportType,
      title: input.title,
      public_description: input.publicDescription,
      category: input.category,
      approx_event_date: input.approxEventDate,
      coarse_location: input.coarseLocation,
      status: 'draft',
    })
    .select(PUBLIC_REPORT_COLUMNS)
    .single();

  if (draftError || !draftReport) {
    console.error('Failed to insert draft report:', draftError);
    throw mapSupabaseError(draftError, 'Unable to save the report draft. Please try again.');
  }

  const { error: privateError } = await supabase
    .from('report_private_details')
    .insert({
      report_id: draftReport.id,
      owner_id: userId,
      private_description: input.privateDescription,
      distinctive_details: input.distinctiveDetails,
      exact_location_text: input.exactLocationText,
      exact_latitude: input.exactLatitude,
      exact_longitude: input.exactLongitude,
    });

  if (privateError) {
    console.error('Failed to insert private report details:', privateError);
    await cleanupDraftReport(supabase, draftReport.id);
    throw mapSupabaseError(privateError, 'Unable to save private ownership details. Please try again.');
  }

  const { data: publishedReportId, error: publishError } = await supabase
    .rpc('publish_report', { p_report_id: draftReport.id });

  if (publishError || !publishedReportId) {
    console.error('Failed to publish report:', publishError);
    await cleanupDraftReport(supabase, draftReport.id);
    throw mapSupabaseError(publishError, 'Unable to publish your report. Please try again.');
  }

  const { data: publishedReport, error: fetchError } = await supabase
    .from('item_reports')
    .select(PUBLIC_REPORT_COLUMNS)
    .eq('id', publishedReportId)
    .single();

  if (fetchError || !publishedReport) {
    console.error('Report published but failed to re-fetch public row:', fetchError);
    return toPublicReportDto({
      ...draftReport,
      id: publishedReportId,
      status: 'open',
    });
  }

  return toPublicReportDto(publishedReport);
}
