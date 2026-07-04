import { useApp } from '../context/AppContext';
import { Link } from 'react-router-dom';
import './Home.css';

export default function Home() {
  const { backendStatus } = useApp();

  return (
    <main className="home" id="home-page">
      {/* Hero Background Effects */}
      <div className="hero-bg">
        <div className="hero-gradient"></div>
        <div className="hero-grid"></div>
        <div className="hero-orb hero-orb-1"></div>
        <div className="hero-orb hero-orb-2"></div>
        <div className="hero-orb hero-orb-3"></div>
      </div>

      {/* Hero Section */}
      <section className="hero container">
        <div className="hero-content stagger">
          <div className="hero-badge animate-fade-in-up" id="hero-badge">
            <span className="badge-sparkle">✦</span>
            Hackathon MVP — BuildConnect v0.1
          </div>

          <h1 className="hero-title animate-fade-in-up">
            Find Verified Builders.
            <br />
            <span className="hero-title-gradient">Build With Confidence.</span>
          </h1>

          <p className="hero-subtitle animate-fade-in-up">
            Connect with trusted contractors for your construction projects.
            Compare quotes, track progress, and build smarter.
          </p>

          <div className="hero-actions animate-fade-in-up">
            <Link to="/builders" className="btn btn-primary btn-lg" id="btn-find-builders">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
              </svg>
              Find Builders
            </Link>
            <button className="btn btn-outline btn-lg" id="btn-post-project">
              Post a Project
            </button>
          </div>
        </div>

        {/* Connection Status Card */}
        <div className="connectivity-card glass-card animate-fade-in-up" id="connectivity-card">
          <div className="connectivity-header">
            <div className="connectivity-icon">
              {backendStatus === 'connected' ? (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--bc-success)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              ) : backendStatus === 'checking' ? (
                <div className="spinner"></div>
              ) : (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--bc-danger)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" />
                </svg>
              )}
            </div>
            <div>
              <h3 className="connectivity-title">System Status</h3>
              <p className="connectivity-desc">Frontend ↔ Backend connectivity</p>
            </div>
          </div>

          <div className="connectivity-grid">
            <div className="status-row">
              <span className="status-row-label">Frontend (Vite)</span>
              <span className="badge badge-success">● Running</span>
            </div>
            <div className="status-row">
              <span className="status-row-label">Backend (FastAPI)</span>
              <span className={`badge ${backendStatus === 'connected' ? 'badge-success' : backendStatus === 'checking' ? 'badge-warning' : 'badge-danger'}`}>
                ● {backendStatus === 'connected' ? 'Connected' : backendStatus === 'checking' ? 'Checking…' : 'Offline'}
              </span>
            </div>
            <div className="status-row">
              <span className="status-row-label">Database (PostgreSQL)</span>
              <span className={`badge ${backendStatus === 'connected' ? 'badge-success' : backendStatus === 'checking' ? 'badge-warning' : 'badge-danger'}`}>
                ● {backendStatus === 'connected' ? 'Connected' : backendStatus === 'checking' ? 'Checking…' : 'Offline'}
              </span>
            </div>
            <div className="status-row">
              <span className="status-row-label">CORS</span>
              <span className={`badge ${backendStatus === 'connected' ? 'badge-success' : 'badge-warning'}`}>
                ● {backendStatus === 'connected' ? 'Configured' : 'Pending'}
              </span>
            </div>
          </div>

          {backendStatus === 'unreachable' && (
            <div className="connectivity-hint">
              <p>
                <strong>Tip:</strong> Start the backend with{' '}
                <code>uvicorn app.main:app --reload</code> from the <code>/backend</code> directory,
                and make sure Docker Postgres is running via <code>docker compose up -d</code>.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Feature Preview Cards */}
      <section className="features container" id="features-section">
        <div className="features-header">
          <h2 className="section-title">What's Coming Next</h2>
          <p className="section-subtitle">Features planned for the BuildConnect MVP</p>
        </div>

        <div className="features-grid stagger">
          {[
            {
              icon: '🔐',
              title: 'Auth & Roles',
              desc: 'JWT authentication with Customer and Builder role selection.',
              status: 'Planned',
            },
            {
              icon: '👷',
              title: 'Builder Profiles',
              desc: 'Specialization, experience, portfolio, and verification badges.',
              status: 'Planned',
            },
            {
              icon: '🔍',
              title: 'Smart Search',
              desc: 'Filter builders by location, budget, specialization, and ratings.',
              status: 'Planned',
            },
            {
              icon: '📋',
              title: 'Quote Requests',
              desc: 'Post project briefs, receive and compare detailed builder quotes.',
              status: 'Planned',
            },
            {
              icon: '📊',
              title: 'Project Tracking',
              desc: 'Milestones, documents, payment logs, and real-time messaging.',
              status: 'Planned',
            },
            {
              icon: '⭐',
              title: 'Reviews & Ratings',
              desc: 'Verified reviews only from customers with completed projects.',
              status: 'Planned',
            },
          ].map((feature, i) => (
            <div className="feature-card glass-card animate-fade-in-up" key={i} id={`feature-card-${i}`}>
              <div className="feature-icon">{feature.icon}</div>
              <h3 className="feature-title">{feature.title}</h3>
              <p className="feature-desc">{feature.desc}</p>
              <span className="badge badge-warning">{feature.status}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="footer" id="main-footer">
        <div className="container">
          <p className="footer-text">
            BuildConnect — Hackathon MVP • Built with FastAPI + React + PostgreSQL
          </p>
        </div>
      </footer>
    </main>
  );
}
