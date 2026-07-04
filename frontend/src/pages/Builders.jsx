import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../utils/auth';
import './Builders.css';

export default function Builders() {
  const navigate = useNavigate();

  // Filters state
  const [location, setLocation] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [minBudget, setMinBudget] = useState('');
  const [maxBudget, setMaxBudget] = useState('');
  const [minRating, setMinRating] = useState('0');

  // Pagination & results state
  const [builders, setBuilders] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const LIMIT = 6;

  const fetchBuilders = async () => {
    setLoading(true);
    setError('');

    let queryParams = [];
    queryParams.push(`page=${page}`);
    queryParams.push(`limit=${LIMIT}`);

    if (location.trim()) queryParams.push(`location=${encodeURIComponent(location.trim())}`);
    if (specialization) queryParams.push(`specialization=${specialization}`);
    if (minBudget) queryParams.push(`min_budget=${minBudget}`);
    if (maxBudget) queryParams.push(`max_budget=${maxBudget}`);
    if (minRating !== '0') queryParams.push(`min_rating=${minRating}`);

    const queryString = queryParams.length > 0 ? `?${queryParams.join('&')}` : '';

    try {
      const res = await apiRequest(`/builders/search${queryString}`);
      if (res.ok) {
        const data = await res.json();
        setBuilders(data.results || []);
        setTotalCount(data.total_count || 0);
      } else {
        setError('Failed to fetch builders. Please try again.');
      }
    } catch (err) {
      console.error(err);
      setError('An error occurred while searching for builders.');
    } finally {
      setLoading(false);
    }
  };

  // Trigger search on filter changes or page changes
  useEffect(() => {
    fetchBuilders();
  }, [page]);

  const handleApplyFilters = (e) => {
    e.preventDefault();
    setPage(1); // Reset to first page
    fetchBuilders();
  };

  const handleResetFilters = () => {
    setLocation('');
    setSpecialization('');
    setMinBudget('');
    setMaxBudget('');
    setMinRating('0');
    setPage(1);
    // Let state update settle before fetching
    setTimeout(() => {
      setBuilders([]);
      setTotalCount(0);
      // Directly fetch with clean params
      const fetchClean = async () => {
        setLoading(true);
        try {
          const res = await apiRequest(`/builders/search?page=1&limit=${LIMIT}`);
          if (res.ok) {
            const data = await res.json();
            setBuilders(data.results || []);
            setTotalCount(data.total_count || 0);
          }
        } catch (err) {
          console.error(err);
        } finally {
          setLoading(false);
        }
      };
      fetchClean();
    }, 0);
  };

  const totalPages = Math.ceil(totalCount / LIMIT) || 1;

  // Stock fallback image
  const fallbackThumbnail = "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=400&q=80";

  return (
    <main className="builders-search-page container">
      <div className="search-header animate-fade-in-up">
        <h1 className="display-font">Find Verified Builders</h1>
        <p className="text-secondary">Discover skilled contractors, read reviews, inspect portfolios, and hire for your project.</p>
      </div>

      <div className="search-layout">
        {/* Sidebar Filters */}
        <aside className="filters-sidebar glass-card animate-fade-in-up">
          <h2 className="display-font filters-title">Search Filters</h2>
          <form onSubmit={handleApplyFilters} className="filters-form">
            <div className="filter-group">
              <label htmlFor="filter-location">Location / Service Area</label>
              <input
                id="filter-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Seattle"
              />
            </div>

            <div className="filter-group">
              <label htmlFor="filter-specialization">Specialization</label>
              <select
                id="filter-specialization"
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
              >
                <option value="">All Specializations</option>
                <option value="residential">Residential</option>
                <option value="commercial">Commercial</option>
                <option value="renovation">Renovation</option>
              </select>
            </div>

            <div className="filter-group">
              <label>Budget Capability ($)</label>
              <div className="budget-inputs">
                <input
                  type="number"
                  placeholder="Min"
                  value={minBudget}
                  onChange={(e) => setMinBudget(e.target.value)}
                  min="0"
                />
                <input
                  type="number"
                  placeholder="Max"
                  value={maxBudget}
                  onChange={(e) => setMaxBudget(e.target.value)}
                  min="0"
                />
              </div>
            </div>

            <div className="filter-group">
              <label htmlFor="filter-rating">Minimum Rating</label>
              <select
                id="filter-rating"
                value={minRating}
                onChange={(e) => setMinRating(e.target.value)}
              >
                <option value="0">Show All Ratings</option>
                <option value="4.5">4.5+ Stars &bull; Excellent</option>
                <option value="4.0">4.0+ Stars &bull; Very Good</option>
                <option value="3.0">3.0+ Stars &bull; Good</option>
              </select>
            </div>

            <div className="filter-actions">
              <button type="button" onClick={handleResetFilters} className="btn btn-outline btn-sm">
                Reset
              </button>
              <button type="submit" className="btn btn-primary btn-sm">
                Apply Filters
              </button>
            </div>
          </form>
        </aside>

        {/* Results Section */}
        <section className="results-section">
          {error && <div className="error-banner">{error}</div>}

          {loading ? (
            <div className="loading-state text-center text-secondary">
              Searching builder directory...
            </div>
          ) : builders.length === 0 ? (
            <div className="empty-state glass-card animate-fade-in-up">
              <div className="empty-icon">📁</div>
              <h3 className="display-font">No Builders Found</h3>
              <p className="text-secondary">We couldn't find any builders matching your current filter settings. Try adjusting your budget, location, or rating criteria.</p>
              <button onClick={handleResetFilters} className="btn btn-outline btn-sm mt-3">Reset All Filters</button>
            </div>
          ) : (
            <div className="builders-grid stagger">
              {builders.map((b) => (
                <div
                  key={b.user_id}
                  className="builder-card glass-card animate-fade-in"
                  onClick={() => navigate(`/builders/${b.user_id}`)}
                >
                  <div className="card-thumb">
                    <img src={b.thumbnail_url || fallbackThumbnail} alt={b.business_name} />
                    <div className="card-badge-overlay">
                      {b.is_verified ? (
                        <span className="card-verified-badge" title="Verified Builder">
                          <svg className="shield-icon" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12 2S3 6 3 6v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V6l-9-4zm-2 15l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/>
                          </svg>
                          Verified
                        </span>
                      ) : (
                        <span className="card-pending-badge">Pending</span>
                      )}
                    </div>
                  </div>
                  
                  <div className="card-body">
                    <div className="card-meta">
                      <span className="spec-tag">{b.specialization.toUpperCase()}</span>
                      <div className="card-rating">
                        <span className="star-char">&#9733;</span>
                        <span>{b.avg_rating.toFixed(1)}</span>
                      </div>
                    </div>

                    <h3 className="card-title display-font">{b.business_name || b.name}</h3>
                    <p className="card-exp">{b.years_experience} Years Experience</p>
                    <p className="card-bio text-secondary">{b.bio || "No description provided."}</p>
                    
                    <div className="card-footer">
                      <span className="service-areas-label">Areas: {b.service_areas.slice(0, 2).join(', ')}{b.service_areas.length > 2 && '...'}</span>
                      <span className="view-link">View Profile &rarr;</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {!loading && builders.length > 0 && (
            <div className="pagination-controls">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="btn btn-outline btn-sm"
              >
                &larr; Prev
              </button>
              <span className="pagination-text text-secondary">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="btn btn-outline btn-sm"
              >
                Next &rarr;
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
