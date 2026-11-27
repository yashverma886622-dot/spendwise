export function DashboardSkeleton() {
  return (
    <>
      <section className="kpi-grid">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="kpi-card">
            <div className="skeleton skeleton-line w-40" />
            <div className="skeleton skeleton-title w-65" />
            <div className="skeleton skeleton-line w-55" />
          </div>
        ))}
      </section>
      <section className="grid-2">
        {[0, 1].map((i) => (
          <div key={i} className="card">
            <div className="skeleton skeleton-line w-45" />
            <div className="skeleton skeleton-chart" />
          </div>
        ))}
      </section>
      <section className="grid-2">
        {[0, 1].map((i) => (
          <div key={i} className="card">
            <div className="skeleton skeleton-line w-40" />
            <div className="skeleton-stack">
              <div className="skeleton skeleton-row" />
              <div className="skeleton skeleton-row" />
              <div className="skeleton skeleton-row" />
            </div>
          </div>
        ))}
      </section>
    </>
  );
}

export function TableSkeleton({ rows = 6 }) {
  return (
    <div className="skeleton-table">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton skeleton-row" />
      ))}
    </div>
  );
}

export function CardsSkeleton({ count = 3 }) {
  return (
    <div className="budget-grid">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card">
          <div className="skeleton skeleton-line w-55" />
          <div className="skeleton skeleton-title w-40" />
          <div className="skeleton skeleton-bar" />
        </div>
      ))}
    </div>
  );
}
