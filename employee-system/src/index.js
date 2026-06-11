export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    
    // Check if user is authenticated
    function isAuthenticated(request) {
      const cookie = request.headers.get('Cookie');
      return cookie && cookie.includes('auth=true');
    }
    
    // Serve Login Page
    if (url.pathname === '/login' && request.method === 'GET') {
      return new Response(getLoginPage(), {
        headers: { 'Content-Type': 'text/html' }
      });
    }
    
    // Handle Login
    if (url.pathname === '/login' && request.method === 'POST') {
      const formData = await request.formData();
      const username = formData.get('username');
      const password = formData.get('password');
      
      const user = await env.DB.prepare(
        'SELECT * FROM users WHERE username = ? AND password = ?'
      ).bind(username, password).first();
      
      if (user) {
        return new Response('Login successful', {
          status: 302,
          headers: {
            'Location': '/',
            'Set-Cookie': 'auth=true; HttpOnly; Path=/'
          }
        });
      } else {
        return new Response(getLoginPage('Invalid credentials'), {
          headers: { 'Content-Type': 'text/html' }
        });
      }
    }
    
    // Handle Logout
    if (url.pathname === '/logout') {
      return new Response('Logged out', {
        status: 302,
        headers: {
          'Location': '/login',
          'Set-Cookie': 'auth=; Max-Age=0; Path=/'
        }
      });
    }
    
    // Serve HTML interface (requires authentication)
    if (url.pathname === '/' && request.method === 'GET') {
      if (!isAuthenticated(request)) {
        return new Response('Redirect', { status: 302, headers: { 'Location': '/login' } });
      }
      return new Response(getHTML(), {
        headers: { 'Content-Type': 'text/html' }
      });
    }
    
    // API: Get all employees (requires authentication)
    if (url.pathname === '/api/employees' && request.method === 'GET') {
      if (!isAuthenticated(request)) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
      }
      const result = await env.DB.prepare('SELECT * FROM employees ORDER BY id DESC').all();
      return Response.json(result.results);
    }
    
    // API: Add employee (with validation)
    if (url.pathname === '/api/employees' && request.method === 'POST') {
      if (!isAuthenticated(request)) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
      }
      
      const { name, email, position, salary } = await request.json();
      
      // Input validation
      const errors = [];
      if (!name || name.length < 2) errors.push('Name must be at least 2 characters');
      if (!email || !email.includes('@')) errors.push('Valid email required');
      if (!position) errors.push('Position required');
      if (!salary || salary < 0) errors.push('Valid salary required');
      
      if (errors.length > 0) {
        return Response.json({ error: errors.join(', ') }, { status: 400 });
      }
      
      try {
        await env.DB.prepare(
          'INSERT INTO employees (name, email, position, salary) VALUES (?, ?, ?, ?)'
        ).bind(name, email, position, salary).run();
        
        return Response.json({ success: true });
      } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
      }
    }
    
    // API: Update employee
    if (url.pathname.startsWith('/api/employees/') && request.method === 'PUT') {
      if (!isAuthenticated(request)) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
      }
      
      const id = url.pathname.split('/')[3];
      const { name, email, position, salary } = await request.json();
      
      // Validation
      if (!name || !email || !position || !salary) {
        return Response.json({ error: 'All fields required' }, { status: 400 });
      }
      
      await env.DB.prepare(
        'UPDATE employees SET name = ?, email = ?, position = ?, salary = ? WHERE id = ?'
      ).bind(name, email, position, salary, id).run();
      
      return Response.json({ success: true });
    }
    
    // API: Delete employee
    if (url.pathname.startsWith('/api/employees/') && request.method === 'DELETE') {
      if (!isAuthenticated(request)) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
      }
      
      const id = url.pathname.split('/')[3];
      await env.DB.prepare('DELETE FROM employees WHERE id = ?').bind(id).run();
      return Response.json({ success: true });
    }
    
    return new Response('Not found', { status: 404 });
  }
};

function getLoginPage(error) {
  return `<!DOCTYPE html>
<html>
<head>
    <title>Login - Employee System</title>
    <style>
        body { font-family: system-ui; background: linear-gradient(135deg, #1e3c72 0%, #2a5298 100%); height: 100vh; display: flex; justify-content: center; align-items: center; margin: 0; }
        .login-container { background: white; padding: 40px; border-radius: 20px; width: 350px; box-shadow: 0 20px 60px rgba(0,0,0,0.3); }
        h1 { text-align: center; color: #1e3c72; margin-bottom: 30px; }
        input { width: 100%; padding: 12px; margin: 10px 0; border: 1px solid #ddd; border-radius: 8px; font-size: 16px; }
        button { width: 100%; padding: 12px; background: #2a5298; color: white; border: none; border-radius: 8px; font-size: 16px; cursor: pointer; }
        button:hover { background: #1e3c72; }
        .error { color: red; text-align: center; margin-bottom: 20px; }
    </style>
</head>
<body>
    <div class="login-container">
        <h1>Admin Login</h1>
        ${error ? `<div class="error">${error}</div>` : ''}
        <form method="POST" action="/login">
            <input type="text" name="username" placeholder="Username" required>
            <input type="password" name="password" placeholder="Password" required>
            <button type="submit">Login</button>
        </form>
    </div>
</body>
</html>`;
}

