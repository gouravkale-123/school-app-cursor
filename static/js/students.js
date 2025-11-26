const API_BASE = '';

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

function showAlert(message, type = 'error') {
  const alert = document.getElementById('student-alert');
  alert.textContent = message;
  alert.className = `alert ${type}`;
  alert.style.display = 'block';
}

function resetForm() {
  document.getElementById('student-id').value = '';
  document.getElementById('student-name').value = '';
  document.getElementById('student-age').value = '';
  document.getElementById('student-grade').value = '';
}

function renderStudents(list) {
  const body = document.getElementById('students-body');
  body.innerHTML = '';
  list.forEach(student => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${student.name}</td>
      <td>${student.age}</td>
      <td>${student.grade}</td>
      <td>
        <button data-edit="${student.id}">Edit</button>
        <button data-delete="${student.id}">Delete</button>
      </td>
    `;
    body.appendChild(row);
  });
}

function loadStudents() {
  authFetch('/api/students')
    .then(data => renderStudents(data.data))
    .catch(err => showAlert(err.message));
}

function handleSave() {
  const id = document.getElementById('student-id').value;
  const payload = {
    name: document.getElementById('student-name').value.trim(),
    age: Number(document.getElementById('student-age').value),
    grade: document.getElementById('student-grade').value.trim()
  };
  if (!payload.name || !payload.age || !payload.grade) {
    showAlert('All fields required');
    return;
  }
  const method = id ? 'PUT' : 'POST';
  const url = id ? `/api/students/${id}` : '/api/students';
  authFetch(url, { method, body: JSON.stringify(payload) })
    .then(() => {
      showAlert('Saved successfully', 'success');
      resetForm();
      loadStudents();
    })
    .catch(err => showAlert(err.message));
}

function handleTableClick(event) {
  const editId = event.target.getAttribute('data-edit');
  const deleteId = event.target.getAttribute('data-delete');
  if (editId) {
    authFetch('/api/students')
      .then(data => data.data.find(s => s.id === Number(editId)))
      .then(student => {
        if (!student) return;
        document.getElementById('student-id').value = student.id;
        document.getElementById('student-name').value = student.name;
        document.getElementById('student-age').value = student.age;
        document.getElementById('student-grade').value = student.grade;
      });
  }
  if (deleteId) {
    if (!confirm('Delete student?')) return;
    authFetch(`/api/students/${deleteId}`, { method: 'DELETE' })
      .then(() => loadStudents())
      .catch(err => showAlert(err.message));
  }
}

const logoutBtn = document.getElementById('logout');
logoutBtn.addEventListener('click', e => { e.preventDefault(); logout(); });

document.getElementById('student-save').addEventListener('click', handleSave);
document.getElementById('student-reset').addEventListener('click', resetForm);
document.getElementById('students-body').addEventListener('click', handleTableClick);

window.addEventListener('DOMContentLoaded', () => {
  if (!token()) {
    logout();
    return;
  }
  loadStudents();
});
