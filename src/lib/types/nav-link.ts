export interface NavLink {
  label: string;
  /** Where the link goes. */
  href: string;
  /** Path prefix of the site section the link belongs to; the link is active anywhere inside it. */
  section: string;
}
