const API_BASE = '';

function showAlert(message, type = 'error') {
  const box = document.getElementById('login-alert');
  box.textContent = message;
  box.className = `alert ${type}`;
  box.style.display = 'block';
}

function handleLogin() {
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value.trim();
  if (!username || !password) {
    showAlert('Username and password required');
    return;
  }
  fetch(`${API_BASE}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  })
    .then(res => res.json().then(data => ({ status: res.status, body: data })))
    .then(({ status, body }) => {
      if (status !== 200) throw new Error(body.message || 'Login failed');
      localStorage.setItem('token', body.token);
      window.location.href = '/static/home.html';
    })
    .catch(err => showAlert(err.message));
}

function handleRegister() {
  const username = prompt('Enter new admin username:');
  const password = prompt('Enter password:');
  if (!username || !password) {
    showAlert('Registration cancelled');
    return;
  }
  fetch(`${API_BASE}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  })
    .then(res => res.json().then(data => ({ status: res.status, body: data })))
    .then(({ status, body }) => {
      if (status !== 201) throw new Error(body.message || 'Registration failed');
      showAlert('Registration successful. Please login.', 'success');
    })
    .catch(err => showAlert(err.message));
}

document.getElementById('login-btn').addEventListener('click', handleLogin);
document.getElementById('register-link').addEventListener('click', handleRegister);
