import LegalLayout from "./_LegalLayout";

const H2 = ({ children }: { children: React.ReactNode }) => (
  <h2 className="text-[22px] font-semibold text-foreground mb-2 mt-2" style={{ fontFamily: "'Playfair Display', serif" }}>
    {children}
  </h2>
);

const PrivacyPage = () => (
  <LegalLayout
    title="Privacy Policy"
    description="How Clarify Health collects, processes, and protects your information."
    canonical="/legal/privacy"
  >
    <section>
      <p>
        This Privacy Policy explains how <strong className="text-foreground">Clarify Health</strong>{" "}
        ("we", "us", "our") — an independent educational project, not a registered business entity —
        collects, uses, and protects information when you use our website,
        and AI-powered website features (collectively, the "Service"). We are based in the
        United States but the Service is accessible globally.
      </p>
    </section>

    <section>
      <H2>1. Information we collect</H2>
      <p role="status" className="mb-4">Personalized AI tools, new medical uploads and new memberships are temporarily paused during infrastructure review. Existing account content remains available for access, export and deletion. Do not submit personal medical information through support forms or email.</p>
      <ul className="list-disc pl-6 space-y-2">
        <li><strong className="text-foreground">Account information:</strong> email address, authentication information managed by our authentication provider, and optional display name.</li>
        <li><strong className="text-foreground">AI inputs:</strong> questions, medical text, documents and audio submitted for processing. Do not submit identifiable medical records or recordings.</li>
        <li><strong className="text-foreground">Saved account content:</strong> visit notes, recordings and wellness plans that you choose to save may be retained in your account.</li>
        <li><strong className="text-foreground">Billing information:</strong> subscription status and payment-related identifiers. Payment details are handled by the payment provider.</li>
        <li><strong className="text-foreground">Technical data:</strong> IP address, browser and device information may be processed by infrastructure providers for operation and security.</li>
        <li><strong className="text-foreground">Local storage:</strong> language preferences, cookie preferences and authentication session information.</li>
      </ul>
    </section>

    <section>
      <H2>2. How we process information</H2>
      <ul className="list-disc pl-6 space-y-2">
        <li>To provide AI features, your inputs are sent to third-party AI providers for inference and a response is returned to you. Saved content and service-provider retention are described below.</li>
        <li>To operate, secure, and improve the Service.</li>
        <li>To send transactional emails (account confirmation, password reset).</li>
        <li>To detect abuse and enforce rate limits.</li>
      </ul>
    </section>

    <section>
      <H2>3. Third-party processors (subprocessors)</H2>
      <p>We share limited data with vendors who help us operate the Service:</p>
      <ul className="list-disc pl-6 space-y-2 mt-2">
        <li><strong className="text-foreground">AI providers:</strong> OpenAI API services process submitted content to provide AI features. Do not submit identifiable medical records or recordings.</li>
        <li><strong className="text-foreground">Authentication and database:</strong> Supabase.</li>
        <li><strong className="text-foreground">Hosting:</strong> Vercel.</li>
        <li><strong className="text-foreground">Transactional email:</strong> Email services configured through our authentication infrastructure.</li>
      </ul>
      <p className="mt-2">Stripe handles subscription payments. Vendor retention and processing depend on the applicable service configuration and terms.</p>
    </section>

    <section>
      <H2>4. We do not sell or share your personal information</H2>
      <p>
        We do not sell, rent, or trade your personal information, and we do not "share" it for
        cross-context behavioral advertising as those terms are defined by the CCPA/CPRA. Processing inputs to generate an AI response is different from model training. We do not promise zero retention or make guarantees about vendor configurations that have not been verified.
      </p>
      <p className="mt-2">
        You may exercise your right to opt out at any time at{" "}
        <a href="/legal/do-not-sell" className="text-primary hover:underline">Do Not Sell or Share My Personal Information</a>.
      </p>
    </section>

    <section>
      <H2>5. Your rights — California (CCPA/CPRA)</H2>
      <p>If you are a California resident, you have the right to:</p>
      <ul className="list-disc pl-6 space-y-2 mt-2">
        <li>Know what personal information we collect and how we use it.</li>
        <li>Request deletion of your personal information.</li>
        <li>Request correction of inaccurate information.</li>
        <li>Opt out of sale or sharing of personal information (we do not sell or share).</li>
        <li>Non-discrimination for exercising your rights.</li>
      </ul>
      <p className="mt-2">To exercise a right, email <a href="mailto:mustafa@clarifyhealth.co" className="text-primary hover:underline">mustafa@clarifyhealth.co</a>.</p>
    </section>

    <section>
      <H2>6. Your rights — EU / UK (GDPR)</H2>
      <p>If you are in the European Economic Area or United Kingdom, you have the right to:</p>
      <ul className="list-disc pl-6 space-y-2 mt-2">
        <li>Access your personal data.</li>
        <li>Rectify inaccurate data.</li>
        <li>Erase your data ("right to be forgotten").</li>
        <li>Port your data to another service.</li>
        <li>Object to or restrict processing.</li>
        <li>Lodge a complaint with your local supervisory authority.</li>
      </ul>
      <p className="mt-2">Our legal bases for processing are: performance of a contract, your consent, and our legitimate interests in operating a secure service.</p>
    </section>

    <section>
      <H2>7. Data retention</H2>
      <p>
        Saved account content may remain until you delete it or request account deletion. AI requests may be retained by service providers under their applicable settings and policies. Some billing records, backups or security records may remain subject to operational or legal requirements. Contact us for retention and deletion questions.
      </p>
    </section>

    <section>
      <H2>8. Children's privacy (COPPA)</H2>
      <p>
        The Service is not directed to children under 13. We do not knowingly collect personal
        information from children under 13. If you believe a child has provided us information,
        contact us and we will delete it.
      </p>
    </section>

    <section>
      <H2>9. Sensitive data: health and financial</H2>
      <p>
        The Service is intended for direct consumer education and is not offered as a HIPAA-compliant clinical records service. The Service is not a financial institution under
        GLBA. Do not submit identifiable medical records or information you are not authorized to share. State laws such as
        Washington's My Health My Data Act and California's CMIA may apply to certain health
        information you choose to submit.
      </p>
    </section>

    <section>
      <H2>10. Security</H2>
      <p>We use HTTPS for website communication and access controls for account data. No system is 100% secure.</p>
    </section>

    <section>
      <H2>11. Cookies</H2>
      <p>
        See our <a href="/legal/cookies" className="text-primary hover:underline">Cookie Policy</a>{" "}
        for details on cookies and browser local storage we use, and how to opt out.
      </p>
    </section>

    <section>
      <H2>12. International transfers</H2>
      <p>
        We are based in the United States. If you access the Service from outside the US, your
        information may be processed in the US and other locations used by service providers.
      </p>
    </section>

    <section>
      <H2>13. Changes</H2>
      <p>We may update this policy. Material changes will be announced on the Service. Where required, we will seek separate consent for changes to data processing.</p>
    </section>

    <section>
      <H2>14. Contact</H2>
      <p>
        Privacy requests: <a href="mailto:mustafa@clarifyhealth.co" className="text-primary hover:underline">mustafa@clarifyhealth.co</a>.
      </p>
    </section>
  </LegalLayout>
);

export default PrivacyPage;
