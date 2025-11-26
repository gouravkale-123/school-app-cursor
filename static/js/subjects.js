const API_BASE = '';
const getToken = () => localStorage.getItem('token');
const logout = () => { localStorage.removeItem('token'); window.location.href = '/static/login.html'; };

function authFetch(path, options = {}) {
  const token = getToken();
  if (!token) {
    logout();
    return Promise.reject(new Error('Unauthorized'));
  }
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}), Authorization: `Bearer ${token}` };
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

const alertBox = document.getElementById('subject-alert');
function showAlert(message, type = 'error') {
  alertBox.textContent = message;
  alertBox.className = `alert ${type}`;
  alertBox.style.display = 'block';
}

function resetForm() {
  document.getElementById('subject-id').value = '';
  document.getElementById('subject-name').value = '';
  document.getElementById('subject-teacher').value = '';
}

function renderSubjects(list) {
  const body = document.getElementById('subjects-body');
  body.innerHTML = '';
  list.forEach(item => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${item.name}</td>
      <td>${item.teacher}</td>
      <td>
        <button data-edit="${item.id}">Edit</button>
        <button data-delete="${item.id}">Delete</button>
      </td>
    `;
    body.appendChild(row);
  });
}

function loadSubjects() {
  authFetch('/api/subjects')
    .then(data => renderSubjects(data.data))
    .catch(err => showAlert(err.message));
}

function handleSave() {
  const id = document.getElementById('subject-id').value;
  const payload = {
    name: document.getElementById('subject-name').value.trim(),
    teacher: document.getElementById('subject-teacher').value.trim()
  };
  if (!payload.name || !payload.teacher) {
    showAlert('All fields required');
    return;
  }
  const method = id ? 'PUT' : 'POST';
  const url = id ? `/api/subjects/${id}` : '/api/subjects';
  authFetch(url, { method, body: JSON.stringify(payload) })
    .then(() => {
      showAlert('Saved successfully', 'success');
      resetForm();
      loadSubjects();
    })
    .catch(err => showAlert(err.message));
}

function handleTable(event) {
  const editId = event.target.getAttribute('data-edit');
  const deleteId = event.target.getAttribute('data-delete');
  if (editId) {
    authFetch('/api/subjects')
      .then(data => data.data.find(s => s.id === Number(editId)))
      .then(subject => {
        if (!subject) return;
        document.getElementById('subject-id').value = subject.id;
        document.getElementById('subject-name').value = subject.name;
        document.getElementById('subject-teacher').value = subject.teacher;
      });
  }
  if (deleteId) {
    if (!confirm('Delete subject?')) return;
    authFetch(`/api/subjects/${deleteId}`, { method: 'DELETE' })
      .then(() => loadSubjects())
      .catch(err => showAlert(err.message));
  }
}

const logoutBtn = document.getElementById('logout');
logoutBtn.addEventListener('click', e => { e.preventDefault(); logout(); });

document.getElementById('subject-save').addEventListener('click', handleSave);
document.getElementById('subject-reset').addEventListener('click', resetForm);
document.getElementById('subjects-body').addEventListener('click', handleTable);

window.addEventListener('DOMContentLoaded', () => {
  if (!getToken()) {
    logout();
    return;
  }
  loadSubjects();
});
