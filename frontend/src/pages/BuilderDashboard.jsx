import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/auth';

export default function BuilderDashboard() {
  const { user, logout } = useApp();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('projects'); // 'projects' or 'leads'
  const [profile, setProfile] = useState(null);
  const [projects, setProjects] = useState([]);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);

  // Quote Submission Modal state
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState(null);
  const [quoteForm, setQuoteForm] = useState({
    cost: '',
    timeline_estimate: '',
    materials_notes: '',
    warranty_period: ''
  });
  const [submittingQuote, setSubmittingQuote] = useState(false);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      // Fetch builder profile
      const profRes = await apiRequest(`/builders/${user.id}`);
      if (profRes.ok) {
        const profData = await profRes.json();
        setProfile(profData);
      }

      // Fetch active projects (hired)
      const projRes = await apiRequest('/projects/builder');
      if (projRes.ok) {
        const projData = await projRes.json();
        setProjects(projData);
      }

      // Fetch leads
      const leadsRes = await apiRequest('/projects/builder/leads');
      if (leadsRes.ok) {
        const leadsData = await leadsRes.json();
        setLeads(leadsData);
      }
    } catch (err) {
      console.error('Failed to load builder dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  const handleOpenQuoteModal = (lead) => {
    setSelectedLead(lead);
    setQuoteForm({
      cost: '',
      timeline_estimate: lead.desired_timeline || '3 Weeks',
      materials_notes: '',
      warranty_period: '1 Year craftsmanship warranty'
    });
    setQuoteModalOpen(true);
  };

  const handleSubmitQuote = async (e) => {
    e.preventDefault();
    if (!selectedLead || !quoteForm.cost) return;

    try {
      setSubmittingQuote(true);
      const res = await apiRequest('/projects/quotes', {
        method: 'POST',
        body: JSON.stringify({
          project_id: selectedLead.id,
          cost: parseFloat(quoteForm.cost),
          timeline_estimate: quoteForm.timeline_estimate,
          materials_notes: quoteForm.materials_notes,
          warranty_period: quoteForm.warranty_period
        })
      });

      if (res.ok) {
        setQuoteModalOpen(false);
        setSelectedLead(null);
        fetchDashboardData();
      } else {
        alert('Failed to submit quote');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingQuote(false);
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
            <div style={{ fontSize: '2rem' }}>👷</div>
            <div>
              <h4 style={{ margin: 0, fontWeight: 700, color: 'var(--bc-text-primary)' }}>{profile?.business_name || user?.name}</h4>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--bc-accent)', textTransform: 'uppercase' }}>Builder Console</span>
            </div>
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--bc-text-secondary)' }}>{user?.email}</span>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <button 
            className="btn btn-outline" 
            onClick={() => setActiveTab('projects')}
            style={{ justifyContent: 'flex-start', background: activeTab === 'projects' ? 'rgba(30, 42, 56, 0.05)' : 'transparent', borderColor: activeTab === 'projects' ? 'var(--bc-border-active)' : 'transparent' }}
          >
            📋 Active Projects ({projects.length})
          </button>
          <button 
            className="btn btn-outline" 
            onClick={() => setActiveTab('leads')}
            style={{ justifyContent: 'flex-start', background: activeTab === 'leads' ? 'rgba(30, 42, 56, 0.05)' : 'transparent', borderColor: activeTab === 'leads' ? 'var(--bc-border-active)' : 'transparent' }}
          >
            ✉️ Available Leads ({leads.length})
          </button>
          <button className="btn btn-outline" onClick={() => navigate('/dashboard/builder/edit')} style={{ justifyContent: 'flex-start' }}>
            ⚙️ Edit Profile
          </button>
          <button className="btn btn-outline" onClick={() => navigate(`/builders/${user.id}`)} style={{ justifyContent: 'flex-start' }}>
            👤 View Public Page
          </button>
        </nav>

        {profile && (
          <div style={{ background: 'var(--bc-bg-tertiary)', padding: '16px', borderRadius: 'var(--bc-radius-md)', border: '1px solid var(--bc-border)', marginTop: 'auto', fontSize: '0.8rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ color: 'var(--bc-text-secondary)' }}>Verification Status</span>
              {profile.is_verified ? (
                <span style={{ color: 'var(--bc-success)', fontWeight: 700 }}>🛡️ Verified</span>
              ) : (
                <span style={{ color: 'var(--bc-accent)', fontWeight: 700 }}>⚠️ Unverified</span>
              )}
            </div>
            <div style={{ color: 'var(--bc-text-secondary)' }}>Avg Rating: <strong>★ {profile.avg_rating.toFixed(1)}</strong></div>
          </div>
        )}

        <div>
          <button className="btn btn-outline" onClick={handleLogout} style={{ width: '100%', borderColor: 'rgba(239, 68, 68, 0.2)', color: 'var(--bc-danger)' }}>
            🚪 Log Out
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <main style={{ flex: 1, padding: '40px 50px' }}>
        
        {/* Active Projects Tab */}
        {activeTab === 'projects' && (
          <div>
            <header style={{ marginBottom: '32px' }}>
              <h1 className="display-font" style={{ fontSize: '2rem', fontWeight: 700, margin: 0 }}>Active Projects Workspace</h1>
              <p style={{ color: 'var(--bc-text-secondary)', margin: '4px 0 0 0', fontSize: '0.95rem' }}>Open tracking boards to coordinate milestone execution checklists and download design documents.</p>
            </header>

            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '100px' }}>
                <div style={{ width: '40px', height: '40px', border: '4px solid var(--bc-border)', borderTopColor: 'var(--bc-primary-light)', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
              </div>
            ) : projects.length === 0 ? (
              <div style={{ background: 'var(--bc-bg-secondary)', border: '1px solid var(--bc-border)', padding: '60px 40px', borderRadius: 'var(--bc-radius-lg)', textAlign: 'center', boxShadow: 'var(--bc-shadow-sm)' }}>
                <span style={{ fontSize: '3.5rem' }}>👷</span>
                <h3 style={{ margin: '16px 0 8px 0', fontWeight: 700 }}>No hired projects yet</h3>
                <p style={{ color: 'var(--bc-text-secondary)', maxWidth: '400px', margin: '0 auto 24px auto', fontSize: '0.95rem' }}>View matching bidding leads to submit quotes and acquire active projects.</p>
                <button className="btn btn-primary" onClick={() => setActiveTab('leads')}>View Bidding Leads</button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '24px' }}>
                {projects.map((proj) => (
                  <div key={proj.id} className="project-card" style={{ background: 'var(--bc-bg-secondary)', border: '1px solid var(--bc-border)', padding: '24px', borderRadius: 'var(--bc-radius-lg)', boxShadow: 'var(--bc-shadow-sm)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <span style={{ background: 'var(--bc-bg-tertiary)', color: 'var(--bc-primary-light)', fontSize: '0.75rem', fontWeight: 700, padding: '4px 8px', borderRadius: '4px', textTransform: 'uppercase' }}>{proj.project_type}</span>
                      <span className={`badge badge-${proj.status}`} style={{ fontSize: '0.75rem' }}>{proj.status === 'in_progress' ? 'In Progress' : proj.status}</span>
                    </div>
                    <div>
                      <h3 style={{ margin: '0 0 8px 0', fontSize: '1.2rem', fontWeight: 700, color: 'var(--bc-text-primary)' }}>{proj.title}</h3>
                      <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--bc-text-secondary)', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', height: '60px' }}>{proj.description}</p>
                    </div>
                    <button className="btn btn-outline" onClick={() => navigate(`/projects/${proj.id}`)} style={{ width: '100%', marginTop: '8px' }}>
                      Open Tracking Board
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Leads Tab */}
        {activeTab === 'leads' && (
          <div>
            <header style={{ marginBottom: '32px' }}>
              <h1 className="display-font" style={{ fontSize: '2rem', fontWeight: 700, margin: 0 }}>Available Leads Console</h1>
              <p style={{ color: 'var(--bc-text-secondary)', margin: '4px 0 0 0', fontSize: '0.95rem' }}>Review direct invitations from customer owners and available public renovation requests.</p>
            </header>

            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '100px' }}>
                <div style={{ width: '40px', height: '40px', border: '4px solid var(--bc-border)', borderTopColor: 'var(--bc-primary-light)', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
              </div>
            ) : leads.length === 0 ? (
              <div style={{ background: 'var(--bc-bg-secondary)', border: '1px solid var(--bc-border)', padding: '60px 40px', borderRadius: 'var(--bc-radius-lg)', textAlign: 'center', boxShadow: 'var(--bc-shadow-sm)' }}>
                <span style={{ fontSize: '3.5rem' }}>✉️</span>
                <h3 style={{ margin: '16px 0 8px 0', fontWeight: 700 }}>No leads available</h3>
                <p style={{ color: 'var(--bc-text-secondary)', maxWidth: '400px', margin: '0 auto 24px auto', fontSize: '0.95rem' }}>Check back later or wait for customer owners to request direct quote matching.</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '24px' }}>
                {leads.map((lead) => (
                  <div key={lead.id} className="project-card" style={{ background: 'var(--bc-bg-secondary)', border: '1px solid var(--bc-border)', padding: '24px', borderRadius: 'var(--bc-radius-lg)', boxShadow: 'var(--bc-shadow-sm)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <span style={{ background: 'var(--bc-bg-tertiary)', color: 'var(--bc-primary-light)', fontSize: '0.75rem', fontWeight: 700, padding: '4px 8px', borderRadius: '4px', textTransform: 'uppercase' }}>{lead.project_type}</span>
                      <span className="badge badge-warning" style={{ fontSize: '0.75rem', background: 'rgba(244, 163, 0, 0.1)', color: 'var(--bc-accent)' }}>✉️ Active Lead</span>
                    </div>
                    <div>
                      <h3 style={{ margin: '0 0 8px 0', fontSize: '1.2rem', fontWeight: 700, color: 'var(--bc-text-primary)' }}>{lead.title}</h3>
                      <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--bc-text-secondary)', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', height: '60px' }}>{lead.description}</p>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.8rem', color: 'var(--bc-text-muted)', borderTop: '1px solid var(--bc-border)', paddingTop: '12px' }}>
                      <span>📍 Location: <strong>{lead.location}</strong></span>
                      <span>💰 Customer Budget: <strong>{lead.budget_range}</strong></span>
                      <span>📅 Target Timeline: <strong>{lead.desired_timeline}</strong></span>
                    </div>
                    <button className="btn btn-primary" onClick={() => handleOpenQuoteModal(lead)} style={{ width: '100%', marginTop: '8px', background: 'var(--bc-gradient-accent)', color: 'var(--bc-primary)', fontWeight: 700 }}>
                      ✍️ Submit Bidding Quote
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </main>

      {/* Quote Submission Modal */}
      {quoteModalOpen && selectedLead && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'var(--bc-bg-secondary)', border: '1px solid var(--bc-border)', width: '100%', maxWidth: '560px', padding: '35px', borderRadius: 'var(--bc-radius-lg)', boxShadow: 'var(--bc-shadow-lg)', display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div>
              <h2 className="display-font" style={{ margin: 0, fontWeight: 700 }}>Submit Quote Proposal</h2>
              <p style={{ color: 'var(--bc-text-secondary)', fontSize: '0.85rem', margin: '4px 0 0 0' }}>Bidding on <strong>{selectedLead.title}</strong>. Budget: {selectedLead.budget_range}.</p>
            </div>

            <form onSubmit={handleSubmitQuote} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label>Bid Cost / Estimate ($)</label>
                <input 
                  type="number" 
                  placeholder="e.g. 15000" 
                  value={quoteForm.cost} 
                  onChange={(e) => setQuoteForm({ ...quoteForm, cost: e.target.value })} 
                  required 
                />
              </div>

              <div className="form-group">
                <label>Estimated Execution Timeline</label>
                <input 
                  type="text" 
                  placeholder="e.g. 2.5 Weeks" 
                  value={quoteForm.timeline_estimate} 
                  onChange={(e) => setQuoteForm({ ...quoteForm, timeline_estimate: e.target.value })} 
                  required 
                />
              </div>

              <div className="form-group">
                <label>Materials Quality & Scope Notes</label>
                <textarea 
                  placeholder="Detail the materials to be used, quality grade, fixtures, and execution bounds..." 
                  value={quoteForm.materials_notes} 
                  onChange={(e) => setQuoteForm({ ...quoteForm, materials_notes: e.target.value })} 
                  rows={3}
                  required 
                />
              </div>

              <div className="form-group">
                <label>Warranty Period</label>
                <input 
                  type="text" 
                  placeholder="e.g. 1 Year warranty on fixtures" 
                  value={quoteForm.warranty_period} 
                  onChange={(e) => setQuoteForm({ ...quoteForm, warranty_period: e.target.value })} 
                  required 
                />
              </div>

              <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                <button className="btn btn-outline" type="button" onClick={() => setQuoteModalOpen(false)} style={{ flex: 1 }}>
                  Cancel
                </button>
                <button className="btn btn-primary" type="submit" disabled={submittingQuote} style={{ flex: 1 }}>
                  {submittingQuote ? 'Submitting Quote...' : 'Submit Quote'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
