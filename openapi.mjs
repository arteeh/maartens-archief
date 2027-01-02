/**
 * Public read-only API discovery assets for Maartens Archief:
 *   - GET /api & /api/       (auth-independent public API discovery pointer: JSON or HTML)
 *   - GET /api/openapi.json  (OpenAPI 3.1.0 — public read-only endpoints ONLY)
 *   - GET /llms.txt          (concise guide for LLM agents & genealogy researchers)
 *   - GET /robots.txt        (welcoming crawler rules)
 *
 * SECURITY / PRIVACY INVARIANT:
 *   - Never document /api/auth/*, /api/admin/*, or any mutating methods (POST/PUT/PATCH/DELETE).
 *   - Use only generic historical/deceased examples; never hardcode living individuals or private info.
 */

export const DISCOVERY_LINK_HEADER = '</llms.txt>; rel="alternate"; type="text/plain", </api/openapi.json>; rel="service-desc"; type="application/json"';

export function prefersHtmlAccept(acceptHeader) {
  const raw = String(acceptHeader || '').trim();
  if (!raw) return false;
  let htmlQ = -1;
  let jsonQ = -1;
  for (const part of raw.split(',')) {
    const segs = part.trim().split(';').map((x) => x.trim()).filter(Boolean);
    if (!segs.length) continue;
    const type = segs[0].toLowerCase();
    if (type !== 'text/html' && type !== 'application/json') continue;
    let q = 1;
    for (let i = 1; i < segs.length; i++) {
      const m = /^q\s*=\s*([0-9.]+)$/i.exec(segs[i]);
      if (m) {
        const parsed = Number(m[1]);
        if (Number.isFinite(parsed)) q = Math.max(0, Math.min(1, parsed));
      }
    }
    if (type === 'text/html') htmlQ = Math.max(htmlQ, q);
    else if (type === 'application/json') jsonQ = Math.max(jsonQ, q);
  }
  return htmlQ > 0 && htmlQ >= jsonQ;
}

export function buildApiDirectoryJson() {
  return {
    name: 'Maartens Archief — Public Read-Only Genealogy API',
    description: 'Open public read-only REST API for historical genealogy data (deceased individuals and public archival records only, filtered server-side under EU GDPR / Dutch AVG).',
    llms_txt: '/llms.txt',
    openapi: '/api/openapi.json',
    endpoints: {
      tree: '/api/tree',
      version: '/api/version',
      person: '/api/persons/{id}',
      family: '/api/families/{id}',
      search: '/api/search?q=',
      connection: '/api/connection?ids=',
      health: '/api/health',
    },
  };
}

export function buildApiDirectoryHtml({ assetHash = '' } = {}) {
  const safeHash = /^[a-f0-9]{6,32}$/i.test(String(assetHash || '')) ? String(assetHash) : '';
  const cssHref = safeHash ? `/styles.css?v=${safeHash}` : '/styles.css';
  return `<!DOCTYPE html>
<html lang="nl" class="api-doc-page">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#f4f1ea" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#14171c" media="(prefers-color-scheme: dark)">
  <meta name="description" content="Maartens Archief — Publieke alleen-lezen genealogie-API (openbaar historisch familiearchief).">
  <title>Maartens Archief — Publieke API</title>
  <link rel="alternate" type="text/plain" href="/llms.txt" title="LLM &amp; API Guide">
  <link rel="service-desc" type="application/json" href="/api/openapi.json" title="OpenAPI 3.1 Specification">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 32 32%27%3E%3Crect width=%2732%27 height=%2732%27 rx=%278%27 fill=%27%232f6f6d%27/%3E%3Cg fill=%27white%27%3E%3Cpath d=%27M16 5.5L19.4 9.6L16 13.7L12.6 9.6Z%27/%3E%3Cpath d=%27M16 18.3L19.4 22.4L16 26.5L12.6 22.4Z%27/%3E%3Cpath d=%27M5.5 16L9.6 12.6L13.7 16L9.6 19.4Z%27/%3E%3Cpath d=%27M18.3 16L22.4 12.6L26.5 16L22.4 19.4Z%27/%3E%3C/g%3E%3C/svg%3E">
  <link rel="stylesheet" href="${cssHref}">
</head>
<body class="api-doc-page">
  <main class="api-doc-card">
    <header class="api-doc-header">
      <a href="/" class="api-doc-brand">Maartens Archief</a>
      <h1 class="api-doc-title">Publieke Genealogie-API</h1>
      <p class="api-doc-subtitle">Alleen-lezen openbare historische gegevens (conform AVG / GDPR)</p>
    </header>

    <p class="api-doc-lead">
      Deze publieke REST-API biedt rechtstreekse toegang tot overleden historische personen en openbare archiefbronnen uit Maartens Archief. Vraag dit eindpunt op met <code>Accept: application/json</code> voor de compacte JSON-index.
    </p>
    <p class="api-doc-note" lang="en">
      Public read-only genealogy API serving deceased historical individuals and public archival records only. Request with <code>Accept: application/json</code> (or omit <code>text/html</code>) for the JSON directory.
    </p>

    <section class="api-doc-section" aria-labelledby="api-docs-heading">
      <h2 id="api-docs-heading" class="api-doc-section-title">Documentatie &amp; Specificatie</h2>
      <ul class="api-doc-links">
        <li><a href="/llms.txt"><code>/llms.txt</code></a> <span>LLM- &amp; API-gids (plain text)</span></li>
        <li><a href="/api/openapi.json"><code>/api/openapi.json</code></a> <span>OpenAPI 3.1-specificatie (JSON)</span></li>
      </ul>
    </section>

    <section class="api-doc-section" aria-labelledby="api-examples-heading">
      <h2 id="api-examples-heading" class="api-doc-section-title">Publieke voorbeelden</h2>
      <ul class="api-doc-links">
        <li><a href="/api/tree"><code>/api/tree</code></a> <span>Volledige publieke stamboomgrafiek (JSON, gzip &amp; ETag)</span></li>
        <li><a href="/api/search?q=Brands"><code>/api/search?q=Brands</code></a> <span>Zoeken op historische familienaam</span></li>
        <li><a href="/api/persons/16"><code>/api/persons/16</code></a> <span>Historisch persoonsrecord</span></li>
        <li><a href="/api/connection?ids=16,17"><code>/api/connection?ids=16,17</code></a> <span>Verwantschapspad tussen twee historische personen</span></li>
      </ul>
    </section>

    <footer class="api-doc-footer">
      <a href="/" class="api-doc-back">&larr; Terug naar de interactieve stamboom</a>
    </footer>
  </main>
</body>
</html>
`;
}

