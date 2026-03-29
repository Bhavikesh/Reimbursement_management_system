import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getUsers, createUser, updateUser, deleteUser, getRules, createRule, deleteRule } from '../api';
import toast from 'react-hot-toast';

export default function Admin() {
  const { user: currentUser, company } = useAuth();
  const [users, setUsers] = useState([]);
  const [rules, setRules] = useState([]);
  const [tab, setTab] = useState('users');
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [showCreateRule, setShowCreateRule] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  // User form
  const [userForm, setUserForm] = useState({
    name: '', email: '', password: '', role: 'employee', manager_id: '', is_manager_approver: false,
  });

  // Rule form
  const [ruleForm, setRuleForm] = useState({
    name: '', description: '', rule_type: 'sequential',
    percentage_threshold: '', specific_approver_id: '', steps: [{ approver_id: '', step_order: 1 }],
  });

  useEffect(() => {
    loadUsers();
    loadRules();
  }, []);

  const loadUsers = async () => {
    try { const res = await getUsers(); setUsers(res.data); } catch (err) { console.error(err); }
  };

  const loadRules = async () => {
    try { const res = await getRules(); setRules(res.data); } catch (err) { console.error(err); }
  };

  const managers = users.filter(u => u.role === 'manager' || u.role === 'admin');

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await createUser({
        ...userForm,
        manager_id: userForm.manager_id ? parseInt(userForm.manager_id) : null,
      });
      toast.success('User created');
      setShowCreateUser(false);
      setUserForm({ name: '', email: '', password: '', role: 'employee', manager_id: '', is_manager_approver: false });
      loadUsers();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create user');
    }
  };

  const handleUpdateUser = async (id) => {
    try {
      await updateUser(id, {
        role: editingUser.role,
        manager_id: editingUser.manager_id ? parseInt(editingUser.manager_id) : null,
        is_manager_approver: editingUser.is_manager_approver,
      });
      toast.success('User updated');
      setEditingUser(null);
      loadUsers();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update');
    }
  };

  const handleDeleteUser = async (id) => {
    if (!confirm('Delete this user?')) return;
    try {
      await deleteUser(id);
      toast.success('User removed');
      loadUsers();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Delete failed');
    }
  };

  const addStep = () => {
    setRuleForm(f => ({
      ...f,
      steps: [...f.steps, { approver_id: '', step_order: f.steps.length + 1 }],
    }));
  };

  const removeStep = (idx) => {
    setRuleForm(f => ({
      ...f,
      steps: f.steps.filter((_, i) => i !== idx).map((s, i) => ({ ...s, step_order: i + 1 })),
    }));
  };

  const updateStep = (idx, field, value) => {
    setRuleForm(f => ({
      ...f,
      steps: f.steps.map((s, i) => i === idx ? { ...s, [field]: value } : s),
    }));
  };

  const handleCreateRule = async (e) => {
    e.preventDefault();
    try {
      const data = {
        name: ruleForm.name,
        description: ruleForm.description,
        rule_type: ruleForm.rule_type,
        percentage_threshold: ruleForm.percentage_threshold ? parseInt(ruleForm.percentage_threshold) : null,
        specific_approver_id: ruleForm.specific_approver_id ? parseInt(ruleForm.specific_approver_id) : null,
        steps: ruleForm.steps.map(s => ({ approver_id: parseInt(s.approver_id), step_order: s.step_order })),
      };
      await createRule(data);
      toast.success('Rule created');
      setShowCreateRule(false);
      setRuleForm({ name: '', description: '', rule_type: 'sequential', percentage_threshold: '', specific_approver_id: '', steps: [{ approver_id: '', step_order: 1 }] });
      loadRules();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create rule');
    }
  };

  const handleDeleteRule = async (id) => {
    if (!confirm('Delete this rule?')) return;
    try {
      await deleteRule(id);
      toast.success('Rule deleted');
      loadRules();
    } catch (err) {
      toast.error('Delete failed');
    }
  };

  return (
    <div className="page admin-page">
      <div className="page-header">
        <h1>Admin Panel</h1>
        <p className="text-muted">{company?.name} — {company?.default_currency}</p>
      </div>

      <div className="admin-tabs">
        <button className={`admin-tab ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>
          👥 Users
        </button>
        <button className={`admin-tab ${tab === 'rules' ? 'active' : ''}`} onClick={() => setTab('rules')}>
          📋 Approval Rules
        </button>
      </div>

      {tab === 'users' && (
        <div className="admin-section">
          <div className="section-header">
            <h2>Team Members</h2>
            <button className="btn-primary" onClick={() => setShowCreateUser(true)}>+ Add User</button>
          </div>

          {showCreateUser && (
            <div className="modal-overlay" onClick={() => setShowCreateUser(false)}>
              <div className="modal" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                  <h3>Create User</h3>
                  <button className="btn-close" onClick={() => setShowCreateUser(false)}>✕</button>
                </div>
                <form onSubmit={handleCreateUser} className="modal-form">
                  <div className="form-group">
                    <label>Name *</label>
                    <input type="text" value={userForm.name}
                      onChange={e => setUserForm(f => ({...f, name: e.target.value}))} required />
                  </div>
                  <div className="form-group">
                    <label>Email *</label>
                    <input type="email" value={userForm.email}
                      onChange={e => setUserForm(f => ({...f, email: e.target.value}))} required />
                  </div>
                  <div className="form-group">
                    <label>Password *</label>
                    <input type="password" value={userForm.password}
                      onChange={e => setUserForm(f => ({...f, password: e.target.value}))} required minLength={6} />
                  </div>
                  <div className="form-group">
                    <label>Role *</label>
                    <select value={userForm.role}
                      onChange={e => setUserForm(f => ({...f, role: e.target.value}))}>
                      <option value="employee">Employee</option>
                      <option value="manager">Manager</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Manager</label>
                    <select value={userForm.manager_id}
                      onChange={e => setUserForm(f => ({...f, manager_id: e.target.value}))}>
                      <option value="">No manager</option>
                      {managers.map(m => (
                        <option key={m.id} value={m.id}>{m.name} ({m.role})</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group checkbox-group">
                    <label>
                      <input type="checkbox" checked={userForm.is_manager_approver}
                        onChange={e => setUserForm(f => ({...f, is_manager_approver: e.target.checked}))} />
                      Manager is first approver
                    </label>
                  </div>
                  <button type="submit" className="btn-primary btn-full">Create User</button>
                </form>
              </div>
            </div>
          )}

          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Manager</th>
                  <th>Mgr Approver</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td>{u.name}</td>
                    <td className="text-muted">{u.email}</td>
                    <td><span className={`role-badge role-${u.role}`}>{u.role}</span></td>
                    <td>{u.manager_name || '—'}</td>
                    <td>{u.is_manager_approver ? '✓' : '—'}</td>
                    <td className="action-cell">
                      {u.id !== currentUser.id && (
                        <>
                          <button className="btn-sm btn-secondary" onClick={() => setEditingUser({
                            id: u.id, role: u.role, manager_id: u.manager_id || '',
                            is_manager_approver: u.is_manager_approver
                          })}>Edit</button>
                          <button className="btn-sm btn-reject" onClick={() => handleDeleteUser(u.id)}>Delete</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {editingUser && (
            <div className="modal-overlay" onClick={() => setEditingUser(null)}>
              <div className="modal" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                  <h3>Edit User</h3>
                  <button className="btn-close" onClick={() => setEditingUser(null)}>✕</button>
                </div>
                <div className="modal-form">
                  <div className="form-group">
                    <label>Role</label>
                    <select value={editingUser.role}
                      onChange={e => setEditingUser(u => ({...u, role: e.target.value}))}>
                      <option value="employee">Employee</option>
                      <option value="manager">Manager</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Manager</label>
                    <select value={editingUser.manager_id}
                      onChange={e => setEditingUser(u => ({...u, manager_id: e.target.value}))}>
                      <option value="">No manager</option>
                      {managers.map(m => (
                        <option key={m.id} value={m.id}>{m.name} ({m.role})</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group checkbox-group">
                    <label>
                      <input type="checkbox" checked={editingUser.is_manager_approver}
                        onChange={e => setEditingUser(u => ({...u, is_manager_approver: e.target.checked}))} />
                      Manager is first approver
                    </label>
                  </div>
                  <button className="btn-primary btn-full" onClick={() => handleUpdateUser(editingUser.id)}>
                    Save Changes
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'rules' && (
        <div className="admin-section">
          <div className="section-header">
            <h2>Approval Rules</h2>
            <button className="btn-primary" onClick={() => setShowCreateRule(true)}>+ Add Rule</button>
          </div>

          {showCreateRule && (
            <div className="modal-overlay" onClick={() => setShowCreateRule(false)}>
              <div className="modal modal-lg" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                  <h3>Create Approval Rule</h3>
                  <button className="btn-close" onClick={() => setShowCreateRule(false)}>✕</button>
                </div>
                <form onSubmit={handleCreateRule} className="modal-form">
                  <div className="form-group">
                    <label>Rule Name *</label>
                    <input type="text" value={ruleForm.name}
                      onChange={e => setRuleForm(f => ({...f, name: e.target.value}))} required />
                  </div>
                  <div className="form-group">
                    <label>Description</label>
                    <textarea value={ruleForm.description}
                      onChange={e => setRuleForm(f => ({...f, description: e.target.value}))} rows={2} />
                  </div>
                  <div className="form-group">
                    <label>Rule Type *</label>
                    <select value={ruleForm.rule_type}
                      onChange={e => setRuleForm(f => ({...f, rule_type: e.target.value}))}>
                      <option value="sequential">Sequential</option>
                      <option value="conditional">Conditional</option>
                      <option value="hybrid">Hybrid (Sequential + Conditional)</option>
                    </select>
                  </div>

                  {(ruleForm.rule_type === 'conditional' || ruleForm.rule_type === 'hybrid') && (
                    <>
                      <div className="form-group">
                        <label>Percentage Threshold (%)</label>
                        <input type="number" min="1" max="100" value={ruleForm.percentage_threshold}
                          onChange={e => setRuleForm(f => ({...f, percentage_threshold: e.target.value}))}
                          placeholder="e.g., 60" />
                      </div>
                      <div className="form-group">
                        <label>Specific Approver (auto-approve if they approve)</label>
                        <select value={ruleForm.specific_approver_id}
                          onChange={e => setRuleForm(f => ({...f, specific_approver_id: e.target.value}))}>
                          <option value="">None</option>
                          {managers.map(m => (
                            <option key={m.id} value={m.id}>{m.name} ({m.role})</option>
                          ))}
                        </select>
                      </div>
                    </>
                  )}

                  <div className="form-group">
                    <label>Approval Steps</label>
                    <div className="steps-builder">
                      {ruleForm.steps.map((step, idx) => (
                        <div key={idx} className="step-row">
                          <span className="step-number">Step {step.step_order}</span>
                          <select value={step.approver_id}
                            onChange={e => updateStep(idx, 'approver_id', e.target.value)} required>
                            <option value="">Select approver</option>
                            {managers.map(m => (
                              <option key={m.id} value={m.id}>{m.name} ({m.role})</option>
                            ))}
                          </select>
                          {ruleForm.steps.length > 1 && (
                            <button type="button" className="btn-sm btn-reject" onClick={() => removeStep(idx)}>✕</button>
                          )}
                        </div>
                      ))}
                      <button type="button" className="btn-secondary btn-sm" onClick={addStep}>
                        + Add Step
                      </button>
                    </div>
                  </div>

                  <button type="submit" className="btn-primary btn-full">Create Rule</button>
                </form>
              </div>
            </div>
          )}

          <div className="rules-grid">
            {rules.map(rule => (
              <div key={rule.id} className="rule-card">
                <div className="rule-header">
                  <h3>{rule.name}</h3>
                  <span className={`rule-type-badge rule-type-${rule.rule_type}`}>{rule.rule_type}</span>
                </div>
                {rule.description && <p className="text-muted">{rule.description}</p>}
                {rule.percentage_threshold && (
                  <div className="rule-detail">
                    <span className="text-muted">Threshold:</span>
                    <span className="mono">{rule.percentage_threshold}%</span>
                  </div>
                )}
                {rule.specific_approver_name && (
                  <div className="rule-detail">
                    <span className="text-muted">Auto-approve by:</span>
                    <span>{rule.specific_approver_name}</span>
                  </div>
                )}
                <div className="rule-steps">
                  <span className="text-muted">Steps:</span>
                  {rule.steps?.map(s => (
                    <div key={s.id} className="rule-step-chip">
                      {s.step_order}. {s.approver_name}
                    </div>
                  ))}
                </div>
                <button className="btn-sm btn-reject" onClick={() => handleDeleteRule(rule.id)}>Delete Rule</button>
              </div>
            ))}
            {rules.length === 0 && (
              <p className="text-muted">No approval rules configured. Create one to define your workflow.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