function getHTML() {
  return `<!DOCTYPE html>
<html>
<head>
    <title>Employee Management System</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: system-ui; background: linear-gradient(135deg, #1e3c72 0%, #2a5298 100%); min-height: 100vh; padding: 20px; }
        .container { max-width: 1200px; margin: 0 auto; background: white; border-radius: 20px; padding: 30px; }
        h1 { color: #1e3c72; }
        .logout-btn { float: right; background: #dc3545; padding: 10px 20px; border-radius: 8px; text-decoration: none; color: white; }
        .form-section { background: #f8f9fa; padding: 20px; border-radius: 15px; margin: 20px 0; }
        input { padding: 10px; margin: 5px; border: 1px solid #ddd; border-radius: 5px; }
        button { background: #2a5298; color: white; padding: 10px 20px; border: none; border-radius: 5px; cursor: pointer; }
        .delete-btn { background: #dc3545; }
        .edit-btn { background: #28a745; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { padding: 10px; text-align: left; border-bottom: 1px solid #ddd; }
        th { background: #f8f9fa; }
        .message { padding: 10px; margin: 10px 0; border-radius: 5px; display: none; }
        .success { background: #d4edda; color: #155724; }
        .error { background: #f8d7da; color: #721c24; }
    </style>
</head>
<body>
<div class="container">
    <a href="/logout" class="logout-btn">Logout</a>
    <h1>Employee Management System</h1>
    <p>Secure Cloud-Hosted Solution | Authenticated Access</p>
    
    <div id="message" class="message"></div>
    
    <div class="form-section">
        <h2>Add Employee</h2>
        <input type="text" id="name" placeholder="Name">
        <input type="email" id="email" placeholder="Email">
        <input type="text" id="position" placeholder="Position">
        <input type="number" id="salary" placeholder="Salary">
        <button onclick="addEmployee()">Add</button>
    </div>
    
    <h2>Employee List</h2>
    <table id="employeeTable">
        <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Position</th><th>Salary</th><th>Actions</th></tr></thead>
        <tbody id="employeeList"></tbody>
    </table>
</div>

<script>
    async function loadEmployees() {
        const res = await fetch('/api/employees');
        const employees = await res.json();
        const tbody = document.getElementById('employeeList');
        tbody.innerHTML = '';
        employees.forEach(emp => {
            tbody.innerHTML += \`
                <tr>
                    <td>\${emp.id}</td>
                    <td>\${emp.name}</td>
                    <td>\${emp.email}</td>
                    <td>\${emp.position}</td>
                    <td>$\${emp.salary}</td>
                    <td>
                        <button class="edit-btn" onclick="editEmployee(\${emp.id})">Edit</button>
                        <button class="delete-btn" onclick="deleteEmployee(\${emp.id})">Delete</button>
                    </td>
                </tr>
            \`;
        });
    }
    
    async function addEmployee() {
        const employee = {
            name: document.getElementById('name').value,
            email: document.getElementById('email').value,
            position: document.getElementById('position').value,
            salary: parseFloat(document.getElementById('salary').value)
        };
        
        const res = await fetch('/api/employees', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(employee)
        });
        
        if (res.ok) {
            showMessage('Employee added!', 'success');
            loadEmployees();
            document.getElementById('name').value = '';
            document.getElementById('email').value = '';
            document.getElementById('position').value = '';
            document.getElementById('salary').value = '';
        } else {
            const data = await res.json();
            showMessage(data.error || 'Error', 'error');
        }
    }
    
    async function deleteEmployee(id) {
        if (confirm('Delete this employee?')) {
            await fetch(\`/api/employees/\${id}\`, { method: 'DELETE' });
            showMessage('Employee deleted!', 'success');
            loadEmployees();
        }
    }
    
    function showMessage(msg, type) {
        const msgDiv = document.getElementById('message');
        msgDiv.textContent = msg;
        msgDiv.className = \`message \${type}\`;
        msgDiv.style.display = 'block';
        setTimeout(() => msgDiv.style.display = 'none', 3000);
    }
    
    loadEmployees();
</script>
</body>
</html>`;
}