export const ROBOTS_TXT = `# Maartens Archief — Public historical genealogy archive
# Automated crawling, genealogy research scripts, and LLM agents are welcome
# on public historical data. Please pace sustained bursts gently (progressive
# artificial throttling applies automatically on rapid bursts).
#
# Guide for LLM agents & researchers: /llms.txt
# Public read-only OpenAPI 3.1 schema: /api/openapi.json

User-agent: *
Allow: /
Disallow: /api/auth/
Disallow: /api/admin/
`;

export function buildLlmsTxt({ privacyContact = '' } = {}) {
  const contactLine = privacyContact && privacyContact.trim()
    ? privacyContact.trim()
    : 'See the site Privacy (AVG) modal for contact details regarding GDPR/AVG, corrections, or copyright requests.';

  return `# Maartens Archief

> Evidence-backed public historical genealogy archive (primarily Dutch historical lineages).
> Only deceased historical individuals and public archival records are exposed; all living
> persons and modern private records are strictly excluded server-side under EU GDPR / Dutch AVG.

## Machine-Readable API Specification

- Public API discovery pointer (JSON by default, HTML when \`Accept: text/html\`): /api
- OpenAPI 3.1.0 schema (public read-only endpoints only): /api/openapi.json

## Recommended Access Pattern for Agents & Bulk Research

**Start with \`GET /api/tree\`** rather than looping over \`/api/persons/{id}\` thousands of times:
- \`GET /api/tree\` returns the entire public historical graph (\`persons\`, \`families\`, \`children\`, \`stats\`, \`featured_roots\`, and \`version\`) in a **single cached, gzip-compressed JSON response**.
- Send \`Accept-Encoding: gzip\` and cache the returned \`ETag\` (\`If-None-Match\` returns \`304 Not Modified\` when unchanged).
- Poll \`GET /api/version\` to check if the public dataset revision has changed before re-fetching \`/api/tree\`.
- Fetch \`GET /api/persons/{id}\` selectively only when you need detailed per-person \`events\`, \`evidence\` citations, public \`remarks\`, or linked \`media\`.

## Key Public Read-Only Endpoints

- \`GET /api\` — Lightweight public API discovery index (returns compact JSON by default, or an HTML directory when \`Accept: text/html\` is requested).
- \`GET /api/tree\` — Full public graph (persons, families, children, stats, featured roots). Supports \`gzip\` and \`ETag\` / \`If-None-Match\` (\`304\`).
- \`GET /api/version\` — Lightweight opaque revision hash of the public dataset.
- \`GET /api/persons/{id}\` — Full public record for one deceased person (vital dates/places, events, public evidence citations, public remarks, public media, parents/spouses/children/siblings). Returns \`404\` for both non-existent and privacy-protected IDs.
- \`GET /api/families/{id}\` — Public family unit (partners, relation type, marriage/divorce dates & places, children).
- \`GET /api/search?q=<query>\` — Case-insensitive search across public names, nicknames, married names, and birth/death places (max 120 chars, up to 40 results).
- \`GET /api/connection?ids=<a>,<b>[,...]\` — Computes shortest relationship path, direct biological common ancestors (LCAs), and EN/NL kinship labels for 2–6 public person IDs strictly over the public graph.
- \`GET /api/media/{id}\` & \`GET /api/media/{id}/tags\` — Metadata and public person tags (including normalized face crop boxes) for a public media item.
- \`GET /api/media/{id}/crop?x=...&y=...&w=...&h=...&size=256\` — Cropped JPEG for a stored public face rectangle (\`size\` in \`96, 160, 256, 512\`).
- \`GET /api/persons/{id}/avatar?size=256\` — Primary portrait avatar for a public person.
- \`GET /media/{path}\` & \`GET /thumbs/{path}\` — Public archival media files and 160x160 thumbnails.
- \`GET /api/health\` — Simple \`{"ok":true}\` health check.

## Genealogy & Date Conventions

- **Birth surname always**: \`surname\` always holds the person's birth/maiden surname (*geboortenaam*). Married surnames appear in \`married_name\` or \`alt_names\`.
- **GEDCOM partial & approximate dates**: String date fields (\`birth_date\`, \`death_date\`, \`marriage_date\`, \`divorce_date\`, \`event_date\`, \`date_taken\`) use GEDCOM-style English month abbreviations and qualifiers alongside integer year fields (\`birth_year\`, \`death_year\`, \`marriage_year\`):
  - Exact: \`17 JUL 1888\`
  - Month + year or year only: \`JUL 1888\`, \`1888\`
  - Approximate / bounds / ranges: \`ABT 1802\`, \`BEF 1850\`, \`AFT 1910\`, \`BET 1820 AND 1825\`
- **Privacy (GDPR / AVG)**: Living individuals, anyone born within the last 100 years without a death record, undated individuals closely linked to living relatives, raw personal notes, email addresses, and oral/private evidence are omitted. Requesting a protected person ID returns an indistinguishable \`404 Not found\`.

## Crawling, Scraping & Rate-Limiting Policy

- Polite scraping, archival indexing, and LLM-assisted genealogy tree building on public historical data are **100% welcome**.
- Normal browsing bursts execute with **0 ms delay**. Sustained rapid bursts trigger **per-visitor progressive artificial slowdowns** (typically 100 ms–2,500 ms, indicated by \`X-Throttle-Delay-Ms\` and \`RateLimit-Policy\` response headers) while still returning \`200 OK\`.
- Avoid opening many parallel connections while throttled: concurrent delayed requests per visitor are capped, and exceeding concurrency or hard flood ceilings returns \`429 Too Many Requests\` with a \`Retry-After\` header.

## Privacy & Corrections Contact

${contactLine}
`;
}

