const token = () => localStorage.getItem('token');
const logout = () => { localStorage.removeItem('token'); window.location.href = '/static/login.html'; };

function authFetch(path, options = {}) {
  const authToken = token();
  if (!authToken) {
    logout();
    return Promise.reject(new Error('Unauthorized'));
  }
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}), Authorization: `Bearer ${authToken}` };
  return fetch(path, { ...options, headers }).then(async res => {
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      logout();
      return Promise.reject(new Error('Unauthorized'));
    }
    if (!res.ok) throw new Error(data.message || 'Request failed');
    return data;
  });
}

const alertBox = document.getElementById('marks-alert');
function showAlert(message, type = 'error') {
  alertBox.textContent = message;
  alertBox.className = `alert ${type}`;
  alertBox.style.display = 'block';
}

function loadDropdowns() {
  Promise.all([
    authFetch('/api/students'),
    authFetch('/api/subjects')
  ]).then(([students, subjects]) => {
    const studentSelect = document.getElementById('marks-student');
    const subjectSelect = document.getElementById('marks-subject');
    studentSelect.innerHTML = students.data.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
    subjectSelect.innerHTML = subjects.data.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
  }).catch(err => showAlert(err.message));
}

function renderMarks(list) {
  const body = document.getElementById('marks-body');
  body.innerHTML = '';
  list.forEach(item => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${item.student_name}</td>
      <td>${item.subject_name}</td>
      <td>${item.marks}</td>
      <td>
        <button data-edit="${item.id}">Edit</button>
        <button data-delete="${item.id}">Delete</button>
      </td>
    `;
    body.appendChild(row);
  });
}

function loadMarks() {
  authFetch('/api/marks')
    .then(data => renderMarks(data.data))
    .catch(err => showAlert(err.message));
}

function resetForm() {
  document.getElementById('marks-id').value = '';
  document.getElementById('marks-student').selectedIndex = 0;
  document.getElementById('marks-subject').selectedIndex = 0;
  document.getElementById('marks-value').value = '';
}

function handleSave() {
  const id = document.getElementById('marks-id').value;
  const payload = {
    student_id: Number(document.getElementById('marks-student').value),
    subject_id: Number(document.getElementById('marks-subject').value),
    marks: Number(document.getElementById('marks-value').value)
  };
  if (!payload.student_id || !payload.subject_id || isNaN(payload.marks)) {
    showAlert('All fields required');
    return;
  }
  const method = id ? 'PUT' : 'POST';
  const url = id ? `/api/marks/${id}` : '/api/marks';
  authFetch(url, { method, body: JSON.stringify(payload) })
    .then(() => {
      showAlert('Saved successfully', 'success');
      resetForm();
      loadMarks();
    })
    .catch(err => showAlert(err.message));
}

function handleTable(event) {
  const editId = event.target.getAttribute('data-edit');
  const deleteId = event.target.getAttribute('data-delete');
  if (editId) {
    authFetch('/api/marks')
      .then(data => data.data.find(m => m.id === Number(editId)))
      .then(mark => {
        if (!mark) return;
        document.getElementById('marks-id').value = mark.id;
        document.getElementById('marks-student').value = mark.student_id;
        document.getElementById('marks-subject').value = mark.subject_id;
        document.getElementById('marks-value').value = mark.marks;
      });
  }
  if (deleteId) {
    if (!confirm('Delete marks entry?')) return;
    authFetch(`/api/marks/${deleteId}`, { method: 'DELETE' })
      .then(() => loadMarks())
      .catch(err => showAlert(err.message));
  }
}

const logoutBtn = document.getElementById('logout');
logoutBtn.addEventListener('click', e => { e.preventDefault(); logout(); });

document.getElementById('marks-save').addEventListener('click', handleSave);
document.getElementById('marks-reset').addEventListener('click', resetForm);
document.getElementById('marks-body').addEventListener('click', handleTable);

window.addEventListener('DOMContentLoaded', () => {
  if (!token()) {
    logout();
    return;
  }
  loadDropdowns();
  loadMarks();
});
