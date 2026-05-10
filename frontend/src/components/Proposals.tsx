import React, { useState, useEffect } from 'react';
import { socket } from '../socket';
import { useAuth } from '../AuthContext';

export const Proposals = () => {
  const { user } = useAuth();
  const role = user?.role;
  const [proposals, setProposals] = useState<any[]>([]);
  const [isDrafting, setIsDrafting] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');

  const fetchProposals = () => {
    fetch('http://localhost:3002/api/proposals')
      .then(res => res.json())
      .then(data => setProposals(data));
  };

  useEffect(() => {
    fetchProposals();
    
    const handleUpdate = () => {
      fetchProposals();
    };
    
    socket.on('proposals_updated', handleUpdate);
    return () => {
      socket.off('proposals_updated', handleUpdate);
    };
  }, []);

  const handleCreateProposal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle || !draftContent || !role) return;
    
    socket.emit('create_proposal', {
      title: draftTitle,
      content: draftContent,
      sponsor_id: role.id
    });
    
    setIsDrafting(false);
    setDraftTitle('');
    setDraftContent('');
  };

  const handleVote = (proposalId: number, vote: string) => {
    if (!role) return;
    socket.emit('vote_proposal', {
      proposal_id: proposalId,
      role_id: role.id,
      vote
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Treaties & Proposals</h2>
        {!role?.is_facilitator && (
          <button className="btn btn-primary" onClick={() => setIsDrafting(!isDrafting)}>
            {isDrafting ? 'Cancel Draft' : '+ Draft Proposal'}
          </button>
        )}
      </div>

      {isDrafting && (
        <div className="glass-panel">
          <h3>Draft New Proposal</h3>
          <form onSubmit={handleCreateProposal} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Title</label>
              <input type="text" className="form-control" value={draftTitle} onChange={e => setDraftTitle(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Treaty Content</label>
              <textarea className="form-control" rows={5} value={draftContent} onChange={e => setDraftContent(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-success" style={{ alignSelf: 'flex-start' }}>Submit Proposal to Floor</button>
          </form>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(400px, 1fr))', gap: '1.5rem', overflowY: 'auto' }}>
        {proposals.map(p => {
          const myVote = p.votes?.find((v: any) => v.role_id === role?.id)?.vote;
          const yesCount = p.votes?.filter((v: any) => v.vote === 'yes').length || 0;
          const noCount = p.votes?.filter((v: any) => v.vote === 'no').length || 0;
          const abstainCount = p.votes?.filter((v: any) => v.vote === 'abstain').length || 0;
          
          return (
            <div key={p.id} className="glass-panel" style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                <h3 style={{ margin: 0 }}>{p.title}</h3>
                <span className="badge badge-primary">{p.status.toUpperCase()}</span>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Sponsor: {p.sponsor_name} • {new Date(p.timestamp).toLocaleDateString()}</p>
              
              <div style={{ margin: '1rem 0', padding: '1rem', backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 'var(--border-radius)', flex: 1 }}>
                {p.content}
              </div>

              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem', fontSize: '0.85rem' }}>
                  <span style={{ color: 'var(--accent-success)' }}>Yes: {yesCount}</span>
                  <span style={{ color: 'var(--accent-danger)' }}>No: {noCount}</span>
                  <span style={{ color: 'var(--text-secondary)' }}>Abstain: {abstainCount}</span>
                </div>
                
                {!role?.is_facilitator && (
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button 
                      className={`btn ${myVote === 'yes' ? 'btn-success' : 'btn-ghost'}`} 
                      style={{ flex: 1, padding: '0.5rem' }}
                      onClick={() => handleVote(p.id, 'yes')}
                    >Yes</button>
                    <button 
                      className={`btn ${myVote === 'no' ? 'btn-danger' : 'btn-ghost'}`} 
                      style={{ flex: 1, padding: '0.5rem' }}
                      onClick={() => handleVote(p.id, 'no')}
                    >No</button>
                    <button 
                      className={`btn ${myVote === 'abstain' ? 'btn-primary' : 'btn-ghost'}`} 
                      style={{ flex: 1, padding: '0.5rem' }}
                      onClick={() => handleVote(p.id, 'abstain')}
                    >Abstain</button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {proposals.length === 0 && (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
            No proposals on the floor.
          </div>
        )}
      </div>
    </div>
  );
};
