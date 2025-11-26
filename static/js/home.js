const API_BASE = '';

function getToken() {
  return localStorage.getItem('token');
}

function logout() {
  localStorage.removeItem('token');
  window.location.href = '/static/login.html';
}

function authFetch(url, options = {}) {
  const token = getToken();
  if (!token) {
    logout();
    return Promise.reject(new Error('Not authenticated'));
  }
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}), Authorization: `Bearer ${token}` };
  return fetch(url, { ...options, headers }).then(async res => {
    const data = await res.json();
    if (res.status === 401) {
      logout();
      return Promise.reject(new Error('Unauthorized'));
    }
    if (!res.ok) throw new Error(data.message || 'Request failed');
    return data;
  });
}

function renderStats(stats) {
  const el = document.getElementById('stats');
  el.innerHTML = `
    <h2>Quick Stats</h2>
    <p>Students: <strong>${stats.students}</strong></p>
    <p>Subjects: <strong>${stats.subjects}</strong></p>
    <p>Marks Entries: <strong>${stats.marks}</strong></p>
    <p>Attendance Records: <strong>${stats.attendance}</strong></p>
  `;
}

function loadData() {
  Promise.all([
    authFetch('/api/students'),
    authFetch('/api/subjects'),
    authFetch('/api/marks'),
    authFetch('/api/attendance')
  ])
    .then(([students, subjects, marks, attendance]) => {
      renderStats({
        students: students.data.length,
        subjects: subjects.data.length,
        marks: marks.data.length,
        attendance: attendance.data.length
      });
    })
    .catch(err => {
      document.getElementById('stats').innerHTML = `<p class="alert error">${err.message}</p>`;
    });
}

const logoutBtn = document.getElementById('logout');
logoutBtn.addEventListener('click', event => {
  event.preventDefault();
  logout();
});

window.addEventListener('DOMContentLoaded', () => {
  if (!getToken()) {
    logout();
    return;
  }
  loadData();
});
