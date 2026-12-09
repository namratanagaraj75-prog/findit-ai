import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import app from '../app.js';
import { createCorsMiddleware, getAllowedCorsOrigins } from '../middleware/cors.js';
import {
  createAndPublishReport,
  HttpError,
  listPublicReports,
  validatePublicListingsQuery,
  validateReportPayload,
} from '../services/report.service.js';

function createValidPayload(overrides = {}) {
  return {
    title: 'Black Sony wireless headphones',
    category: 'Electronics',
    approxEventDate: '2026-12-08',
    coarseLocation: 'Downtown Transit Center',
    publicDescription: 'Matte black over-ear headphones in a grey zip pouch.',
    distinctiveDetails: 'Serial SN-4821-XK9, faint scratch on left earcup.',
    privateDescription: 'Includes a braided USB-C cable inside the side pocket.',
    exactLocationText: 'Platform 2 bench near south stairs',
    ...overrides,
  };
}

function createMockSupabase({
  draftId = '11111111-1111-4111-8111-111111111111',
  privateError = null,
  publishError = null,
} = {}) {
  const calls = [];
  let deletedDraft = false;

  const client = {
    from(table) {
      if (table === 'item_reports') {
        return {
          insert(row) {
            calls.push({ op: 'insert_item_reports', row });
            return {
              select(columns) {
                calls.push({ op: 'select_after_insert', columns });
                return {
                  single: async () => ({
                    data: {
                      id: draftId,
                      report_type: row.report_type,
                      title: row.title,
                      public_description: row.public_description,
                      category: row.category,
                      approx_event_date: row.approx_event_date,
                      coarse_location: row.coarse_location,
                      status: 'draft',
                      published_at: null,
                      created_at: '2026-12-09T10:00:00.000Z',
                    },
                    error: null,
                  }),
                };
              },
            };
          },
          select(columns) {
            calls.push({ op: 'select_published', columns });
            return {
              eq() {
                return {
                  single: async () => ({
                    data: {
                      id: draftId,
                      report_type: 'lost',
                      title: 'Black Sony wireless headphones',
                      public_description: 'Matte black over-ear headphones in a grey zip pouch.',
                      category: 'Electronics',
                      approx_event_date: '2026-12-08',
                      coarse_location: 'Downtown Transit Center',
                      status: 'open',
                      published_at: '2026-12-09T10:00:01.000Z',
                      created_at: '2026-12-09T10:00:00.000Z',
                    },
                    error: null,
                  }),
                };
              },
            };
          },
          delete() {
            return {
              eq() {
                return {
                  eq: async () => {
                    deletedDraft = true;
                    calls.push({ op: 'cleanup_draft' });
                    return { error: null };
                  },
                };
              },
            };
          },
        };
      }

      if (table === 'report_private_details') {
        return {
          insert: async (row) => {
            calls.push({ op: 'insert_private_details', row });
            return { error: privateError };
          },
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    },
    rpc: async (fnName, params) => {
      calls.push({ op: 'rpc', fnName, params });
      if (publishError) {
        return { data: null, error: publishError };
      }
      return { data: draftId, error: null };
    },
  };

  return { client, calls, wasDraftCleanedUp: () => deletedDraft };
}

test('validateReportPayload rejects owner_id and status spoofing', () => {
  assert.throws(
    () => validateReportPayload(createValidPayload({ owner_id: 'someone-else' }), 'lost'),
    (error) => error instanceof HttpError && error.statusCode === 400,
  );

  assert.throws(
    () => validateReportPayload(createValidPayload({ ownerId: 'someone-else' }), 'lost'),
    (error) => error instanceof HttpError && error.statusCode === 400,
  );

  assert.throws(
    () => validateReportPayload(createValidPayload({ status: 'open' }), 'found'),
    (error) => error instanceof HttpError && error.statusCode === 400,
  );
});

test('validateReportPayload rejects invalid dates, missing private details, and mismatched coordinates', () => {
  assert.throws(
    () => validateReportPayload(createValidPayload({ approxEventDate: '2026-02-30' }), 'lost'),
    (error) => error instanceof HttpError && error.statusCode === 400 && Boolean(error.fields?.approxEventDate),
  );

  assert.throws(
    () => validateReportPayload(createValidPayload({ approxEventDate: '2099-01-01' }), 'lost'),
    (error) => error instanceof HttpError && error.statusCode === 400 && Boolean(error.fields?.approxEventDate),
  );

  assert.throws(
    () => validateReportPayload(createValidPayload({ distinctiveDetails: '   ', privateDescription: '' }), 'lost'),
    (error) => error instanceof HttpError && error.statusCode === 400 && Boolean(error.fields?.distinctiveDetails),
  );

  assert.throws(
    () => validateReportPayload(createValidPayload({ exactLatitude: 40.7128 }), 'found'),
    (error) => error instanceof HttpError && error.statusCode === 400 && Boolean(error.fields?.exactCoordinates),
  );

  assert.throws(
    () => validateReportPayload(
      createValidPayload({
        publicDescription: 'Exact same text',
        distinctiveDetails: 'exact same text',
      }),
      'lost',
    ),
    (error) => error instanceof HttpError && error.statusCode === 400 && Boolean(error.fields?.publicDescription),
  );
});

test('createAndPublishReport inserts draft, saves private details, calls publish_report, and hides private fields', async () => {
  const { client, calls } = createMockSupabase();
  const input = validateReportPayload(createValidPayload(), 'lost');
  const verifiedUserId = '22222222-2222-4222-8222-222222222222';

  const result = await createAndPublishReport({
    supabase: client,
    userId: verifiedUserId,
    reportType: 'lost',
    input,
  });

  const draftInsert = calls.find((call) => call.op === 'insert_item_reports');
  assert.equal(draftInsert.row.owner_id, verifiedUserId);
  assert.equal(draftInsert.row.status, 'draft');
  assert.equal(draftInsert.row.report_type, 'lost');

  const selectAfterInsert = calls.find((call) => call.op === 'select_after_insert');
  assert.equal(selectAfterInsert.columns.includes('owner_id'), false);

  const privateInsert = calls.find((call) => call.op === 'insert_private_details');
  assert.equal(privateInsert.row.owner_id, verifiedUserId);
  assert.equal(privateInsert.row.distinctive_details, input.distinctiveDetails);
  assert.equal(privateInsert.row.exact_location_text, input.exactLocationText);

  const rpcCall = calls.find((call) => call.op === 'rpc');
  assert.equal(rpcCall.fnName, 'publish_report');
  assert.deepEqual(rpcCall.params, { p_report_id: '11111111-1111-4111-8111-111111111111' });

  assert.equal(result.status, 'open');
  assert.equal('owner_id' in result, false);
  assert.equal('ownerId' in result, false);
  assert.equal('distinctiveDetails' in result, false);
  assert.equal('privateDescription' in result, false);
  assert.equal('exactLocationText' in result, false);
});

test('createAndPublishReport cleans up draft when private details insert or publish fails', async () => {
  const privateFailureMock = createMockSupabase({
    privateError: { code: '23514', message: 'constraint error' },
  });
  const input = validateReportPayload(createValidPayload(), 'found');

  await assert.rejects(
    () => createAndPublishReport({
      supabase: privateFailureMock.client,
      userId: '22222222-2222-4222-8222-222222222222',
      reportType: 'found',
      input,
    }),
    (error) => error instanceof HttpError && error.statusCode === 400,
  );
  assert.equal(privateFailureMock.wasDraftCleanedUp(), true);

  const publishFailureMock = createMockSupabase({
    publishError: { code: '42501', message: 'Report cannot be published' },
  });

  await assert.rejects(
    () => createAndPublishReport({
      supabase: publishFailureMock.client,
      userId: '22222222-2222-4222-8222-222222222222',
      reportType: 'found',
      input,
    }),
    (error) => error instanceof HttpError && error.statusCode === 403,
  );
  assert.equal(publishFailureMock.wasDraftCleanedUp(), true);
});

test('POST /api/reports/lost and /api/reports/found require authentication', async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    for (const path of ['/api/reports/lost', '/api/reports/found']) {
      const response = await fetch(`http://127.0.0.1:${port}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createValidPayload()),
      });
      assert.equal(response.status, 401);
      const body = await response.json();
      assert.equal(body.error.message, 'A valid Supabase access token is required.');
    }
  } finally {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
});

function createMockListingsSupabase({ rows = [], totalCount = rows.length, error = null } = {}) {
  const recorded = {
    table: null,
    columns: null,
    selectOptions: null,
    eqs: [],
    orFilter: null,
    orders: [],
    range: null,
  };

  const builder = {
    select(columns, options) {
      recorded.columns = columns;
      recorded.selectOptions = options;
      return builder;
    },
    eq(column, value) {
      recorded.eqs.push([column, value]);
      return builder;
    },
    or(filter) {
      recorded.orFilter = filter;
      return builder;
    },
    order(column, options) {
      recorded.orders.push([column, options]);
      return builder;
    },
    range(from, to) {
      recorded.range = [from, to];
      return builder;
    },
    then(resolve, reject) {
      if (error && error.code === 'PGRST103' && recorded.selectOptions?.head) {
        return Promise.resolve({ data: null, count: totalCount, error: null }).then(resolve, reject);
      }
      if (error) {
        return Promise.resolve({ data: null, count: null, error }).then(resolve, reject);
      }
      return Promise.resolve({ data: rows, count: totalCount, error: null }).then(resolve, reject);
    },
  };

  const client = {
    from(table) {
      recorded.table = table;
      return builder;
    },
  };

  return { client, recorded };
}

test('validatePublicListingsQuery parses defaults and rejects invalid query params', () => {
  const defaults = validatePublicListingsQuery({});
  assert.deepEqual(defaults, {
    reportType: null,
    category: null,
    search: null,
    page: 1,
    limit: 12,
  });

  const parsed = validatePublicListingsQuery({
    reportType: 'FOUND',
    category: 'Electronics',
    search: '  blue headphones  ',
    page: '2',
    limit: '20',
  });
  assert.deepEqual(parsed, {
    reportType: 'found',
    category: 'Electronics',
    search: 'blue headphones',
    page: 2,
    limit: 20,
  });

  assert.throws(
    () => validatePublicListingsQuery({ reportType: 'stolen' }),
    (err) => err instanceof HttpError && err.statusCode === 400 && Boolean(err.fields?.reportType),
  );
  assert.throws(
    () => validatePublicListingsQuery({ page: '0' }),
    (err) => err instanceof HttpError && err.statusCode === 400 && Boolean(err.fields?.page),
  );
  assert.throws(
    () => validatePublicListingsQuery({ limit: '100' }),
    (err) => err instanceof HttpError && err.statusCode === 400 && Boolean(err.fields?.limit),
  );
});

test('listPublicReports queries public_item_listings view with filters, search escaping, pagination, and public DTO', async () => {
  const { client, recorded } = createMockListingsSupabase({
    totalCount: 15,
    rows: [
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        report_type: 'lost',
        title: 'Silver Keychain',
        public_description: 'Two keys on a brass ring',
        category: 'Personal items',
        approx_event_date: '2026-12-07',
        coarse_location: 'Central Library',
        status: 'open',
        created_at: '2026-12-08T12:00:00.000Z',
        owner_id: 'should-never-leak',
        private_description: 'should-never-leak',
      },
    ],
  });

  const filters = validatePublicListingsQuery({
    reportType: 'lost',
    category: 'Personal items',
    search: 'key, 100%_ring (brass)',
    page: '2',
    limit: '10',
  });

  const result = await listPublicReports({ supabase: client, filters });

  assert.equal(recorded.table, 'public_item_listings');
  assert.equal(recorded.columns.includes('owner_id'), false);
  assert.deepEqual(recorded.eqs, [
    ['report_type', 'lost'],
    ['category', 'Personal items'],
  ]);
  assert.equal(
    recorded.orFilter,
    'title.ilike."%key, 100\\%\\_ring (brass)%",public_description.ilike."%key, 100\\%\\_ring (brass)%"',
  );
  assert.deepEqual(recorded.range, [10, 19]);

  assert.equal(result.reports.length, 1);
  assert.equal('owner_id' in result.reports[0], false);
  assert.equal('private_description' in result.reports[0], false);
  assert.deepEqual(result.pagination, {
    page: 2,
    limit: 10,
    totalItems: 15,
    totalPages: 2,
    hasNextPage: false,
    hasPreviousPage: true,
  });
});

test('listPublicReports handles out-of-range page (PGRST103) gracefully', async () => {
  const { client } = createMockListingsSupabase({
    totalCount: 5,
    error: { code: 'PGRST103', message: 'Requested range not satisfiable' },
  });

  const filters = validatePublicListingsQuery({ page: '3', limit: '10' });
  const result = await listPublicReports({ supabase: client, filters });

  assert.deepEqual(result, {
    reports: [],
    pagination: {
      page: 3,
      limit: 10,
      totalItems: 5,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: true,
    },
  });
});

test('GET /api/reports is publicly accessible without authentication and validates query params', async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/reports?reportType=invalid`);
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(body.error.message, 'Report type must be either "lost" or "found".');
  } finally {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
});

test('GET /api/health returns 200 ok status for healthchecks', async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'findit-ai-api');
    assert.ok(['configured', 'missing'].includes(body.checks?.supabase));
  } finally {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
});

