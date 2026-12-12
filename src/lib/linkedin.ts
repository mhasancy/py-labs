/**
 * LinkedIn's "Add to profile" link for a certification (WI-24). Pure, so client
 * and server can both use it. Built with URLSearchParams, never by joining
 * strings, so a course name with `&`, `#` or spaces cannot break the address.
 * Opening it loads nothing from LinkedIn into PyLabs: it is a plain link.
 */
export const LINKEDIN_ADD_PROFILE = "https://www.linkedin.com/profile/add";

export type LinkedInCertification = {
  courseName: string;
  /** Issue time in milliseconds; month and year are read in UTC. */
  issuedAt: number;
  /** The full public verification address. */
  verifyUrl: string;
  certId: string;
};

export function linkedInAddCertificationUrl({ courseName, issuedAt, verifyUrl, certId }: LinkedInCertification): string {
  const issued = new Date(issuedAt);
  const params = new URLSearchParams({
    startTask: "CERTIFICATION_NAME",
    name: `${courseName} (PyLabs)`,
    organizationName: "PyLabs",
    issueYear: String(issued.getUTCFullYear()),
    issueMonth: String(issued.getUTCMonth() + 1),
    certUrl: verifyUrl,
    certId,
  });
  return `${LINKEDIN_ADD_PROFILE}?${params.toString()}`;
}
