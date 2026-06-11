export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  
  if (request.method === 'GET') {
    const result = await env.DB.prepare('SELECT * FROM employees ORDER BY id DESC').all();
    return Response.json(result.results);
  }
  
  if (request.method === 'POST') {
    const { name, email, position, salary } = await request.json();
    await env.DB.prepare(
      'INSERT INTO employees (name, email, position, salary) VALUES (?, ?, ?, ?)'
    ).bind(name, email, position, salary).run();
    return Response.json({ success: true });
  }
  
  return new Response('Method not allowed', { status: 405 });
}