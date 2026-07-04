import './Placeholder.css';

export default function Dashboard() {
  return (
    <main className="placeholder-page" id="dashboard-page">
      <div className="container">
        <div className="placeholder-card glass-card animate-fade-in-up">
          <div className="placeholder-icon">📊</div>
          <h1 className="placeholder-title">Dashboard</h1>
          <p className="placeholder-desc">
            Track your projects, milestones, quotes, and communicate with your builder — all in one place.
          </p>
          <span className="badge badge-warning">Coming Soon</span>
        </div>
      </div>
    </main>
  );
}
