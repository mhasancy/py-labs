import { CONTACT_EMAIL } from "@/lib/contact";

/**
 * The public support channel, which stays usable after account deletion. A valid
 * PRIVACY_CONTACT_EMAIL replaces the site's contact address here; otherwise the
 * contact address from lib/contact.ts is shown.
 */
export function PrivacyContact() {
  const configured = process.env.PRIVACY_CONTACT_EMAIL?.trim() ?? "";
  const email = configured.length <= 254 && /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,}$/.test(configured)
    ? configured : CONTACT_EMAIL;
  return (
    <p className="text-base text-muted-foreground">
      Contact Mahadi Hasan, the platform administrator, by email at{" "}
      <a className="text-primary-text underline" href={`mailto:${email}`}>
        {email}
      </a>
      .{" "}This support channel remains available after you delete your account. You can also
      use the feedback widget while using the site. Send a brief description of your request;
      never send passwords, SMS codes or identity documents through feedback. Support will
      explain any identity verification needed through an appropriate channel.
    </p>
  );
}
