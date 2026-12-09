import {
  createAndPublishReport,
  HttpError,
  listPublicReports,
  validatePublicListingsQuery,
  validateReportPayload,
} from '../services/report.service.js';

export async function getPublicReports(request, response, next) {
  try {
    const filters = validatePublicListingsQuery(request.query);
    const result = await listPublicReports({ filters });
    response.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

async function submitReport(reportType, request, response, next) {
  try {
    const userId = request.auth?.user?.id;
    if (!userId || !request.supabase) {
      throw new HttpError(401, 'A valid Supabase access token is required.');
    }

    const input = validateReportPayload(request.body, reportType);
    const report = await createAndPublishReport({
      supabase: request.supabase,
      userId,
      reportType,
      input,
    });

    const label = reportType === 'lost' ? 'Lost' : 'Found';
    response.status(201).json({
      message: `${label} item report submitted and published.`,
      report,
    });
  } catch (error) {
    next(error);
  }
}

export function createLostReport(request, response, next) {
  return submitReport('lost', request, response, next);
}

export function createFoundReport(request, response, next) {
  return submitReport('found', request, response, next);
}
