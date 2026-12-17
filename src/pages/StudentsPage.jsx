import { useMemo, useState, useEffect } from 'react';
import Modal from '../components/Modal';
import CollapsibleSection from '../components/CollapsibleSection';
import { getStudents, createStudent, getParents, getClasses, getUsers, updateStudent, deleteStudent } from '../api';
import { isAccountActive } from '../accountStatus';
import { birthDatePayload, getDateOfBirth, normalizePersonAge } from '../personAge';

const normalizeEmail = (email) => (email || '').trim().toLowerCase();
const getList = (data, key) => {
  const candidates = [data?.[key], data?.data?.[key], data?.data, data];
  return candidates.find(Array.isArray) || [];
};

const EMPTY_FORM = { firstName: '', lastName: '', parentId: '', classesId: '', gender: '', dateOfBirth: '' };

const normalizeStudent = (student) => normalizePersonAge(student);

function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [parents, setParents] = useState([]);
  const [activeParentIds, setActiveParentIds] = useState(new Set());
  const [classes, setClasses] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    setLoading(true);

    // allSettled: one failing call no longer blocks the others, and the error names the one that failed.
    Promise.allSettled([getStudents(), getParents(), getClasses(), getUsers()])
      .then(([studentsRes, parentsRes, classesRes, usersRes]) => {
        if (!mounted) return;

        const failed = [
          studentsRes.status === 'rejected' && 'students',
          parentsRes.status === 'rejected' && 'parents',
          classesRes.status === 'rejected' && 'classes',
          usersRes.status === 'rejected' && 'users',
        ].filter(Boolean);
        setError(failed.length ? `Could not load: ${failed.join(', ')}.` : '');

        const data = (r) => (r.status === 'fulfilled' ? r.value.data : null);

        setStudents(getList(data(studentsRes), 'students').map(normalizeStudent));
        const parentList = getList(data(parentsRes), 'parents');
        const usersByEmail = new Map(
          getList(data(usersRes), 'users')
            .filter((user) => user?.email)
            .map((user) => [normalizeEmail(user.email), user])
        );
        setParents(parentList);
        setActiveParentIds(new Set(parentList
          .filter((parent) => {
            const linkedUser = usersByEmail.get(normalizeEmail(parent.email));
            return [
              linkedUser,
              parent.user,
              parent.account,
              parent.userAccount,
              parent,
            ].some((account) => isAccountActive(account));
          })
          .map((parent) => String(parent.parentId ?? parent.id))));
        setClasses(getList(data(classesRes), 'classes'));
      })
      .finally(() => mounted && setLoading(false));

    return () => { mounted = false; };
  }, []);

  const activeParents = parents.filter((parent) =>
    activeParentIds.has(String(parent.parentId ?? parent.id))
  );

  const filteredStudents = useMemo(() => {
    const q = search.toLowerCase();
    return students.filter((s) => [
      `${s.firstName || ''} ${s.lastName || ''}`,
      s.className,
      s.parentFirstName,
    ].join(' ').toLowerCase().includes(q));
  }, [search, students]);

  const resetForm = () => setForm(EMPTY_FORM);

  const openCreateModal = () => {
    resetForm();
    setEditingId(null);
    setError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingId(null);
    setError('');
  };

  const beginEdit = (student) => {
    setForm({
      firstName: student.firstName || '',
      lastName: student.lastName || '',
      parentId: student.parentId || student.parentId === 0 ? String(student.parentId) : '',
      classesId: student.classesId || student.classesId === 0 ? String(student.classesId) : '',
      gender: student.gender || '',
      dateOfBirth: getDateOfBirth(student),
    });
    setEditingId(student.studentId);
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (!form.parentId) {
      setError('Select a parent.');
      return;
    }
    if (!activeParentIds.has(String(form.parentId))) {
      setError('Only parents with activated accounts can be assigned to a student.');
      return;
    }
    if (!form.classesId) {
      setError('Select a class.');
      return;
    }
    if (!form.dateOfBirth) {
      setError('Enter the date of birth.');
      return;
    }

    setSubmitting(true);
    setError('');

    const payload = {
      firstName: form.firstName,
      lastName: form.lastName,
      parentId: Number(form.parentId),
      classesId: Number(form.classesId),
      gender: form.gender,
      ...birthDatePayload(form.dateOfBirth),
    };

    try {
      if (editingId) {
        const res = await updateStudent(editingId, payload);
        setStudents((current) => current.map((s) => (
          s.studentId === editingId
            ? normalizeStudent({
              ...payload,
              ...res.data,
              dateOfBirth: getDateOfBirth(res.data) || payload.dateOfBirth,
              age: res.data?.age ?? payload.age,
            })
            : s
        )));
        setEditingId(null);
      } else {
        const res = await createStudent(payload);
        setStudents((current) => [
          normalizeStudent({
            ...payload,
            ...res.data,
            dateOfBirth: getDateOfBirth(res.data) || payload.dateOfBirth,
            age: res.data?.age ?? payload.age,
          }),
          ...current,
        ]);
      }
      resetForm();
      setModalOpen(false);
    } catch (err) {
      setError(err.response?.data?.message || (editingId ? 'Could not update student' : 'Could not create student'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (studentId) => {
    if (!window.confirm('Delete this student?')) return;
    try {
      await deleteStudent(studentId);
      setStudents((current) => current.filter((s) => s.studentId !== studentId));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete student');
    }
  };

  return (
    <div className="page-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Academics</p>
          <h2>Students</h2>
          <p className="muted">Choose a class when adding or editing a student. Class rosters appear on the Classes page.</p>
        </div>
        <button onClick={openCreateModal}>Add Student</button>
      </div>

      <div className="toolbar">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search students" />
      </div>

      {error && !modalOpen && <p style={{ color: '#c0392b' }}>{error}</p>}

      <CollapsibleSection title="Student roster" subtitle="Hide or show the student list as needed" defaultOpen>
        <div className="grid-3">
          {loading ? (
            <p>Loading students…</p>
          ) : filteredStudents.length === 0 ? (
            <div className="info-card">
              <p>No students found. Adjust search or add a new student.</p>
            </div>
          ) : filteredStudents.map((s) => {
            const age = s.calculatedAge ?? s.age;
            return (
              <div key={s.studentId} className="info-card">
                <h3>{`${s.firstName || ''} ${s.lastName || ''}`.trim()}</h3>
                <p><strong>Class:</strong> {s.className}</p>
                {s.gender && <p><strong>Gender:</strong> {s.gender}</p>}
                {age != null && <p><strong>Age:</strong> {age}</p>}
                <p><strong>Parent:</strong> {`${s.parentFirstName || ''} ${s.parentLastName || ''}`.trim()}</p>
                <div style={{ marginTop: '0.75rem' }}>
                  <button className="secondary" onClick={() => beginEdit(s)}>Edit</button>
                  <button className="secondary" onClick={() => handleDelete(s.studentId)} style={{ marginLeft: '0.5rem' }}>Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      </CollapsibleSection>

      <Modal isOpen={modalOpen} title={editingId ? 'Edit Student' : 'Add New Student'} onClose={() => !submitting && closeModal()}>
        <form className="modal-form" onSubmit={handleSubmit}>
          <input
            value={form.firstName}
            onChange={(e) => setForm({ ...form, firstName: e.target.value })}
            placeholder="First name"
            required
          />
          <input
            value={form.lastName}
            onChange={(e) => setForm({ ...form, lastName: e.target.value })}
            placeholder="Last name"
            required
          />
          <label>
            Gender
            <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
              <option value="">Select gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </label>

          <label>
            Date of birth
            <input
              type="date"
              value={form.dateOfBirth}
              max={new Date().toISOString().split('T')[0]}
              onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
              required
            />
          </label>

          <label>
            Parent
            <select
              value={form.parentId}
              onChange={(e) => setForm({ ...form, parentId: e.target.value })}
              required
            >
              <option value="">Select a parent</option>
              {activeParents.map((p) => (
                <option key={p.parentId ?? p.id} value={p.parentId ?? p.id}>
                  {p.firstName} {p.lastName}
                </option>
              ))}
            </select>
            {activeParents.length === 0 && (
              <small>No active parent accounts are available to assign.</small>
            )}
          </label>

          <label>
            Class
            <select
              value={form.classesId}
              onChange={(e) => setForm({ ...form, classesId: e.target.value })}
              required
            >
              <option value="">Select a class</option>
              {classes.map((c) => (
                <option key={c.classesId} value={c.classesId}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          {error && <p style={{ color: '#c0392b' }}>{error}</p>}

          <div className="modal-actions">
            <button type="button" className="secondary" onClick={closeModal} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" disabled={submitting}>
              {submitting ? (editingId ? 'Saving…' : 'Adding…') : (editingId ? 'Update Student' : 'Add Student')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default StudentsPage;