/** The existing public support channel remains usable after account deletion. */
export function PrivacyContact() {
  const configured = process.env.PRIVACY_CONTACT_EMAIL?.trim() ?? "";
  const email = configured.length <= 254 && /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,}$/.test(configured)
    ? configured : null;
  return (
    <p className="text-base leading-relaxed text-muted-foreground">
      Contact Mahadi Hasan, the platform administrator, through{" "}
      {email ? <><a className="text-primary-text underline" href={`mailto:${encodeURIComponent(email)}`}>{email}</a> or </> : null}
      <a className="text-primary-text underline" href="https://wa.me/+8801621737078" target="_blank" rel="noopener noreferrer">WhatsApp support<span className="sr-only"> (opens in a new tab)</span></a>.
      {" "}This support channel remains available after you delete your account. You can also
      use the feedback widget while using the site. Send a brief description of your request;
      never send passwords, SMS codes or identity documents through feedback. Support will
      explain any identity verification needed through an appropriate channel.
    </p>
  );
}
