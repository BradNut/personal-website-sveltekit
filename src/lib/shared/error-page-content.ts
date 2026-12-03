import { StatusCodes } from '#lib/constants/status-codes.ts';

export type ErrorPageContent = {
  heading: string;
  message: string;
};

const TRY_AGAIN_LATER = 'Please try again later.';

const KNOWN_STATUS_CONTENT: Partial<Record<number, ErrorPageContent>> = {
  [StatusCodes.NOT_FOUND]: {
    heading: 'Sorry page not found! 🤷🏼',
    message: "You just hit a route that doesn't exist.",
  },
  [StatusCodes.TOO_MANY_REQUESTS]: {
    heading: 'Too many requests! 🐢',
    message: 'Please wait a moment and try again.',
  },
  [StatusCodes.INTERNAL_SERVER_ERROR]: {
    heading: 'Sorry an unexpected error occurred! 😿',
    message: TRY_AGAIN_LATER,
  },
};

/** What the error page tells the reader for a given HTTP status and error message. */
export function getErrorPageContent(status: number, errorMessage: string | undefined): ErrorPageContent {
  const known = KNOWN_STATUS_CONTENT[status];
  if (known) return known;

  return {
    heading: `Sorry, something went wrong (${status})`,
    message: errorMessage?.trim() || TRY_AGAIN_LATER,
  };
}
