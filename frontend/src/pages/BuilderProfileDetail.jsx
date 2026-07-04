import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/auth';
import './BuilderProfileDetail.css';

export default function BuilderProfileDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useApp();

  const [builder, setBuilder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedImage, setSelectedImage] = useState(null); // Lightbox state
  const [togglingVerify, setTogglingVerify] = useState(false);

  const fetchBuilderDetail = async () => {
    try {
      const res = await apiRequest(`/builders/${id}`);
      if (res.ok) {
        const data = await res.json();
        setBuilder(data);
      } else {
        setError('Builder profile not found');
      }
    } catch (err) {
      console.error(err);
      setError('An error occurred loading the builder profile');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBuilderDetail();
  }, [id]);

  // Handle toggling verification (Admin only)
  const handleToggleVerification = async () => {
    setTogglingVerify(true);
    try {
      const res = await apiRequest(`/builders/${id}/verify`, {
        method: 'POST'
      });

      if (res.ok) {
        const data = await res.json();
        setBuilder({
          ...builder,
          is_verified: data.is_verified,
          verification_notes: data.verification_notes
        });
      } else {
        alert('Failed to toggle verification status');
      }
    } catch (err) {
      console.error(err);
      alert('Error updating verification status');
    } finally {
      setTogglingVerify(false);
    }
  };

  const isAdmin = user && (user.role === 'admin' || user.email === 'admin@buildconnect.com');

  if (loading) {
    return (
      <div className="container text-center" style={{ paddingTop: '100px' }}>
        <div className="text-secondary">Loading profile...</div>
      </div>
    );
  }

  if (error || !builder) {
    return (
      <div className="container text-center" style={{ paddingTop: '100px' }}>
        <div className="text-danger error-card glass-card">
          <h2 className="display-font">Error</h2>
          <p>{error || 'Builder not found.'}</p>
          <button onClick={() => navigate('/builders')} className="btn btn-primary btn-sm mt-3">Back to Builders</button>
        </div>
      </div>
    );
  }

  // Format budget range
  const formatCurrency = (val) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(val);
  };

  return (
    <main className="builder-detail-page container">
      {/* Admin actions banner */}
      {isAdmin && (
        <div className="admin-banner glass-card animate-fade-in">
          <div className="admin-banner-info">
            <span className="admin-badge">Admin Controls</span>
            <p>Verification is currently <strong>{builder.is_verified ? 'ACTIVE' : 'INACTIVE'}</strong> for this profile.</p>
          </div>
          <button
            onClick={handleToggleVerification}
            disabled={togglingVerify}
            className={`btn ${builder.is_verified ? 'btn-outline' : 'btn-primary'} btn-sm`}
          >
            {togglingVerify ? 'Toggling...' : builder.is_verified ? 'Revoke Verification' : 'Verify Builder'}
          </button>
        </div>
      )}

      {/* Main Header Card */}
      <section className="profile-header-card glass-card animate-fade-in-up">
        <div className="header-meta">
          <div className="title-and-badge">
            <h1 className="display-font">{builder.business_name || builder.name}</h1>
            
            {builder.is_verified ? (
              <span className="badge badge-success verified-badge" title="Verified Builder">
                <svg className="shield-icon" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2S3 6 3 6v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V6l-9-4zm-2 15l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/>
                </svg>
                Verified Builder
              </span>
            ) : (
              <span className="badge badge-warning unverified-badge" title="Unverified Profile">
                Pending Verification
              </span>
            )}
          </div>
          
          <p className="builder-subtitle text-secondary">
            Owner: <strong>{builder.name}</strong> &bull; {builder.specialization.toUpperCase()} CONTRACTOR
          </p>

          <div className="rating-summary">
            <span className="stars-fill">
              {Array.from({ length: 5 }).map((_, i) => (
                <span key={i} className={i < Math.round(builder.avg_rating) ? 'star active' : 'star'}>&#9733;</span>
              ))}
            </span>
            <span className="rating-value">{builder.avg_rating.toFixed(1)} / 5.0</span>
            <span className="review-count">({builder.reviews.length} customer review{builder.reviews.length !== 1 && 's'})</span>
          </div>
        </div>

        <div className="header-contact">
          <div className="contact-item">
            <span className="contact-label">Email</span>
            <span className="contact-value"><a href={`mailto:${builder.email}`}>{builder.email}</a></span>
          </div>
          {builder.phone && (
            <div className="contact-item">
              <span className="contact-label">Phone</span>
              <span className="contact-value"><a href={`tel:${builder.phone}`}>{builder.phone}</a></span>
            </div>
          )}
        </div>
      </section>

      {/* Grid: Details (Bio/Stats) & Portfolio */}
      <div className="detail-layout animate-fade-in-up">
        {/* Left Column: Stats & Service Areas */}
        <div className="left-column">
          <div className="glass-card detail-widget">
            <h2 className="display-font widget-title">Company Profile</h2>
            
            <div className="stats-row">
              <div className="stat-box">
                <span className="stat-label">Experience</span>
                <span className="stat-val">{builder.years_experience} Years</span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Budget Range</span>
                <span className="stat-val text-sm">
                  {formatCurrency(builder.budget_range_min)} - {formatCurrency(builder.budget_range_max)}
                </span>
              </div>
            </div>

            <h3 className="widget-subtitle">About Us</h3>
            <p className="bio-text text-secondary">{builder.bio || "No description provided."}</p>

            <h3 className="widget-subtitle">Service Areas</h3>
            <div className="areas-list">
              {builder.service_areas.map((area, index) => (
                <span key={index} className="area-chip">{area}</span>
              ))}
              {builder.service_areas.length === 0 && <span className="text-muted text-sm">No areas registered.</span>}
            </div>
          </div>
        </div>

        {/* Right Column: Portfolio Items */}
        <div className="right-column">
          <div className="glass-card detail-widget">
            <h2 className="display-font widget-title">Project Portfolio</h2>
            
            <div className="portfolio-gallery">
              {builder.portfolio_items.map((item) => (
                <div key={item.id} className="gallery-item" onClick={() => setSelectedImage(item)}>
                  <img src={item.image_url} alt={item.title} />
                  <div className="gallery-overlay">
                    <span className="gallery-title">{item.title}</span>
                    {item.project_date && (
                      <span className="gallery-date">
                        {new Date(item.project_date).toLocaleDateString(undefined, { year: 'numeric', month: 'short' })}
                      </span>
                    )}
                  </div>
                </div>
              ))}
              {builder.portfolio_items.length === 0 && (
                <div className="no-portfolio text-center text-muted">
                  No portfolio images uploaded.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="reviews-section glass-card animate-fade-in-up">
        <h2 className="display-font section-title">Client Reviews</h2>
        
        <div className="reviews-list">
          {builder.reviews.map((rev) => (
            <div key={rev.id} className="review-card">
              <div className="review-meta">
                <div>
                  <h4 className="customer-name">{rev.customer_name}</h4>
                  <span className="review-date">
                    {new Date(rev.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                  </span>
                </div>
                <div className="stars-fill">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span key={i} className={i < rev.rating ? 'star active' : 'star'}>&#9733;</span>
                  ))}
                </div>
              </div>
              <p className="review-comment text-secondary">{rev.comment}</p>
            </div>
          ))}
          {builder.reviews.length === 0 && (
            <div className="no-reviews text-center text-muted">
              No client reviews posted yet. Completed project clients can submit feedback.
            </div>
          )}
        </div>
      </section>

      {/* Lightbox Modal */}
      {selectedImage && (
        <div className="lightbox-modal animate-fade-in" onClick={() => setSelectedImage(null)}>
          <div className="lightbox-content animate-fade-in-up" onClick={(e) => e.stopPropagation()}>
            <button className="lightbox-close" onClick={() => setSelectedImage(null)}>&times;</button>
            <img src={selectedImage.image_url} alt={selectedImage.title} className="lightbox-img" />
            <div className="lightbox-details">
              <h3 className="display-font">{selectedImage.title}</h3>
              {selectedImage.description && <p className="text-secondary">{selectedImage.description}</p>}
              {selectedImage.project_date && (
                <span className="text-muted text-sm">
                  Project Date: {new Date(selectedImage.project_date).toLocaleDateString()}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