export function buildOpenApiSpec({ baseUrl = '' } = {}) {
  const rateLimitHeaders = {
    'RateLimit-Policy': {
      description: 'Progressive throttle policy for public read endpoints (burst allowance per window and hard ceiling).',
      schema: { type: 'string', example: '60;w=60;comment="progressive-throttle;hard=360"' },
    },
    'X-Throttle-Delay-Ms': {
      description: 'Present only when a sustained burst triggered a polite progressive artificial slowdown (in milliseconds) before returning 200 OK.',
      schema: { type: 'integer', example: 250 },
    },
  };

  const tooManyRequestsResponse = {
    description: 'Too many concurrent throttled requests or hard flood ceiling exceeded. Reduce parallelism and wait Retry-After seconds.',
    headers: {
      'Retry-After': {
        description: 'Minimum number of seconds to wait before retrying.',
        schema: { type: 'integer', example: 2 },
      },
      'RateLimit-Policy': rateLimitHeaders['RateLimit-Policy'],
    },
    content: {
      'application/json': {
        schema: { $ref: '#/components/schemas/ErrorResponse' },
      },
    },
  };

  const notFoundResponse = {
    description: 'Resource does not exist or is privacy-protected under GDPR/AVG (intentionally indistinguishable 404).',
    content: {
      'application/json': {
        schema: { $ref: '#/components/schemas/ErrorResponse' },
      },
    },
  };

  const spec = {
    openapi: '3.1.0',
    info: {
      title: 'Maartens Archief — Public Read-Only Genealogy API',
      version: '1.0.0',
      summary: 'Public historical family tree, search, relationship path, and archival media API.',
      description: [
        'Open, read-only REST API for historical genealogy research, archival indexing, and LLM-assisted tree exploration.',
        '',
        '**Bulk access tip:** Fetch `GET /api/tree` once (cached, supports `Accept-Encoding: gzip` and `ETag` / `If-None-Match` `304`) to obtain the complete public historical graph instead of iterating over `/api/persons/{id}`.',
        '',
        '**Privacy (EU GDPR / Dutch AVG):** Only deceased historical individuals and public archival records are served. Living individuals, individuals born within the last 100 years without a death record, undated individuals closely linked to living relatives, raw personal notes, email addresses, and oral/private evidence are strictly omitted server-side. Protected IDs return the exact same `404` as non-existent IDs.',
        '',
        '**GEDCOM Date Formats:** Date strings (`birth_date`, `death_date`, `marriage_date`, `divorce_date`, `event_date`, `date_taken`) follow GEDCOM-style partial/approximate conventions: exact (`17 JUL 1888`), month/year (`JUL 1888`), year-only (`1888`), approximate (`ABT 1802`), bounds (`BEF 1850`, `AFT 1910`), or ranges (`BET 1820 AND 1825`), paired with nullable integer year fields.',
        '',
        '**Progressive Throttling:** Scraping and LLM agents are welcome. Normal browsing runs at 0 ms delay; sustained rapid bursts receive smooth per-visitor artificial slowdowns (`X-Throttle-Delay-Ms`, `RateLimit-Policy`) while still returning `200 OK`. Excessive parallel throttled requests or flood ceilings return `429 Too Many Requests` with `Retry-After`.',
      ].join('\n'),
    },
    ...(baseUrl ? { servers: [{ url: baseUrl, description: 'Current host' }] } : {}),
    tags: [
      { name: 'Tree', description: 'Bulk public genealogy graph, revision polling, and health.' },
      { name: 'Genealogy', description: 'Individual persons, families, search, and kinship connection paths.' },
      { name: 'Media', description: 'Public archival photos, face tags, stored crops, avatars, and thumbnails.' },
    ],
    paths: {
      '/api': {
        get: {
          tags: ['Tree'],
          operationId: 'getApiDirectory',
          summary: 'Public read-only API discovery index',
          description: 'Lightweight, auth-independent discovery pointer for the public read-only API. Returns a compact JSON directory by default, or a minimal HTML directory page when `Accept: text/html` is preferred.',
          responses: {
            '200': {
              description: 'Public API discovery directory (JSON or HTML depending on `Accept`).',
              headers: {
                Link: {
                  description: 'Discovery links to `/llms.txt` and `/api/openapi.json`.',
                  schema: { type: 'string', example: DISCOVERY_LINK_HEADER },
                },
                Vary: {
                  description: 'Response varies by Accept header.',
                  schema: { type: 'string', example: 'Accept' },
                },
                ...rateLimitHeaders,
              },
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ApiDirectoryResponse' },
                },
                'text/html': {
                  schema: { type: 'string' },
                },
              },
            },
            '429': tooManyRequestsResponse,
          },
        },
      },
      '/api/health': {
        get: {
          tags: ['Tree'],
          operationId: 'getHealth',
          summary: 'Service health check',
          responses: {
            '200': {
              description: 'Service is healthy.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['ok'],
                    properties: { ok: { type: 'boolean', const: true } },
                  },
                  example: { ok: true },
                },
              },
            },
          },
        },
      },
      '/api/version': {
        get: {
          tags: ['Tree'],
          operationId: 'getVersion',
          summary: 'Get opaque public dataset revision token',
          description: 'Lightweight revision hash covering only public historical data. Poll this before re-fetching `/api/tree`.',
          responses: {
            '200': {
              description: 'Current public dataset version token.',
              headers: rateLimitHeaders,
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/VersionResponse' },
                },
              },
            },
            '429': tooManyRequestsResponse,
          },
        },
      },
      '/api/tree': {
        get: {
          tags: ['Tree'],
          operationId: 'getTree',
          summary: 'Fetch the complete public historical family tree graph',
          description: 'Returns all public deceased persons, redacted public families, parent–child links, summary stats, and featured roots in one cached response. Supports `Accept-Encoding: gzip` and conditional requests via `ETag` / `If-None-Match`.',
          parameters: [
            {
              name: 'If-None-Match',
              in: 'header',
              required: false,
              description: 'Weak ETag from a previous `/api/tree` response to receive `304 Not Modified` when unchanged.',
              schema: { type: 'string', example: 'W/"tree-a1b2c3d4e5f60718"' },
            },
          ],
          responses: {
            '200': {
              description: 'Full public historical tree graph (gzip-compressed when `Accept-Encoding: gzip` is sent).',
              headers: {
                ETag: {
                  description: 'Weak ETag for the current public revision.',
                  schema: { type: 'string', example: 'W/"tree-a1b2c3d4e5f60718"' },
                },
                Vary: {
                  description: 'Response varies by Accept-Encoding, Cookie, and Authorization.',
                  schema: { type: 'string', example: 'Accept-Encoding, Cookie, Authorization' },
                },
                ...rateLimitHeaders,
              },
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/TreeResponse' },
                },
              },
            },
            '304': {
              description: 'Not Modified — public tree matches the provided `If-None-Match` ETag.',
              headers: {
                ETag: { schema: { type: 'string' } },
                ...rateLimitHeaders,
              },
            },
            '429': tooManyRequestsResponse,
          },
        },
      },
      '/api/search': {
        get: {
          tags: ['Genealogy'],
          operationId: 'searchPersons',
          summary: 'Search public historical persons by name or place',
          description: 'Case-insensitive substring search across given name, birth surname, married name, nickname, alternate names, and birth/death places. Protected/living persons are filtered out before the 40-result limit.',
          parameters: [
            {
              name: 'q',
              in: 'query',
              required: true,
              description: 'Search text (1–120 characters).',
              schema: { type: 'string', minLength: 1, maxLength: 120, example: 'Bakker' },
            },
          ],
          responses: {
            '200': {
              description: 'Up to 40 matching public persons.',
              headers: rateLimitHeaders,
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/SearchResponse' },
                },
              },
            },
            '400': {
              description: 'Invalid query (e.g., exceeds 120 characters).',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
            },
            '429': tooManyRequestsResponse,
          },
        },
      },
      '/api/connection': {
        get: {
          tags: ['Genealogy'],
          operationId: 'getConnection',
          summary: 'Compute shortest relationship path and shared biological ancestors',
          description: 'Analyzes relationships between 2 and 6 unique public person IDs strictly over the public historical graph (never traverses hidden/living individuals). Returns shortest path, lowest common biological ancestors (LCAs), EN/NL kinship labels, and a highlight subgraph.',
          parameters: [
            {
              name: 'ids',
              in: 'query',
              required: true,
              description: 'Comma-separated list of 2 to 6 unique positive integer person IDs.',
              schema: { type: 'string', example: '101,102' },
            },
          ],
          responses: {
            '200': {
              description: 'Connection path and blood-ancestor analysis.',
              headers: rateLimitHeaders,
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ConnectionResponse' },
                },
              },
            },
            '400': {
              description: 'Invalid or out-of-range `ids` parameter.',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
            },
            '404': notFoundResponse,
            '429': tooManyRequestsResponse,
          },
        },
      },
      '/api/persons/{id}': {
        get: {
          tags: ['Genealogy'],
          operationId: 'getPerson',
          summary: 'Get full public detail for one historical person',
          description: 'Returns vital facts, events, public evidence citations, public remarks, public media links, and visible parents, siblings, spouses, and children. Under GDPR/AVG, raw `notes`, `email`, `geni_url`, and `geni_id` are blanked in public mode.',
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              description: 'Positive integer person ID.',
              schema: { type: 'integer', minimum: 1, example: 101 },
            },
          ],
          responses: {
            '200': {
              description: 'Public person detail.',
              headers: rateLimitHeaders,
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/PersonDetailResponse' },
                },
              },
            },
            '404': notFoundResponse,
            '429': tooManyRequestsResponse,
          },
        },
      },
      '/api/families/{id}': {
        get: {
          tags: ['Genealogy'],
          operationId: 'getFamily',
          summary: 'Get public detail for one family unit',
          description: 'Returns partners, marriage/divorce dates and places, and children, redacted to exclude any privacy-protected partner or child.',
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              description: 'Positive integer family ID.',
              schema: { type: 'integer', minimum: 1, example: 50 },
            },
          ],
          responses: {
            '200': {
              description: 'Public family detail.',
              headers: rateLimitHeaders,
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/FamilyDetailResponse' },
                },
              },
            },
            '404': notFoundResponse,
            '429': tooManyRequestsResponse,
          },
        },
      },
      '/api/media/{id}': {
        get: {
          tags: ['Media'],
          operationId: 'getMedia',
          summary: 'Get metadata for one public archival media item',
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              description: 'Positive integer media ID.',
              schema: { type: 'integer', minimum: 1, example: 25 },
            },
          ],
          responses: {
            '200': {
              description: 'Public media metadata and visible tagged persons.',
              headers: rateLimitHeaders,
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/MediaDetailResponse' },
                },
              },
            },
            '404': notFoundResponse,
            '429': tooManyRequestsResponse,
          },
        },
      },
      '/api/media/{id}/tags': {
        get: {
          tags: ['Media'],
          operationId: 'getMediaTags',
          summary: 'List public person tags and face-crop boxes on a media item',
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              description: 'Positive integer media ID.',
              schema: { type: 'integer', minimum: 1, example: 25 },
            },
          ],
          responses: {
            '200': {
              description: 'Public tagged persons on this media item.',
              headers: rateLimitHeaders,
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/MediaTagsResponse' },
                },
              },
            },
            '404': notFoundResponse,
            '429': tooManyRequestsResponse,
          },
        },
      },
      '/api/media/{id}/crop': {
        get: {
          tags: ['Media'],
          operationId: 'getMediaCrop',
          summary: 'Fetch a rendered square JPEG crop for a stored public face rectangle',
          description: 'Serves a cached, metadata-stripped square JPEG crop. In public mode, `(x, y, w, h)` must match a stored public `person_media` crop box (arbitrary coordinates return `403`). Supports `ETag` / `If-None-Match`.',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'integer', minimum: 1, example: 25 } },
            { name: 'x', in: 'query', required: true, description: 'Normalized left coordinate (0..1).', schema: { type: 'number', minimum: 0, maximum: 1, example: 0.25 } },
            { name: 'y', in: 'query', required: true, description: 'Normalized top coordinate (0..1).', schema: { type: 'number', minimum: 0, maximum: 1, example: 0.15 } },
            { name: 'w', in: 'query', required: true, description: 'Normalized crop width (0.005..1).', schema: { type: 'number', minimum: 0.005, maximum: 1, example: 0.3 } },
            { name: 'h', in: 'query', required: true, description: 'Normalized crop height (0.005..1).', schema: { type: 'number', minimum: 0.005, maximum: 1, example: 0.3 } },
            { name: 'size', in: 'query', required: false, description: 'Output square pixel dimension.', schema: { type: 'integer', enum: [96, 160, 256, 512], default: 256 } },
          ],
          responses: {
            '200': {
              description: 'Cropped JPEG image.',
              headers: { ETag: { schema: { type: 'string' } }, ...rateLimitHeaders },
              content: { 'image/jpeg': { schema: { type: 'string', format: 'binary' } } },
            },
            '304': { description: 'Not Modified.' },
            '400': { description: 'Invalid coordinates, size, or non-image media.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            '403': { description: 'Custom/unregistered crop coordinates are not allowed in public mode.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            '404': notFoundResponse,
            '429': tooManyRequestsResponse,
          },
        },
      },
      '/api/persons/{id}/avatar': {
        get: {
          tags: ['Media'],
          operationId: 'getPersonAvatar',
          summary: 'Fetch primary portrait avatar for a public person',
          description: 'Serves the person’s cropped primary portrait (when a face crop is stored) or square thumbnail. Supports `ETag` / `If-None-Match`.',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'integer', minimum: 1, example: 101 } },
            { name: 'size', in: 'query', required: false, schema: { type: 'integer', enum: [96, 160, 256, 512], default: 256 } },
          ],
          responses: {
            '200': {
              description: 'Avatar image.',
              headers: { ETag: { schema: { type: 'string' } }, ...rateLimitHeaders },
              content: { 'image/jpeg': { schema: { type: 'string', format: 'binary' } } },
            },
            '304': { description: 'Not Modified.' },
            '400': { description: 'Invalid size parameter.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            '404': notFoundResponse,
            '429': tooManyRequestsResponse,
          },
        },
      },
      '/media/{path}': {
        get: {
          tags: ['Media'],
          operationId: 'getPublicMediaFile',
          summary: 'Download a public archival media file',
          description: 'Serves an authorized public image or PDF file referenced by `photo_url` / `url`. Non-public or unknown paths return `404`. Supports `ETag` / `If-None-Match`.',
          parameters: [
            { name: 'path', in: 'path', required: true, description: 'Relative media path from a public API response.', schema: { type: 'string', example: 'photos/historical_portrait.jpg' } },
          ],
          responses: {
            '200': {
              description: 'Media binary file.',
              headers: { ETag: { schema: { type: 'string' } }, ...rateLimitHeaders },
              content: {
                'image/jpeg': { schema: { type: 'string', format: 'binary' } },
                'image/png': { schema: { type: 'string', format: 'binary' } },
                'image/webp': { schema: { type: 'string', format: 'binary' } },
                'application/pdf': { schema: { type: 'string', format: 'binary' } },
              },
            },
            '304': { description: 'Not Modified.' },
            '404': { description: 'Media file not found or not public.' },
            '429': tooManyRequestsResponse,
          },
        },
      },
      '/thumbs/{path}': {
        get: {
          tags: ['Media'],
          operationId: 'getPublicThumbFile',
          summary: 'Download a 160×160 public thumbnail image',
          description: 'Serves an authorized public thumbnail referenced by `thumb_url`. Non-public or unknown paths return `404`. Supports `ETag` / `If-None-Match`.',
          parameters: [
            { name: 'path', in: 'path', required: true, description: 'Relative thumbnail path from a public API response.', schema: { type: 'string', example: 'photos/historical_portrait.jpg' } },
          ],
          responses: {
            '200': {
              description: 'Thumbnail image.',
              headers: { ETag: { schema: { type: 'string' } }, ...rateLimitHeaders },
              content: {
                'image/jpeg': { schema: { type: 'string', format: 'binary' } },
              },
            },
            '304': { description: 'Not Modified.' },
            '404': { description: 'Thumbnail not found or not public.' },
            '429': tooManyRequestsResponse,
          },
        },
      },
    },
    components: {
      schemas: {
        ApiDirectoryResponse: {
          type: 'object',
          required: ['name', 'description', 'llms_txt', 'openapi', 'endpoints'],
          properties: {
            name: { type: 'string', example: 'Maartens Archief — Public Read-Only Genealogy API' },
            description: { type: 'string' },
            llms_txt: { type: 'string', example: '/llms.txt' },
            openapi: { type: 'string', example: '/api/openapi.json' },
            endpoints: {
              type: 'object',
              additionalProperties: { type: 'string' },
              example: {
                tree: '/api/tree',
                version: '/api/version',
                person: '/api/persons/{id}',
                family: '/api/families/{id}',
                search: '/api/search?q=',
                connection: '/api/connection?ids=',
                health: '/api/health',
              },
            },
          },
        },
        GedcomDate: {
          type: 'string',
          description: 'GEDCOM-style partial or approximate date string (`DD MON YYYY`, `MON YYYY`, `YYYY`, `ABT YYYY`, `BEF YYYY`, `AFT YYYY`, `BET YYYY AND YYYY`), or empty string if unknown.',
          examples: ['17 JUL 1888', 'ABT 1802', 'BET 1820 AND 1825', ''],
        },
        ErrorResponse: {
          type: 'object',
          required: ['error'],
          properties: {
            error: { type: 'string', example: 'Not found' },
            code: { type: 'string' },
          },
        },
        VersionResponse: {
          type: 'object',
          required: ['version'],
          properties: {
            version: { type: 'string', example: 'a1b2c3d4e5f60718' },
          },
        },
        TreePerson: {
          type: 'object',
          required: ['id', 'display_name', 'sex', 'is_living'],
          properties: {
            id: { type: 'integer', example: 101 },
            given_name: { type: 'string', example: 'Jan Hendriksz' },
            surname: { type: 'string', description: 'Always birth/maiden surname.', example: 'Bakker' },
            married_name: { type: 'string', example: '' },
            nickname: { type: 'string', example: '' },
            suffix: { type: 'string', example: '' },
            display_name: { type: 'string', example: 'Jan Hendriksz Bakker' },
            sex: { type: 'string', enum: ['M', 'F', 'X', 'U'], example: 'M' },
            is_living: { type: 'boolean', const: false, description: 'Always `false` in public mode.' },
            birth_date: { $ref: '#/components/schemas/GedcomDate' },
            birth_year: { type: ['integer', 'null'], example: 1842 },
            birth_place: { type: 'string', example: 'Urk, Nederland' },
            death_date: { $ref: '#/components/schemas/GedcomDate' },
            death_year: { type: ['integer', 'null'], example: 1918 },
            death_place: { type: 'string', example: 'Urk, Nederland' },
            occupation: { type: 'string', example: 'Visser' },
            primary_media_id: { type: ['integer', 'null'], example: 25 },
            crop_x: { type: ['number', 'null'] },
            crop_y: { type: ['number', 'null'] },
            crop_w: { type: ['number', 'null'] },
            crop_h: { type: ['number', 'null'] },
            thumb_url: { type: ['string', 'null'], example: '/thumbs/photos/historical_portrait.jpg' },
            photo_url: { type: ['string', 'null'], example: '/media/photos/historical_portrait.jpg' },
            media_count: { type: 'integer', example: 2 },
            evidence_count: { type: 'integer', example: 4 },
            remarks_count: { type: 'integer', example: 1 },
            alt_names: { type: 'array', items: { type: 'string' } },
          },
        },
        TreeFamily: {
          type: 'object',
          required: ['id', 'relation_type'],
          properties: {
            id: { type: 'integer', example: 50 },
            partner1_id: { type: ['integer', 'null'], example: 101 },
            partner2_id: { type: ['integer', 'null'], example: 102 },
            relation_type: { type: 'string', enum: ['married', 'partner', 'divorced', 'unknown'], example: 'married' },
            marriage_date: { $ref: '#/components/schemas/GedcomDate' },
            marriage_year: { type: ['integer', 'null'], example: 1868 },
            marriage_place: { type: 'string', example: 'Urk, Nederland' },
            divorce_date: { $ref: '#/components/schemas/GedcomDate' },
            divorce_year: { type: ['integer', 'null'], example: null },
          },
        },
        TreeChildLink: {
          type: 'object',
          required: ['family_id', 'child_id', 'relationship'],
          properties: {
            family_id: { type: 'integer', example: 50 },
            child_id: { type: 'integer', example: 103 },
            relationship: { type: 'string', enum: ['biological', 'adopted', 'foster', 'step', 'unknown'], example: 'biological' },
            sort_order: { type: 'integer', example: 0 },
          },
        },
        TreeResponse: {
          type: 'object',
          required: ['version', 'stats', 'root_person_id', 'featured_roots', 'persons', 'families', 'children'],
          properties: {
            version: { type: 'string', example: 'a1b2c3d4e5f60718' },
            stats: {
              type: 'object',
              properties: {
                persons: { type: 'integer' },
                families: { type: 'integer' },
                media: { type: 'integer' },
                evidence: { type: 'integer' },
                remarks: { type: 'integer' },
              },
            },
            root_person_id: { type: ['integer', 'null'], example: 101 },
            featured_roots: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'integer' },
                  display_name: { type: 'string' },
                  birth_year: { type: ['integer', 'null'] },
                  death_year: { type: ['integer', 'null'] },
                },
              },
            },
            persons: { type: 'array', items: { $ref: '#/components/schemas/TreePerson' } },
            families: { type: 'array', items: { $ref: '#/components/schemas/TreeFamily' } },
            children: { type: 'array', items: { $ref: '#/components/schemas/TreeChildLink' } },
          },
        },
        SearchResponse: {
          type: 'object',
          required: ['results'],
          properties: {
            results: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'integer', example: 101 },
                  given_name: { type: 'string', example: 'Jan Hendriksz' },
                  surname: { type: 'string', example: 'Bakker' },
                  married_name: { type: 'string', example: '' },
                  nickname: { type: 'string', example: '' },
                  display_name: { type: 'string', example: 'Jan Hendriksz Bakker' },
                  sex: { type: 'string', enum: ['M', 'F', 'X', 'U'] },
                  birth_year: { type: ['integer', 'null'], example: 1842 },
                  death_year: { type: ['integer', 'null'], example: 1918 },
                  birth_place: { type: 'string', example: 'Urk, Nederland' },
                  death_place: { type: 'string', example: 'Urk, Nederland' },
                },
              },
            },
          },
        },
        MiniPerson: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            display_name: { type: 'string' },
            sex: { type: 'string', enum: ['M', 'F', 'X', 'U'] },
            is_living: { type: 'boolean', const: false },
            birth_year: { type: ['integer', 'null'] },
            death_year: { type: ['integer', 'null'] },
            thumb_url: { type: ['string', 'null'] },
          },
        },
        PersonDetailResponse: {
          type: 'object',
          required: ['person', 'alt_names', 'events', 'parents', 'siblings', 'spouses', 'media', 'evidence', 'remarks'],
          properties: {
            person: {
              allOf: [
                { $ref: '#/components/schemas/TreePerson' },
                {
                  type: 'object',
                  properties: {
                    burial_date: { $ref: '#/components/schemas/GedcomDate' },
                    burial_place: { type: 'string' },
                    notes: { type: 'string', description: 'Always empty string in public mode.' },
                    email: { type: 'string', description: 'Always empty string in public mode.' },
                    geni_id: { type: 'string', description: 'Always empty string in public mode.' },
                    geni_url: { type: 'string', description: 'Always empty string in public mode.' },
                  },
                },
              ],
            },
            alt_names: { type: 'array', items: { type: 'object' } },
            events: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'integer' },
                  event_type: { type: 'string', example: 'baptism' },
                  event_date: { $ref: '#/components/schemas/GedcomDate' },
                  event_year: { type: ['integer', 'null'] },
                  event_place: { type: 'string' },
                  description: { type: 'string' },
                },
              },
            },
            parents: { type: 'array', items: { type: 'object' } },
            siblings: { type: 'array', items: { $ref: '#/components/schemas/MiniPerson' } },
            spouses: { type: 'array', items: { type: 'object' } },
            media: { type: 'array', items: { type: 'object' } },
            evidence: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'integer' },
                  title: { type: 'string' },
                  source_type: { type: 'string' },
                  repository: { type: 'string' },
                  citation: { type: 'string' },
                  url: { type: 'string' },
                  date_recorded: { $ref: '#/components/schemas/GedcomDate' },
                },
              },
            },
            remarks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'integer' },
                  title: { type: 'string' },
                  body: { type: 'string' },
                  category: { type: 'string', enum: ['story', 'remark', 'bio', 'source_note'] },
                  source_label: { type: 'string' },
                  source_url: { type: 'string' },
                },
              },
            },
          },
        },
        FamilyDetailResponse: {
          type: 'object',
          required: ['id', 'relation_type', 'children'],
          properties: {
            id: { type: 'integer', example: 50 },
            family_id: { type: 'integer', example: 50 },
            partner1_id: { type: ['integer', 'null'] },
            partner2_id: { type: ['integer', 'null'] },
            partner1: { anyOf: [{ $ref: '#/components/schemas/MiniPerson' }, { type: 'null' }] },
            partner2: { anyOf: [{ $ref: '#/components/schemas/MiniPerson' }, { type: 'null' }] },
            relation_type: { type: 'string', enum: ['married', 'partner', 'divorced', 'unknown'] },
            marriage_date: { $ref: '#/components/schemas/GedcomDate' },
            marriage_year: { type: ['integer', 'null'] },
            marriage_place: { type: 'string' },
            divorce_date: { $ref: '#/components/schemas/GedcomDate' },
            divorce_year: { type: ['integer', 'null'] },
            notes: { type: 'string', description: 'Always empty string in public mode.' },
            children: { type: 'array', items: { type: 'object' } },
          },
        },
        MediaTag: {
          type: 'object',
          properties: {
            person_id: { type: 'integer' },
            display_name: { type: 'string' },
            sex: { type: 'string' },
            role: { type: 'string' },
            caption: { type: 'string' },
            crop_x: { type: ['number', 'null'] },
            crop_y: { type: ['number', 'null'] },
            crop_w: { type: ['number', 'null'] },
            crop_h: { type: ['number', 'null'] },
          },
        },
        MediaDetailResponse: {
          type: 'object',
          required: ['id', 'media_type', 'url'],
          properties: {
            id: { type: 'integer', example: 25 },
            file_path: { type: 'string' },
            thumb_path: { type: 'string' },
            media_type: { type: 'string', enum: ['photo', 'document', 'certificate', 'grave', 'other'] },
            mime_type: { type: 'string', example: 'image/jpeg' },
            title: { type: 'string' },
            caption: { type: 'string' },
            date_taken: { $ref: '#/components/schemas/GedcomDate' },
            place: { type: 'string' },
            source_url: { type: 'string' },
            width: { type: ['integer', 'null'] },
            height: { type: ['integer', 'null'] },
            file_size: { type: ['integer', 'null'] },
            url: { type: 'string', example: '/media/photos/historical_portrait.jpg' },
            thumb_url: { type: ['string', 'null'], example: '/thumbs/photos/historical_portrait.jpg' },
            tagged_persons: { type: 'array', items: { $ref: '#/components/schemas/MediaTag' } },
            evidence_count: { type: 'integer' },
          },
        },
        MediaTagsResponse: {
          type: 'object',
          required: ['media_id', 'tagged_persons'],
          properties: {
            media_id: { type: 'integer', example: 25 },
            tagged_persons: { type: 'array', items: { $ref: '#/components/schemas/MediaTag' } },
          },
        },
        LocalizedLabel: {
          type: 'object',
          required: ['en', 'nl'],
          properties: {
            en: { type: 'string', example: '3rd cousins' },
            nl: { type: 'string', example: 'Achter-achterneven/-nichten (3e graad)' },
          },
        },
        ConnectionResponse: {
          type: 'object',
          required: ['ids', 'primaryId', 'persons', 'pairs', 'sharedBloodAncestorsAll', 'subgraph'],
          properties: {
            ids: { type: 'array', items: { type: 'integer' }, example: [101, 102] },
            primaryId: { type: 'integer', example: 101 },
            persons: { type: 'array', items: { $ref: '#/components/schemas/MiniPerson' } },
            pairs: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  fromId: { type: 'integer' },
                  toId: { type: 'integer' },
                  isPrimaryPair: { type: 'boolean' },
                  connected: { type: 'boolean' },
                  shortestPath: { type: ['object', 'null'] },
                  bloodConnection: {
                    type: 'object',
                    properties: {
                      related: { type: 'boolean' },
                      lcas: { type: 'array', items: { type: 'object' } },
                      label: { anyOf: [{ $ref: '#/components/schemas/LocalizedLabel' }, { type: 'null' }] },
                    },
                  },
                },
              },
            },
            sharedBloodAncestorsAll: { type: 'array', items: { type: 'object' } },
            subgraph: {
              type: 'object',
              properties: {
                personIds: { type: 'array', items: { type: 'integer' } },
                familyIds: { type: 'array', items: { type: 'integer' } },
                shortestPersonIds: { type: 'array', items: { type: 'integer' } },
                bloodPersonIds: { type: 'array', items: { type: 'integer' } },
                lcaIds: { type: 'array', items: { type: 'integer' } },
              },
            },
          },
        },
      },
    },
  };

  return spec;
}
