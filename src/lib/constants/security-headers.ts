/** Response headers the app sets itself, so the protections do not depend on the reverse proxy adding them. */
export const SecurityHeader = {
  CONTENT_TYPE_OPTIONS: 'x-content-type-options',
  REFERRER_POLICY: 'referrer-policy',
  PERMISSIONS_POLICY: 'permissions-policy',
  STRICT_TRANSPORT_SECURITY: 'strict-transport-security',
} as const;

/** Powerful features the site never uses, denied to the page and every frame it embeds. */
const DENIED_FEATURES = [
  'camera',
  'microphone',
  'geolocation',
  'payment',
  'usb',
  'serial',
  'hid',
  'bluetooth',
  'midi',
  'display-capture',
  'accelerometer',
  'gyroscope',
  'magnetometer',
] as const;

/** Sent on every response, whatever the scheme. */
export const BASELINE_SECURITY_HEADERS = {
  [SecurityHeader.CONTENT_TYPE_OPTIONS]: 'nosniff',
  // Cross-origin requests still see the origin, never the path or query.
  [SecurityHeader.REFERRER_POLICY]: 'strict-origin-when-cross-origin',
  [SecurityHeader.PERMISSIONS_POLICY]: DENIED_FEATURES.map((feature) => `${feature}=()`).join(', '),
} as const;

/**
 * One year, for this host only: `includeSubDomains` and `preload` would bind sibling hosts this app knows nothing
 * about. Browsers ignore the header over http (RFC 6797), and it is only sent over https anyway.
 */
export const STRICT_TRANSPORT_SECURITY_POLICY = 'max-age=31536000';
