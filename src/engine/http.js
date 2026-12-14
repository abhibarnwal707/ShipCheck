export async function json(response, what) {
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`${what} failed: ${response.status} ${body.slice(0, 200)}`);
  }
  return response.json();
}
