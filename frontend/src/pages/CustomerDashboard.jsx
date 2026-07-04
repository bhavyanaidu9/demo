import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/auth';
import './Placeholder.css'; // Leverage variables

export default function CustomerDashboard() {
  const { user, logout } = useApp();
  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [postModalOpen, setPostModalOpen] = useState(false);

  // New Project Form state
  const [form, setForm] = useState({
    title: '',
    description: '',
    project_type: 'renovation',
    location: '',
    budget_range: '$10,000 - $20,000',
    desired_timeline: '4 Weeks'
  });
  const [posting, setPosting] = useState(false);

  const fetchProjects = async () => {
    try {
      setLoading(true);
      const res = await apiRequest('/projects/customer');
      if (res.ok) {
        const data = await res.json();
        setProjects(data);
      }
    } catch (err) {
      console.error('Failed to load customer projects:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const handlePostProject = async (e) => {
    e.preventDefault();
    try {
      setPosting(true);
      const res = await apiRequest('/projects', {
        method: 'POST',
        body: JSON.stringify(form)
      });
      if (res.ok) {
        setPostModalOpen(false);
        setForm({
          title: '',
          description: '',
          project_type: 'renovation',
          location: '',
          budget_range: '$10,000 - $20,000',
          desired_timeline: '4 Weeks'
        });
        fetchProjects();
      } else {
        alert('Failed to post project');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setPosting(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="dashboard-container" style={{ paddingTop: '100px', display: 'flex', minHeight: '100vh', background: 'var(--bc-bg-primary)' }}>
      {/* Sidebar Nav */}
      <aside className="dashboard-sidebar" style={{ width: '280px', background: 'var(--bc-bg-secondary)', borderRight: '1px solid var(--bc-border)', padding: '30px 24px', display: 'flex', flexDirection: 'column', gap: '32px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
            <div style={{ fontSize: '2rem' }}>👤</div>
            <div>
              <h4 style={{ margin: 0, fontWeight: 700, color: 'var(--bc-text-primary)' }}>{user?.name}</h4>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--bc-accent)', textTransform: 'uppercase' }}>Customer Account</span>
            </div>
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--bc-text-secondary)' }}>{user?.email}</span>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <button className="btn btn-outline" style={{ justifyContent: 'flex-start', background: 'rgba(30, 42, 56, 0.05)', borderColor: 'var(--bc-border-active)' }}>
            📁 Active Projects
          </button>
          <button className="btn btn-outline" onClick={() => navigate('/builders')} style={{ justifyContent: 'flex-start' }}>
            🔍 Discover Builders
          </button>
        </nav>

        <div style={{ marginTop: 'auto' }}>
          <button className="btn btn-outline" onClick={handleLogout} style={{ width: '100%', borderColor: 'rgba(239, 68, 68, 0.2)', color: 'var(--bc-danger)' }}>
            🚪 Log Out
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <main style={{ flex: 1, padding: '40px 50px' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
          <div>
            <h1 className="display-font" style={{ fontSize: '2rem', fontWeight: 700, margin: 0 }}>My Projects Feed</h1>
            <p style={{ color: 'var(--bc-text-secondary)', margin: '4px 0 0 0', fontSize: '0.95rem' }}>Post design requirements and coordinate construction timelines with matching builders.</p>
          </div>
          <button className="btn btn-primary" onClick={() => setPostModalOpen(true)} style={{ background: 'var(--bc-gradient-accent)', color: 'var(--bc-primary)', fontWeight: 700 }}>
            ➕ Post a Project
          </button>
        </header>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '100px' }}>
            <div className="spinner-loader" style={{ width: '40px', height: '40px', border: '4px solid var(--bc-border)', borderTopColor: 'var(--bc-primary-light)', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
          </div>
        ) : projects.length === 0 ? (
          <div style={{ background: 'var(--bc-bg-secondary)', border: '1px solid var(--bc-border)', padding: '60px 40px', borderRadius: 'var(--bc-radius-lg)', textAlign: 'center', boxShadow: 'var(--bc-shadow-sm)' }}>
            <span style={{ fontSize: '3.5rem' }}>📋</span>
            <h3 style={{ margin: '16px 0 8px 0', fontWeight: 700 }}>No projects posted yet</h3>
            <p style={{ color: 'var(--bc-text-secondary)', maxWidth: '400px', margin: '0 auto 24px auto', fontSize: '0.95rem' }}>Create a project brief to smart-match with verified builders and receive cost quotations.</p>
            <button className="btn btn-primary" onClick={() => setPostModalOpen(true)}>Post Your First Project</button>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '24px' }}>
            {projects.map((proj) => (
              <div key={proj.id} className="project-card" style={{ background: 'var(--bc-bg-secondary)', border: '1px solid var(--bc-border)', padding: '24px', borderRadius: 'var(--bc-radius-lg)', boxShadow: 'var(--bc-shadow-sm)', transition: 'all 0.25s ease', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <span style={{ background: 'var(--bc-bg-tertiary)', color: 'var(--bc-primary-light)', fontSize: '0.75rem', fontWeight: 700, padding: '4px 8px', borderRadius: '4px', textTransform: 'uppercase' }}>{proj.project_type}</span>
                  <span className={`badge badge-${proj.status}`} style={{ fontSize: '0.75rem' }}>{proj.status === 'in_progress' ? 'In Progress' : proj.status}</span>
                </div>
                <div>
                  <h3 style={{ margin: '0 0 8px 0', fontSize: '1.2rem', fontWeight: 700, color: 'var(--bc-text-primary)' }}>{proj.title}</h3>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--bc-text-secondary)', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', height: '60px' }}>{proj.description}</p>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.8rem', color: 'var(--bc-text-muted)', borderTop: '1px solid var(--bc-border)', paddingTop: '12px' }}>
                  <span>📍 Location: <strong>{proj.location}</strong></span>
                  <span>💰 Budget Target: <strong>{proj.budget_range}</strong></span>
                  <span>📅 Desire Timeline: <strong>{proj.desired_timeline}</strong></span>
                </div>
                <button className="btn btn-outline btn-sm" onClick={() => navigate(`/projects/${proj.id}`)} style={{ width: '100%', marginTop: '8px' }}>
                  Manage Project Workspace
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Post Project Modal */}
      {postModalOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'var(--bc-bg-secondary)', border: '1px solid var(--bc-border)', width: '100%', maxWidth: '560px', padding: '35px', borderRadius: 'var(--bc-radius-lg)', boxShadow: 'var(--bc-shadow-lg)', display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div>
              <h2 className="display-font" style={{ margin: 0, fontWeight: 700 }}>Post Project Brief</h2>
              <p style={{ color: 'var(--bc-text-secondary)', fontSize: '0.85rem', margin: '4px 0 0 0' }}>Provide design guidelines and specifications to calculate smart builder scores.</p>
            </div>

            <form onSubmit={handlePostProject} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label>Project Title / Brief</label>
                <input 
                  type="text" 
                  placeholder="e.g. Modern Bathroom Remodeling" 
                  value={form.title} 
                  onChange={(e) => setForm({ ...form, title: e.target.value })} 
                  required 
                />
              </div>

              <div className="form-group">
                <label>Detailed Description</label>
                <textarea 
                  placeholder="Describe your design choices, material quality, and scope of work..." 
                  value={form.description} 
                  onChange={(e) => setForm({ ...form, description: e.target.value })} 
                  rows={4}
                  required 
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label>Project Classification</label>
                  <select value={form.project_type} onChange={(e) => setForm({ ...form, project_type: e.target.value })}>
                    <option value="renovation">Renovation</option>
                    <option value="residential">Residential Build</option>
                    <option value="commercial">Commercial Space</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Location / City</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Portland" 
                    value={form.location} 
                    onChange={(e) => setForm({ ...form, location: e.target.value })} 
                    required 
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label>Target Budget Range</label>
                  <select value={form.budget_range} onChange={(e) => setForm({ ...form, budget_range: e.target.value })}>
                    <option value="$5,000 - $10,000">$5,000 - $10,000</option>
                    <option value="$10,000 - $20,000">$10,000 - $20,000</option>
                    <option value="$20,000 - $40,000">$20,000 - $40,000</option>
                    <option value="$40,000 - $80,000">$40,000 - $80,000</option>
                    <option value="$80,000+">$80,000+</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Timeline Target</label>
                  <select value={form.desired_timeline} onChange={(e) => setForm({ ...form, desired_timeline: e.target.value })}>
                    <option value="2 Weeks">2 Weeks</option>
                    <option value="4 Weeks">4 Weeks</option>
                    <option value="2 Months">2 Months</option>
                    <option value="4 Months">4 Months</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                <button className="btn btn-outline" type="button" onClick={() => setPostModalOpen(false)} style={{ flex: 1 }}>
                  Cancel
                </button>
                <button className="btn btn-primary" type="submit" disabled={posting} style={{ flex: 1 }}>
                  {posting ? 'Posting Brief...' : 'Publish Brief'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
