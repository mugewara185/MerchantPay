export default function HomePage() {
  return (
    <main className="page">
      <section className="card">
        <p className="eyebrow">MerchantPay · M0</p>
        <h1>Payment management for a home bakery</h1>
        <p className="lede">
          This foundation supports a Singapore home-based bakery merchant.
          Payment links, PayNow collection, reconciliation, and WhatsApp
          notifications will be added in later milestones.
        </p>
        <dl className="meta">
          <div>
            <dt>Status</dt>
            <dd>Application foundation ready</dd>
          </div>
          <div>
            <dt>Health check</dt>
            <dd>
              <a href="/api/health">GET /api/health</a>
            </dd>
          </div>
        </dl>
      </section>
    </main>
  );
}
