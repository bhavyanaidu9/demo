import { Link } from 'react-router-dom';
import './Placeholder.css';

export default function NotFound() {
  return (
    <main className="placeholder-page" id="not-found-page">
      <div className="container">
        <div className="placeholder-card glass-card animate-fade-in-up">
          <div className="placeholder-icon">🚧</div>
          <h1 className="placeholder-title">404 — Page Not Found</h1>
          <p className="placeholder-desc">
            The page you're looking for doesn't exist or is still under construction.
          </p>
          <Link to="/" className="btn btn-primary">Go Home</Link>
        </div>
      </div>
    </main>
  );
}
