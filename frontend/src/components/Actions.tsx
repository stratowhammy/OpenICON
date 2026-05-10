import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';
import { Target } from 'lucide-react';

export const Actions = () => {
  const { user } = useAuth();
  const role = user?.role;
  const [actions, setActions] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [selectedTarget, setSelectedTarget] = useState<string>('');
  const [isPublic, setIsPublic] = useState(true);

  const fetchData = () => {
    fetch('http://localhost:3002/api/actions')
      .then(res => res.json())
      .then(data => setActions(data));
      
    fetch('http://localhost:3002/api/roles')
      .then(res => res.json())
      .then(data => {
        setRoles(data);
        if (data.length > 0) setSelectedTarget(data[0].id.toString());
      });
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAction = (actionId: number, requiresTarget: boolean) => {
    if (requiresTarget && !selectedTarget) {
      alert("Please select a target country.");
      return;
    }

    fetch(`http://localhost:3002/api/actions/${actionId}/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        userId: user?.id, 
        targetRoleId: requiresTarget ? parseInt(selectedTarget) : null,
        isPublic
      })
    })
    .then(async res => {
      const data = await res.json();
      if (!res.ok) alert(data.error);
      else {
        alert("Action executed! Your personality scores may have shifted.");
        window.location.reload(); // Quick way to refresh user state
      }
    });
  };

  if (role?.is_facilitator) {
    return <div>Facilitators do not take direct actions. Please use the NSA or Admin panels.</div>;
  }

  // Filter actions based on current user personality scores locally for now, 
  // though it should ideally be filtered strictly on the backend.
  // We'll show all and disable the ones that don't match, to tease the user.
  const scores = user?.personality_scores || {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
        <Target size={32} color="var(--accent-primary)" />
        <h2 style={{ margin: 0 }}>Diplomatic & Strategic Actions</h2>
      </div>

      <div className="glass-panel" style={{ marginBottom: '2rem' }}>
        <h3>Action Configuration</h3>
        <div style={{ display: 'flex', gap: '2rem', marginTop: '1rem' }}>
          <div className="form-group" style={{ flex: 1 }}>
            <label className="form-label">Target Country (If Required)</label>
            <select className="form-control" value={selectedTarget} onChange={e => setSelectedTarget(e.target.value)}>
              {roles.filter(r => !r.is_facilitator && r.id !== role?.id).map(r => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ flex: 1 }}>
            <label className="form-label">Broadcast Type</label>
            <select className="form-control" value={isPublic ? 'public' : 'private'} onChange={e => setIsPublic(e.target.value === 'public')}>
              <option value="public">Public (Visible to all in News/NSA)</option>
              <option value="private">Private (Only visible to NSA and Target)</option>
            </select>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem', overflowY: 'auto' }}>
        {actions.map(action => {
          let meetsReqs = true;
          let reqsObj = {};
          try {
            reqsObj = JSON.parse(action.required_scores);
            for (const [axis, req] of Object.entries(reqsObj as any)) {
              const val = scores[axis] || 0;
              if ((req as any).min !== undefined && val < (req as any).min) meetsReqs = false;
              if ((req as any).max !== undefined && val > (req as any).max) meetsReqs = false;
            }
          } catch (e) {}

          return (
            <div key={action.id} className="glass-panel" style={{ opacity: meetsReqs ? 1 : 0.5 }}>
              <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--accent-primary)' }}>{action.name}</h4>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>{action.description}</p>
              
              {!meetsReqs && (
                <div style={{ fontSize: '0.75rem', color: '#fca5a5', marginBottom: '1rem' }}>
                  Your current personality traits do not allow this action.
                </div>
              )}

              <button 
                className="btn btn-primary" 
                style={{ width: '100%' }}
                disabled={!meetsReqs}
                onClick={() => handleAction(action.id, action.requires_target)}
              >
                Execute Action
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
