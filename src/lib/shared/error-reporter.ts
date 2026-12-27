import { isReportableError } from './reportable-error';

const GENERIC_ERROR_MESSAGE = 'Whoops!';

type CaptureContext = {
  extra: {
    /** The matched route's pattern, such as `/writing/[slug]`. */
    route: string | null;
    errorId: string;
    status: number;
  };
};

type CaptureAdapter = (error: unknown, context: CaptureContext) => unknown;

type ReportErrorInput = {
  error: unknown;
  event: { route: { id: string | null } };
  status: number;
  capture: CaptureAdapter;
};

type ErrorReport = {
  message: string;
  errorId?: string;
};

export function reportError({ error, event, status, capture }: ReportErrorInput): ErrorReport {
  if (!isReportableError({ error, status })) {
    return {
      message: GENERIC_ERROR_MESSAGE,
    };
  }

  const errorId = crypto.randomUUID();

  try {
    capture(error, { extra: { route: event.route.id, errorId, status } });
  } catch {
    // A tracking outage must never change what the visitor sees.
  }

  return {
    message: GENERIC_ERROR_MESSAGE,
    errorId,
  };
}
