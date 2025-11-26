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

const alertBox = document.getElementById('attendance-alert');
function showAlert(message, type = 'error') {
  alertBox.textContent = message;
  alertBox.className = `alert ${type}`;
  alertBox.style.display = 'block';
}

function loadStudents() {
  authFetch('/api/students')
    .then(data => {
      const select = document.getElementById('attendance-student');
      select.innerHTML = data.data.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
    })
    .catch(err => showAlert(err.message));
}

function renderAttendance(list) {
  const body = document.getElementById('attendance-body');
  body.innerHTML = '';
  list.forEach(item => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${new Date(item.date).toLocaleDateString()}</td>
      <td>${item.student_name}</td>
      <td>${item.status}</td>
      <td>
        <button data-edit="${item.id}">Edit</button>
        <button data-delete="${item.id}">Delete</button>
      </td>
    `;
    body.appendChild(row);
  });
}

function loadAttendance() {
  authFetch('/api/attendance')
    .then(data => renderAttendance(data.data))
    .catch(err => showAlert(err.message));
}

function resetForm() {
  document.getElementById('attendance-id').value = '';
  document.getElementById('attendance-date').valueAsDate = new Date();
  document.getElementById('attendance-status').value = 'Present';
}

function handleSave() {
  const id = document.getElementById('attendance-id').value;
  const payload = {
    student_id: Number(document.getElementById('attendance-student').value),
    date: document.getElementById('attendance-date').value,
    status: document.getElementById('attendance-status').value
  };
  if (!payload.student_id || !payload.date || !payload.status) {
    showAlert('All fields required');
    return;
  }
  const method = id ? 'PUT' : 'POST';
  const url = id ? `/api/attendance/${id}` : '/api/attendance';
  authFetch(url, { method, body: JSON.stringify(payload) })
    .then(() => {
      showAlert('Saved successfully', 'success');
      resetForm();
      loadAttendance();
    })
    .catch(err => showAlert(err.message));
}

function handleTable(event) {
  const editId = event.target.getAttribute('data-edit');
  const deleteId = event.target.getAttribute('data-delete');
  if (editId) {
    authFetch('/api/attendance')
      .then(data => data.data.find(a => a.id === Number(editId)))
      .then(record => {
        if (!record) return;
        document.getElementById('attendance-id').value = record.id;
        document.getElementById('attendance-student').value = record.student_id;
        document.getElementById('attendance-date').value = record.date.substring(0, 10);
        document.getElementById('attendance-status').value = record.status;
      });
  }
  if (deleteId) {
    if (!confirm('Delete attendance record?')) return;
    authFetch(`/api/attendance/${deleteId}`, { method: 'DELETE' })
      .then(() => loadAttendance())
      .catch(err => showAlert(err.message));
  }
}

const logoutBtn = document.getElementById('logout');
logoutBtn.addEventListener('click', e => { e.preventDefault(); logout(); });

document.getElementById('attendance-save').addEventListener('click', handleSave);
document.getElementById('attendance-reset').addEventListener('click', resetForm);
document.getElementById('attendance-body').addEventListener('click', handleTable);

window.addEventListener('DOMContentLoaded', () => {
  if (!token()) {
    logout();
    return;
  }
  document.getElementById('attendance-date').valueAsDate = new Date();
  loadStudents();
  loadAttendance();
});
