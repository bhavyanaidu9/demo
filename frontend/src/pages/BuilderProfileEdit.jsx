import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/auth';
import './BuilderProfileEdit.css';

export default function BuilderProfileEdit() {
  const { user, apiBase } = useApp();
  const navigate = useNavigate();

  // Profile fields state
  const [businessName, setBusinessName] = useState('');
  const [specialization, setSpecialization] = useState('residential');
  const [yearsExperience, setYearsExperience] = useState(0);
  const [serviceAreas, setServiceAreas] = useState([]);
  const [newArea, setNewArea] = useState('');
  const [budgetMin, setBudgetMin] = useState(0);
  const [budgetMax, setBudgetMax] = useState(0);
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Portfolio items state
  const [portfolioItems, setPortfolioItems] = useState([]);
  const [newPortfolio, setNewPortfolio] = useState({ title: '', description: '', imageUrl: '' });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [portfolioMessage, setPortfolioMessage] = useState('');

  useEffect(() => {
    if (!user) return;
    
    const fetchProfile = async () => {
      try {
        const res = await apiRequest(`/builders/${user.id}`);
        if (res.ok) {
          const data = await res.json();
          setBusinessName(data.business_name || '');
          setSpecialization(data.specialization || 'residential');
          setYearsExperience(data.years_experience || 0);
          setServiceAreas(data.service_areas || []);
          setBudgetMin(data.budget_range_min || 0);
          setBudgetMax(data.budget_range_max || 0);
          setBio(data.bio || '');
          setPortfolioItems(data.portfolio_items || []);
        } else {
          setMessage({ type: 'error', text: 'Failed to load profile details' });
        }
      } catch (err) {
        console.error(err);
        setMessage({ type: 'error', text: 'An error occurred loading profile data' });
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [user]);

  // Handle service area tag addition
  const handleAddArea = (e) => {
    e.preventDefault();
    const area = newArea.trim();
    if (area && !serviceAreas.includes(area)) {
      setServiceAreas([...serviceAreas, area]);
      setNewArea('');
    }
  };

  // Handle service area tag deletion
  const handleRemoveArea = (areaToRemove) => {
    setServiceAreas(serviceAreas.filter(area => area !== areaToRemove));
  };

  // Handle profile form save
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: '', text: '' });

    try {
      const res = await apiRequest('/builders/profile', {
        method: 'PUT',
        body: JSON.stringify({
          business_name: businessName,
          specialization,
          years_experience: parseInt(yearsExperience) || 0,
          service_areas: serviceAreas,
          budget_range_min: parseFloat(budgetMin) || 0,
          budget_range_max: parseFloat(budgetMax) || 0,
          bio
        })
      });

      if (res.ok) {
        setMessage({ type: 'success', text: 'Profile successfully updated!' });
        setTimeout(() => navigate('/dashboard/builder'), 1500);
      } else {
        const data = await res.json();
        setMessage({ type: 'error', text: data.detail || 'Failed to update profile' });
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Network error: could not save changes' });
    } finally {
      setSaving(false);
    }
  };

  // Handle image upload to backend static uploads folder
  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingImage(true);
    setPortfolioMessage('');

    const formData = new FormData();
    formData.append('file', file);

    try {
      // NOTE: For multipart form-data we must not set Content-Type header in apiRequest helper,
      // browser sets boundaries automatically.
      const token = localStorage.getItem('buildconnect_token');
      const response = await fetch(`${apiBase}/api/builders/portfolio/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      if (response.ok) {
        const data = await response.json();
        setNewPortfolio({ ...newPortfolio, imageUrl: data.url });
        setPortfolioMessage('Image uploaded successfully!');
      } else {
        const err = await response.json();
        setPortfolioMessage(err.detail || 'Upload failed');
      }
    } catch (err) {
      console.error(err);
      setPortfolioMessage('Error uploading file');
    } finally {
      setUploadingImage(false);
    }
  };

  // Handle adding portfolio item
  const handleAddPortfolio = async (e) => {
    e.preventDefault();
    if (!newPortfolio.imageUrl || !newPortfolio.title) {
      setPortfolioMessage('Title and Image are required.');
      return;
    }

    try {
      const res = await apiRequest('/builders/portfolio', {
        method: 'POST',
        body: JSON.stringify({
          title: newPortfolio.title,
          description: newPortfolio.description,
          image_url: newPortfolio.imageUrl
        })
      });

      if (res.ok) {
        const addedItem = await res.json();
        setPortfolioItems([...portfolioItems, addedItem]);
        setNewPortfolio({ title: '', description: '', imageUrl: '' });
        setPortfolioMessage('Portfolio item added successfully!');
      } else {
        const err = await res.json();
        setPortfolioMessage(err.detail || 'Failed to add item');
      }
    } catch (err) {
      console.error(err);
      setPortfolioMessage('Error adding portfolio item');
    }
  };

  // Handle deleting portfolio item
  const handleDeletePortfolio = async (itemId) => {
    try {
      const res = await apiRequest(`/builders/portfolio/${itemId}`, {
        method: 'DELETE'
      });

      if (res.ok) {
        setPortfolioItems(portfolioItems.filter(item => item.id !== itemId));
      } else {
        console.error('Failed to delete portfolio item');
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ paddingTop: '100px', textAlign: 'center' }}>
        <div className="animate-fade-in text-secondary">Loading profile data...</div>
      </div>
    );
  }

  return (
    <main className="builder-edit-page container">
      <div className="edit-header animate-fade-in-up">
        <h1 className="display-font">Edit Builder Profile</h1>
        <p className="text-secondary">Keep your business details and credentials up to date to attract customers.</p>
      </div>

      {message.text && (
        <div className={`message-banner animate-fade-in ${message.type === 'success' ? 'success' : 'error'}`}>
          {message.text}
        </div>
      )}

      <div className="edit-grid animate-fade-in-up">
        {/* Left Form: Profile Details */}
        <section className="glass-card form-section">
          <h2 className="display-font section-title">Business Information</h2>
          <form onSubmit={handleSaveProfile} className="profile-form">
            <div className="form-group">
              <label htmlFor="business-name">Business Name</label>
              <input
                id="business-name"
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                required
                placeholder="e.g. Apex Residential Contracting"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="specialization">Specialization</label>
                <select
                  id="specialization"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  required
                >
                  <option value="residential">Residential</option>
                  <option value="commercial">Commercial</option>
                  <option value="renovation">Renovation</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="experience">Years of Experience</label>
                <input
                  id="experience"
                  type="number"
                  min="0"
                  value={yearsExperience}
                  onChange={(e) => setYearsExperience(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>Service Areas</label>
              <div className="tag-adder">
                <input
                  type="text"
                  value={newArea}
                  onChange={(e) => setNewArea(e.target.value)}
                  placeholder="e.g. Seattle (Press Enter to add)"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddArea(e);
                    }
                  }}
                />
                <button type="button" onClick={handleAddArea} className="btn btn-outline btn-sm">Add</button>
              </div>
              <div className="tag-container">
                {serviceAreas.map((area, index) => (
                  <span key={index} className="tag-chip">
                    {area}
                    <button type="button" onClick={() => handleRemoveArea(area)} className="tag-remove">&times;</button>
                  </span>
                ))}
                {serviceAreas.length === 0 && <span className="text-muted text-sm">No service areas listed yet.</span>}
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="budget-min">Min Budget Capability ($)</label>
                <input
                  id="budget-min"
                  type="number"
                  min="0"
                  value={budgetMin}
                  onChange={(e) => setBudgetMin(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="budget-max">Max Budget Capability ($)</label>
                <input
                  id="budget-max"
                  type="number"
                  min="0"
                  value={budgetMax}
                  onChange={(e) => setBudgetMax(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="bio">Professional Bio</label>
              <textarea
                id="bio"
                rows="5"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Describe your specialization, style, guarantees, and why clients should pick you..."
              />
            </div>

            <div className="form-actions">
              <button
                type="button"
                onClick={() => navigate('/dashboard/builder')}
                className="btn btn-outline"
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? 'Saving changes...' : 'Save Profile Changes'}
              </button>
            </div>
          </form>
        </section>

        {/* Right Section: Portfolio Management */}
        <section className="glass-card portfolio-section">
          <h2 className="display-font section-title">Manage Portfolio</h2>
          <p className="text-secondary text-sm">Upload pictures of completed projects. These will be visible on your public profile page.</p>
          
          <div className="current-portfolio-grid">
            {portfolioItems.map((item) => (
              <div key={item.id} className="portfolio-thumb-card">
                <img src={item.image_url} alt={item.title} />
                <div className="thumb-info">
                  <span className="thumb-title">{item.title}</span>
                  <button
                    type="button"
                    onClick={() => handleDeletePortfolio(item.id)}
                    className="delete-thumb-btn"
                    title="Delete item"
                  >
                    &times;
                  </button>
                </div>
              </div>
            ))}
            {portfolioItems.length === 0 && (
              <div className="empty-portfolio text-center text-muted">
                No portfolio items uploaded yet.
              </div>
            )}
          </div>

          <div className="portfolio-divider"></div>

          <form onSubmit={handleAddPortfolio} className="add-portfolio-form">
            <h3 className="display-font">Add Portfolio Item</h3>

            <div className="form-group">
              <label htmlFor="p-title">Project Title</label>
              <input
                id="p-title"
                type="text"
                value={newPortfolio.title}
                onChange={(e) => setNewPortfolio({ ...newPortfolio, title: e.target.value })}
                placeholder="e.g. Luxury Bathroom Remodel"
                required={newPortfolio.imageUrl !== ''}
              />
            </div>

            <div className="form-group">
              <label htmlFor="p-desc">Project Description (Optional)</label>
              <input
                id="p-desc"
                type="text"
                value={newPortfolio.description}
                onChange={(e) => setNewPortfolio({ ...newPortfolio, description: e.target.value })}
                placeholder="e.g. Modern fixtures, glass shower"
              />
            </div>

            <div className="form-group">
              <label htmlFor="p-image">Upload Project Photo</label>
              <input
                id="p-image"
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                disabled={uploadingImage}
              />
              {uploadingImage && <div className="text-sm text-secondary">Uploading image...</div>}
              {newPortfolio.imageUrl && (
                <div className="image-preview">
                  <img src={newPortfolio.imageUrl} alt="Preview" />
                </div>
              )}
            </div>

            {portfolioMessage && (
              <div className={`portfolio-feedback ${portfolioMessage.includes('successful') ? 'success' : 'error'}`}>
                {portfolioMessage}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-outline w-100"
              disabled={!newPortfolio.imageUrl || !newPortfolio.title || uploadingImage}
            >
              Add Project to Portfolio
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
