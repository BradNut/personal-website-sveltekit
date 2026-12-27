import type { RequestHandler } from '@sveltejs/kit';
import { StatusCodes } from '#lib/constants/status-codes.ts';

/** Browsers send one small report per violation; anything bigger is not a real report. */
const MAX_BODY_LENGTH = 16_384;
/** Keeps one log line per violation short, whatever a client sends. */
const MAX_FIELD_LENGTH = 120;
/** The most violation lines logged per minute, so a caller can't fill the app logs. */
const MAX_LINES_PER_MINUTE = 30;
const MINUTE_MS = 60_000;

type CspReport = Partial<Record<'document-uri' | 'effective-directive' | 'violated-directive' | 'blocked-uri', unknown>>;

/** Newlines, escape codes and other control characters, which could forge or color log lines. */
const CONTROL_CHARACTERS = /\p{Cc}+/gu;

function field(value: unknown): string {
  const text = typeof value === 'string' ? value.replace(CONTROL_CHARACTERS, ' ').slice(0, MAX_FIELD_LENGTH).trim() : '';
  return text || 'unknown';
}

/** The page path only: query strings and fragments can carry personal data. */
function pagePath(documentUri: unknown): string {
  try {
    return field(new URL(String(documentUri)).pathname);
  } catch {
    return 'unknown';
  }
}

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

function parseReport(body: string): CspReport | null {
  if (body.length > MAX_BODY_LENGTH) return null;
  const report = (parseJson(body) as { 'csp-report'?: unknown } | null)?.['csp-report'];
  return report instanceof Object ? (report as CspReport) : null;
}

/** Violations logged and dropped in the current minute, which starts at its first logged line. */
let logged = 0;
let dropped = 0;

/** Reports what the minute dropped and starts the count over. */
function endMinute(): void {
  if (dropped > 0) console.warn(`[csp] dropped ${dropped} reports over the limit of ${MAX_LINES_PER_MINUTE} per minute`);
  logged = 0;
  dropped = 0;
}

/** Logs a violation line, or only counts it once the minute's cap is reached. */
function logViolation(line: string): void {
  if (logged >= MAX_LINES_PER_MINUTE) {
    dropped++;
    return;
  }
  // A timer rather than a check on the next report, so the summary is logged even if no more reports come.
  // Unreferenced, so it never holds up a shutdown.
  if (logged === 0) setTimeout(endMinute, MINUTE_MS).unref();
  logged++;
  console.warn(line);
}

/** Whether the declared length alone rules a report out. A missing or invalid length doesn't; `parseReport` checks the body. */
function isDeclaredTooLong(request: Request): boolean {
  return Number(request.headers.get('content-length')) > MAX_BODY_LENGTH;
}

/**
 * The Content Security Policy `report-uri` (`CSP_REPORT_PATH`): logs a one-line summary of each
 * violation, up to a cap per minute, so report-only findings show up in the app logs. Always
 * answers 204, so browsers don't retry and the endpoint tells a caller nothing.
 */
export const POST: RequestHandler = async ({ request }) => {
  const report = isDeclaredTooLong(request) ? null : parseReport(await request.text());
  if (report) {
    const directive = field(report['effective-directive'] ?? report['violated-directive']);
    logViolation(`[csp] ${directive} blocked ${field(report['blocked-uri'])} on ${pagePath(report['document-uri'])}`);
  }
  return new Response(null, { status: StatusCodes.NO_CONTENT });
};