test('CORS middleware enforces allowed origins in production and handles preflight', async () => {
  const prodOrigins = getAllowedCorsOrigins({
    NODE_ENV: 'production',
    CORS_ALLOWED_ORIGINS: 'https://findit-ai.vercel.app/, https://custom.example.com',
  });
  assert.deepEqual([...prodOrigins], ['https://findit-ai.vercel.app', 'https://custom.example.com']);

  const emptyProdOrigins = getAllowedCorsOrigins({ NODE_ENV: 'production' });
  assert.equal(emptyProdOrigins.size, 0);

  const middleware = createCorsMiddleware({
    NODE_ENV: 'production',
    CORS_ALLOWED_ORIGINS: 'https://findit-ai.vercel.app',
  });

  const expressModule = await import('express');
  const testApp = expressModule.default();
  testApp.use(middleware);
  testApp.get('/ping', (_req, res) => res.json({ ok: true }));

  const server = http.createServer(testApp);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    const preflightAllowed = await fetch(`${baseUrl}/ping`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://findit-ai.vercel.app' },
    });
    assert.equal(preflightAllowed.status, 204);
    assert.equal(preflightAllowed.headers.get('access-control-allow-origin'), 'https://findit-ai.vercel.app');

    const getAllowed = await fetch(`${baseUrl}/ping`, {
      headers: { Origin: 'https://findit-ai.vercel.app' },
    });
    assert.equal(getAllowed.status, 200);
    assert.equal(getAllowed.headers.get('access-control-allow-origin'), 'https://findit-ai.vercel.app');

    const getBlocked = await fetch(`${baseUrl}/ping`, {
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(getBlocked.status, 403);
    assert.equal(getBlocked.headers.get('access-control-allow-origin'), null);

    const noOrigin = await fetch(`${baseUrl}/ping`);
    assert.equal(noOrigin.status, 200);
  } finally {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
});
