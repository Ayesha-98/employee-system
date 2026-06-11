export async function onRequest(context) {
  const { request, env } = context;
  
  if (request.method === 'POST') {
    const formData = await request.formData();
    const username = formData.get('username');
    const password = formData.get('password');
    
    const user = await env.DB.prepare(
      'SELECT * FROM users WHERE username = ? AND password = ?'
    ).bind(username, password).first();
    
    if (user) {
      return new Response('Redirecting...', {
        status: 302,
        headers: {
          'Location': '/',
          'Set-Cookie': 'auth=true; HttpOnly; Path=/'
        }
      });
    }
  }
  
  return new Response('Login failed', { status: 401 });
}