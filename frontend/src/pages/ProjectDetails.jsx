import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/auth';
import './ProjectDetails.css';

export default function ProjectDetails() {
  const { id } = useParams();
  const { user } = useApp();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [quotes, setQuotes] = useState([]);
  const [recommendedBuilders, setRecommendedBuilders] = useState([]);
  const [invitedBuilders, setInvitedBuilders] = useState({});
  const [budgetChecks, setBudgetChecks] = useState({});
  
  // Post-hire tracking state
  const [activeTab, setActiveTab] = useState('milestones');
  const [milestones, setMilestones] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [messages, setMessages] = useState([]);
  const [payments, setPayments] = useState([]);
  const [hiredBuilder, setHiredBuilder] = useState(null);
  const [hasReviewed, setHasReviewed] = useState(false);

  // Loading / Error states
  const [loading, setLoading] = useState(true);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [loadingQuotes, setLoadingQuotes] = useState(false);
  const [error, setError] = useState(null);

  // Forms state
  const [newMilestone, setNewMilestone] = useState({ title: '', description: '', due_date: '' });
  const [milestoneFormOpen, setMilestoneFormOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [docFile, setDocFile] = useState(null);
  const [docType, setDocType] = useState('Contract');
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [newPayment, setNewPayment] = useState({ milestone_id: '', amount: '' });
  const [paymentFormOpen, setPaymentFormOpen] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);

  const messagesEndRef = useRef(null);

  // Fetch Core Details
  const fetchProjectData = async () => {
    try {
      setLoading(true);
      const res = await apiRequest(`/projects/${id}`);
      if (!res.ok) {
        throw new Error('Project not found or access denied');
      }
      const projData = await res.json();
      setProject(projData);

      // Branching logic based on project status
      if (projData.status === 'open' || projData.status === 'quoted') {
        // Customer pre-hire flows
        if (user?.role === 'customer') {
          fetchRecommendedBuilders();
          fetchQuotes(projData.id);
        }
      } else {
        // Post-hire tracking dashboard flows
        fetchMilestones();
        fetchDocuments();
        fetchMessages();
        fetchPayments();
        resolveHiredBuilder(projData.id);
        checkIfReviewed(projData.id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjectData();
  }, [id, user]);

  // Polling for chat messages
  useEffect(() => {
    if (!project || ['open', 'quoted'].includes(project.status) || activeTab !== 'messages') return;

    const interval = setInterval(() => {
      fetchMessages(true);
    }, 4000);

    return () => clearInterval(interval);
  }, [project, activeTab]);

  // Scroll to bottom of chat
  useEffect(() => {
    if (activeTab === 'messages' && messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activeTab]);

  // Resolve hired builder
  const resolveHiredBuilder = async (projId) => {
    try {
      // Find accepted quote
      const res = await apiRequest(`/projects/${projId}/quotes`);
      if (res.ok) {
        const quotesList = await res.json();
        // Since quotes list might be empty for builders, let's handle safety
        // In our backend, only the customer owner can access project/id/quotes.
        // If current user is a builder, we fetch project detail and get name from there, or fetch reviews
        const accepted = quotesList.find(q => q.status === 'accepted');
        if (accepted) {
          setHiredBuilder(accepted);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Check if customer left review
  const checkIfReviewed = async (projId) => {
    if (user?.role !== 'customer') return;
    try {
      // Query builder reviews
      const res = await apiRequest(`/projects/${projId}/quotes`);
      if (res.ok) {
        const quotesList = await res.json();
        const accepted = quotesList.find(q => q.status === 'accepted');
        if (accepted) {
          const revRes = await apiRequest(`/builders/${accepted.builder_id}/reviews`);
          if (revRes.ok) {
            const reviews = await revRes.json();
            const reviewed = reviews.some(r => r.project_id === parseInt(projId));
            setHasReviewed(reviewed);
          }
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Fetch Recommended Builders
  const fetchRecommendedBuilders = async () => {
    try {
      setLoadingRecs(true);
      const res = await apiRequest(`/projects/${id}/recommended-builders`);
      if (res.ok) {
        const data = await res.json();
        setRecommendedBuilders(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingRecs(false);
    }
  };

  // Fetch Quotes list & run budget checks
  const fetchQuotes = async (projId) => {
    try {
      setLoadingQuotes(true);
      const res = await apiRequest(`/projects/${projId}/quotes`);
      if (res.ok) {
        const data = await res.json();
        setQuotes(data);

        // Run budget check for each quote cost
        data.forEach(async (q) => {
          try {
            const checkRes = await apiRequest(`/projects/${projId}/budget-check`, {
              method: 'POST',
              body: JSON.stringify({ cost: q.cost }),
            });
            if (checkRes.ok) {
              const checkData = await checkRes.json();
              setBudgetChecks(prev => ({ ...prev, [q.id]: checkData }));
            }
          } catch (e) {
            console.error(e);
          }
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingQuotes(false);
    }
  };

  // Invite recommended builder
  const handleInviteBuilder = async (builderId) => {
    try {
      setInvitedBuilders(prev => ({ ...prev, [builderId]: 'sending' }));
      const res = await apiRequest(`/projects/${id}/request-quote`, {
        method: 'POST',
        body: JSON.stringify({ builder_id: builderId })
      });
      if (res.ok) {
        setInvitedBuilders(prev => ({ ...prev, [builderId]: 'invited' }));
      } else {
        const data = await res.json();
        alert(data.detail || 'Failed to send invite');
        setInvitedBuilders(prev => ({ ...prev, [builderId]: 'failed' }));
      }
    } catch (err) {
      console.error(err);
      setInvitedBuilders(prev => ({ ...prev, [builderId]: 'failed' }));
    }
  };

  // Accept a quote
  const handleAcceptQuote = async (quoteId) => {
    if (!window.confirm('Are you sure you want to accept this quote and hire this builder? This will reject all other pending bids.')) return;
    try {
      const res = await apiRequest(`/projects/quotes/${quoteId}/accept`, { method: 'POST' });
      if (res.ok) {
        alert('Builder hired successfully! Your tracking workspace has been initialized.');
        fetchProjectData();
      } else {
        const data = await res.json();
        alert(data.detail || 'Failed to accept quote');
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Mark project completed
  const handleCompleteProject = async () => {
    if (!window.confirm('Mark this project as fully completed? This will freeze tracking and open builder reviews.')) return;
    try {
      const res = await apiRequest(`/projects/${id}/complete`, { method: 'POST' });
      if (res.ok) {
        alert('Project completed! Thank you for using BuildConnect.');
        fetchProjectData();
      } else {
        const data = await res.json();
        alert(data.detail || 'Failed to complete project');
      }
    } catch (err) {
      console.error(err);
    }
  };

  // ── Tracking Tab Handlers ─────────────────────────────────────

  const fetchMilestones = async () => {
    try {
      const res = await apiRequest(`/projects/${id}/milestones`);
      if (res.ok) {
        const data = await res.json();
        setMilestones(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchDocuments = async () => {
    try {
      const res = await apiRequest(`/projects/${id}/documents`);
      if (res.ok) {
        const data = await res.json();
        setDocuments(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchMessages = async (isPoll = false) => {
    try {
      const res = await apiRequest(`/projects/${id}/messages`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data);
      }
    } catch (err) {
      if (!isPoll) console.error(err);
    }
  };

  const fetchPayments = async () => {
    try {
      const res = await apiRequest(`/projects/${id}/payments`);
      if (res.ok) {
        const data = await res.json();
        setPayments(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // ── Builder Actions: Milestones ───────────────────────────────

  const handleAddMilestone = async (e) => {
    e.preventDefault();
    if (!newMilestone.title.trim()) return;
    try {
      const res = await apiRequest(`/projects/${id}/milestones`, {
        method: 'POST',
        body: JSON.stringify(newMilestone),
      });
      if (res.ok) {
        setNewMilestone({ title: '', description: '', due_date: '' });
        setMilestoneFormOpen(false);
        fetchMilestones();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleMilestone = async (mId, currentStatus) => {
    const nextStatus = currentStatus === 'done' ? 'in_progress' : 'done';
    try {
      const res = await apiRequest(`/milestones/${mId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        fetchMilestones();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteMilestone = async (mId) => {
    if (!window.confirm('Delete this milestone checklist item?')) return;
    try {
      const res = await apiRequest(`/milestones/${mId}`, { method: 'DELETE' });
      if (res.ok) {
        fetchMilestones();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // ── Document Upload ───────────────────────────────────────────

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!docFile) return;

    try {
      setUploadingDoc(true);
      const formData = new FormData();
      formData.append('file', docFile);
      formData.append('doc_type', docType);

      const token = localStorage.getItem('buildconnect_token');
      const res = await fetch(`http://localhost:8000/api/projects/${id}/documents`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      if (res.ok) {
        setDocFile(null);
        fetchDocuments();
      } else {
        alert('Failed to upload document');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUploadingDoc(false);
    }
  };

  // ── Post Message ──────────────────────────────────────────────

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    try {
      const res = await apiRequest(`/projects/${id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content: chatInput.trim() })
      });
      if (res.ok) {
        setChatInput('');
        fetchMessages();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // ── Payments Handling ──────────────────────────────────────────

  const handleAddPayment = async (e) => {
    e.preventDefault();
    if (!newPayment.amount) return;
    try {
      const res = await apiRequest(`/projects/${id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          milestone_id: newPayment.milestone_id ? parseInt(newPayment.milestone_id) : null,
          amount: parseFloat(newPayment.amount)
        })
      });
      if (res.ok) {
        setNewPayment({ milestone_id: '', amount: '' });
        setPaymentFormOpen(false);
        fetchPayments();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handlePayInvoice = async (payId) => {
    if (!window.confirm('Simulate paying this milestone payment invoice?')) return;
    try {
      const res = await apiRequest(`/payments/${payId}/pay`, { method: 'POST' });
      if (res.ok) {
        fetchPayments();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // ── Submit Review ──────────────────────────────────────────────

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    try {
      setSubmittingReview(true);
      const res = await apiRequest('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          project_id: parseInt(id),
          rating: parseInt(reviewForm.rating),
          comment: reviewForm.comment
        })
      });
      if (res.ok) {
        alert('Review submitted! Recalculated rating updated.');
        setHasReviewed(true);
        setReviewForm({ rating: 5, comment: '' });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="pd-loading-container">
        <div className="pd-spinner"></div>
        <p>Loading project workspace...</p>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="pd-error-container">
        <h2>⚠️ Error Loading Project</h2>
        <p>{error || 'Project workspace does not exist.'}</p>
        <button className="btn btn-primary" onClick={() => navigate('/dashboard/customer')}>
          Return to Dashboard
        </button>
      </div>
    );
  }

  const isCompleted = project.status === 'completed';
  const isPostHire = ['hired', 'in_progress', 'completed'].includes(project.status);

  return (
    <div className="pd-page">
      {/* ── Page Header ────────────────────────────────────────── */}
      <header className="pd-header container">
        <div>
          <div className="pd-meta-row">
            <span className="pd-project-type">{project.project_type}</span>
            <span className={`pd-status-badge badge-${project.status}`}>
              {project.status === 'in_progress' ? 'In Progress' : project.status}
            </span>
          </div>
          <h1 className="pd-title display-font">{project.title}</h1>
          <p className="pd-desc-text">{project.description}</p>
          <div className="pd-details-row">
            <span>📍 <strong>Location:</strong> {project.location}</span>
            <span>💰 <strong>Budget:</strong> {project.budget_range}</span>
            <span>📅 <strong>Timeline:</strong> {project.desired_timeline}</span>
          </div>
        </div>

        {user?.role === 'customer' && isPostHire && !isCompleted && (
          <button className="btn btn-primary complete-project-btn" onClick={handleCompleteProject}>
            ✔️ Finalize & Complete Project
          </button>
        )}
      </header>

      {/* ── PRE-HIRE VIEW: Recommended Builders & Quote Compare ── */}
      {!isPostHire ? (
        <main className="pd-prehire-container container stagger">
          
          {/* Recommended Builders Section */}
          {user?.role === 'customer' && (
            <section className="pd-section">
              <h2 className="pd-section-title display-font">🤖 Smart-Match Recommended Builders</h2>
              <p className="pd-section-subtitle">Rule-based scoring matchmaker comparing specializations, service locations, and budget ranges.</p>
              
              {loadingRecs ? (
                <div className="pd-sub-loading">Scoring builder matches...</div>
              ) : recommendedBuilders.length === 0 ? (
                <div className="pd-empty-state">No matching builders found in your area.</div>
              ) : (
                <div className="pd-recs-grid">
                  {recommendedBuilders.map((rec) => (
                    <div key={rec.builder_id} className="pd-rec-card glass-card">
                      <div className="pd-rec-header">
                        {rec.thumbnail_url ? (
                          <img src={rec.thumbnail_url} alt={rec.business_name} className="pd-rec-thumb" />
                        ) : (
                          <div className="pd-rec-thumb pd-rec-thumb-placeholder">👷</div>
                        )}
                        <div>
                          <h3 className="pd-rec-name" onClick={() => navigate(`/builders/${rec.builder_id}`)}>{rec.business_name}</h3>
                          <div className="pd-rec-stars">
                            ★ {rec.avg_rating.toFixed(1)} | {rec.years_experience} Yrs Exp
                          </div>
                        </div>
                        {rec.is_verified && (
                          <span className="pd-rec-badge" title="Verified Builder">🛡️ Verified</span>
                        )}
                      </div>
                      <div className="pd-rec-matching">
                        <div className="pd-rec-matching-bar">
                          <div className="pd-rec-matching-fill" style={{ width: `${rec.score * 100}%` }}></div>
                        </div>
                        <span className="pd-rec-matching-score">{Math.round(rec.score * 100)}% Match</span>
                      </div>
                      <button 
                        className={`btn ${invitedBuilders[rec.builder_id] === 'invited' ? 'btn-outline' : 'btn-primary'} pd-rec-btn`}
                        disabled={invitedBuilders[rec.builder_id] === 'sending' || invitedBuilders[rec.builder_id] === 'invited'}
                        onClick={() => handleInviteBuilder(rec.builder_id)}
                      >
                        {invitedBuilders[rec.builder_id] === 'sending' && 'Sending Invite...'}
                        {invitedBuilders[rec.builder_id] === 'invited' && '✔️ Direct Invited'}
                        {!invitedBuilders[rec.builder_id] && '✉️ Request Quote'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Quotes Comparison Table */}
          <section className="pd-section">
            <h2 className="pd-section-title display-font">📊 Bids & Quotes Comparison Sheet</h2>
            {user?.role === 'customer' ? (
              <p className="pd-section-subtitle">Compare builder costs, warranties, materials, and rating aggregates side-by-side.</p>
            ) : (
              <p className="pd-section-subtitle">Bids comparison is visible to the customer owner. Submit quotes from your Leads panel.</p>
            )}

            {user?.role === 'customer' && (
              loadingQuotes ? (
                <div className="pd-sub-loading">Loading received quotes...</div>
              ) : quotes.length === 0 ? (
                <div className="pd-empty-state">
                  <h4>No quotes submitted yet</h4>
                  <p>Request quotes from matching builders above to collect cost estimates.</p>
                </div>
              ) : (
                <div className="pd-comparison-table-wrapper">
                  <table className="pd-comparison-table">
                    <thead>
                      <tr>
                        <th>Builder Details</th>
                        <th>Bid Cost</th>
                        <th>Market budget check</th>
                        <th>Est. Timeline</th>
                        <th>Materials & Notes</th>
                        <th>Warranty Period</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {quotes.map((q) => {
                        const check = budgetChecks[q.id];
                        return (
                          <tr key={q.id}>
                            <td>
                              <div className="pd-table-builder">
                                <span className="pd-table-builder-name">{q.builder_name}</span>
                                <span className="pd-table-builder-stars">★ {q.builder_rating.toFixed(1)}</span>
                              </div>
                            </td>
                            <td>
                              <span className="pd-table-cost">${q.cost.toLocaleString()}</span>
                            </td>
                            <td>
                              {check ? (
                                <span className={`budget-flag flag-${check.status.replace(/\s+/g, '-')}`}>
                                  {check.status}
                                </span>
                              ) : (
                                <span className="budget-flag">Checking...</span>
                              )}
                            </td>
                            <td>{q.timeline_estimate}</td>
                            <td className="pd-table-notes">{q.materials_notes || '—'}</td>
                            <td>{q.warranty_period || '—'}</td>
                            <td>
                              <button className="btn btn-primary btn-sm" onClick={() => handleAcceptQuote(q.id)}>
                                Hire Builder
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </section>
        </main>
      ) : (
        
        /* ── POST-HIRE VIEW: Tracking Workspace Tabs ──────────────── */
        <main className="pd-posthire-container container">
          <div className="pd-tab-navigation">
            <button className={`pd-tab-btn ${activeTab === 'milestones' ? 'active' : ''}`} onClick={() => setActiveTab('milestones')}>
              📋 Milestones Checklist
            </button>
            <button className={`pd-tab-btn ${activeTab === 'documents' ? 'active' : ''}`} onClick={() => setActiveTab('documents')}>
              📁 Document Locker
            </button>
            <button className={`pd-tab-btn ${activeTab === 'messages' ? 'active' : ''}`} onClick={() => setActiveTab('messages')}>
              💬 Messages Chat
            </button>
            <button className={`pd-tab-btn ${activeTab === 'payments' ? 'active' : ''}`} onClick={() => setActiveTab('payments')}>
              💳 Payments Log
            </button>
          </div>

          <div className="pd-tab-content glass-card">
            
            {/* ── TAB 1: Milestones ────────────────────────────────── */}
            {activeTab === 'milestones' && (
              <div className="pd-milestones-tab">
                <div className="pd-tab-header">
                  <div>
                    <h3 className="pd-tab-title">Project Execution Checklist</h3>
                    <p className="pd-tab-desc">Step-by-step progress tracking for structural framing, permit compliance, and final inspections.</p>
                  </div>
                  {user?.role === 'builder' && (
                    <button className="btn btn-primary btn-sm" onClick={() => setMilestoneFormOpen(!milestoneFormOpen)}>
                      {milestoneFormOpen ? 'Cancel' : '➕ Add Milestone'}
                    </button>
                  )}
                </div>

                {milestoneFormOpen && user?.role === 'builder' && (
                  <form className="pd-milestone-form" onSubmit={handleAddMilestone}>
                    <div className="form-group">
                      <label>Milestone Title</label>
                      <input 
                        type="text" 
                        placeholder="e.g. Rough-in Plumbing inspect" 
                        value={newMilestone.title} 
                        onChange={(e) => setNewMilestone({ ...newMilestone, title: e.target.value })} 
                        required 
                      />
                    </div>
                    <div className="form-group">
                      <label>Description & Scope</label>
                      <textarea 
                        placeholder="Describe details, structural components, inspect requirements" 
                        value={newMilestone.description} 
                        onChange={(e) => setNewMilestone({ ...newMilestone, description: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label>Due Date</label>
                      <input 
                        type="date" 
                        value={newMilestone.due_date} 
                        onChange={(e) => setNewMilestone({ ...newMilestone, due_date: e.target.value })} 
                      />
                    </div>
                    <button className="btn btn-primary" type="submit">Submit Milestone</button>
                  </form>
                )}

                {milestones.length === 0 ? (
                  <div className="pd-empty-state">No milestones logged yet.</div>
                ) : (
                  <div className="pd-milestone-timeline">
                    {milestones.map((m) => (
                      <div key={m.id} className={`pd-milestone-card ${m.status === 'done' ? 'done' : ''}`}>
                        <div className="pd-milestone-check-col">
                          <input 
                            type="checkbox" 
                            checked={m.status === 'done'} 
                            disabled={user?.role !== 'builder'}
                            onChange={() => handleToggleMilestone(m.id, m.status)} 
                          />
                        </div>
                        <div className="pd-milestone-info">
                          <h4 className="pd-milestone-card-title">{m.title}</h4>
                          {m.description && <p className="pd-milestone-card-desc">{m.description}</p>}
                          <div className="pd-milestone-meta">
                            {m.due_date && <span>📅 Due: {m.due_date}</span>}
                            {m.status === 'done' && m.completed_at && (
                              <span className="pd-completed-badge">✔️ Complete: {new Date(m.completed_at).toLocaleDateString()}</span>
                            )}
                          </div>
                        </div>
                        {user?.role === 'builder' && (
                          <button className="pd-milestone-delete" onClick={() => handleDeleteMilestone(m.id)}>
                            🗑️
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Leave a Review section on milestones page */}
                {isCompleted && user?.role === 'customer' && (
                  <div className="pd-review-box">
                    <h3 className="display-font">⭐ Leave Builder Feedback</h3>
                    <p>Share your review of {hiredBuilder?.builder_name} to inform future customers.</p>
                    
                    {hasReviewed ? (
                      <div className="pd-review-success">✔️ Review successfully recorded. Thank you for your feedback!</div>
                    ) : (
                      <form onSubmit={handleSubmitReview} className="pd-review-form">
                        <div className="form-group">
                          <label>Star Rating (1 to 5)</label>
                          <select 
                            value={reviewForm.rating} 
                            onChange={(e) => setReviewForm({ ...reviewForm, rating: parseInt(e.target.value) })}
                          >
                            <option value="5">⭐⭐⭐⭐⭐ (5/5)</option>
                            <option value="4">⭐⭐⭐⭐ (4/5)</option>
                            <option value="3">⭐⭐⭐ (3/5)</option>
                            <option value="2">⭐⭐ (2/5)</option>
                            <option value="1">⭐ (1/5)</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label>Comment / Review Notes</label>
                          <textarea 
                            placeholder="Write your feedback on speed, cost alignment, clean-up, and design accuracy..." 
                            value={reviewForm.comment}
                            onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                            required
                          />
                        </div>
                        <button className="btn btn-primary" type="submit" disabled={submittingReview}>
                          {submittingReview ? 'Submitting...' : 'Post Review'}
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ── TAB 2: Documents ────────────────────────────────── */}
            {activeTab === 'documents' && (
              <div className="pd-documents-tab">
                <div className="pd-tab-header">
                  <div>
                    <h3 className="pd-tab-title">Shared Document Locker</h3>
                    <p className="pd-tab-desc">Access building plans, local council permits, blueprints, and progress site photographs.</p>
                  </div>
                </div>

                <form className="pd-doc-upload-form" onSubmit={handleUploadDocument}>
                  <div className="form-group">
                    <label>Document Category</label>
                    <select value={docType} onChange={(e) => setDocType(e.target.value)}>
                      <option value="Contract">Contract / Signed Agreement</option>
                      <option value="Permit">Building Council Permit</option>
                      <option value="Blueprint">Architect Blueprint / CAD</option>
                      <option value="Photo">Site Progress Photo</option>
                      <option value="Receipt">Payment Receipt / Invoice</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Select File</label>
                    <input 
                      type="file" 
                      onChange={(e) => setDocFile(e.target.files[0])} 
                      required 
                    />
                  </div>
                  <button className="btn btn-primary" type="submit" disabled={uploadingDoc || !docFile}>
                    {uploadingDoc ? 'Uploading...' : '📁 Upload Document'}
                  </button>
                </form>

                <div className="pd-doc-list">
                  <h4 className="pd-sub-heading">Uploaded Files Locker</h4>
                  {documents.length === 0 ? (
                    <div className="pd-empty-state">No documents uploaded yet.</div>
                  ) : (
                    <div className="pd-doc-grid">
                      {documents.map((d) => (
                        <div key={d.id} className="pd-doc-card">
                          <div className="pd-doc-icon">
                            {d.doc_type === 'Photo' ? '🖼️' : '📄'}
                          </div>
                          <div className="pd-doc-details">
                            <span className="pd-doc-type-badge">{d.doc_type}</span>
                            <h5 className="pd-doc-name">{d.file_name}</h5>
                            <span className="pd-doc-meta">By {d.uploader_name} on {new Date(d.uploaded_at).toLocaleDateString()}</span>
                          </div>
                          <a href={d.file_url} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm pd-doc-download">
                            ⬇️ Open
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── TAB 3: Messages ─────────────────────────────────── */}
            {activeTab === 'messages' && (
              <div className="pd-messages-tab">
                <div className="pd-tab-header">
                  <div>
                    <h3 className="pd-tab-title">Platform Messaging Feed</h3>
                    <p className="pd-tab-desc">Send communications here to create an audited audit-trail, replacing scattered WhatsApp streams.</p>
                  </div>
                </div>

                <div className="pd-chat-container">
                  {messages.length === 0 ? (
                    <div className="pd-chat-empty">No messages sent yet. Send a greeting to start communicating!</div>
                  ) : (
                    <div className="pd-chat-messages">
                      {messages.map((m) => {
                        const isMe = m.sender_name === user?.name;
                        return (
                          <div key={m.id} className={`pd-chat-bubble-wrapper ${isMe ? 'chat-me' : 'chat-other'}`}>
                            <div className="pd-chat-bubble-meta">
                              <strong>{m.sender_name}</strong> • {new Date(m.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                            <div className="pd-chat-bubble">
                              {m.content}
                            </div>
                          </div>
                        );
                      })}
                      <div ref={messagesEndRef} />
                    </div>
                  )}
                </div>

                <form className="pd-chat-input-row" onSubmit={handleSendMessage}>
                  <input 
                    type="text" 
                    placeholder="Type message to sync with builder/owner..." 
                    value={chatInput} 
                    onChange={(e) => setChatInput(e.target.value)} 
                    required 
                  />
                  <button className="btn btn-primary" type="submit">💬 Send</button>
                </form>
              </div>
            )}

            {/* ── TAB 4: Payments ─────────────────────────────────── */}
            {activeTab === 'payments' && (
              <div className="pd-payments-tab">
                <div className="pd-tab-header">
                  <div>
                    <h3 className="pd-tab-title">Progress Payments Ledger</h3>
                    <p className="pd-tab-desc">Builder tracks billing values, and the customer owner simulates final bank transfers here.</p>
                  </div>
                  {user?.role === 'builder' && (
                    <button className="btn btn-primary btn-sm" onClick={() => setPaymentFormOpen(!paymentFormOpen)}>
                      {paymentFormOpen ? 'Cancel' : '💰 Log Payment Request'}
                    </button>
                  )}
                </div>

                {paymentFormOpen && user?.role === 'builder' && (
                  <form className="pd-payment-form" onSubmit={handleAddPayment}>
                    <div className="form-group">
                      <label>Link to Milestone</label>
                      <select 
                        value={newPayment.milestone_id} 
                        onChange={(e) => setNewPayment({ ...newPayment, milestone_id: e.target.value })}
                      >
                        <option value="">General Deposit (No linked milestone)</option>
                        {milestones.map(m => (
                          <option key={m.id} value={m.id}>{m.title}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Invoiced Value ($)</label>
                      <input 
                        type="number" 
                        placeholder="e.g. 5000" 
                        value={newPayment.amount} 
                        onChange={(e) => setNewPayment({ ...newPayment, amount: e.target.value })} 
                        required 
                      />
                    </div>
                    <button className="btn btn-primary" type="submit">Log Invoice Request</button>
                  </form>
                )}

                {payments.length === 0 ? (
                  <div className="pd-empty-state">No payment items logged.</div>
                ) : (
                  <div className="pd-payments-table-wrapper">
                    <table className="pd-payments-table">
                      <thead>
                        <tr>
                          <th>Invoiced Item / Milestone</th>
                          <th>Amount</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payments.map((p) => (
                          <tr key={p.id}>
                            <td>
                              <strong>{p.milestone_title}</strong>
                            </td>
                            <td>${p.amount.toLocaleString()}</td>
                            <td>
                              <span className={`badge ${p.status === 'paid' ? 'badge-success' : 'badge-warning'}`}>
                                {p.status === 'paid' ? 'Paid' : 'Pending Invoice'}
                              </span>
                            </td>
                            <td>
                              {p.status === 'pending' && user?.role === 'customer' ? (
                                <button className="btn btn-outline btn-sm" onClick={() => handlePayInvoice(p.id)}>
                                  💳 Pay Now
                                </button>
                              ) : p.status === 'paid' && p.paid_at ? (
                                <span className="pd-payment-date">Paid on {new Date(p.paid_at).toLocaleDateString()}</span>
                              ) : (
                                <span className="text-muted">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

          </div>
        </main>
      )}
    </div>
  );
}
