const API_ORIGIN = import.meta.env.VITE_API_ORIGIN || 'https://api.anytool.kileleni.net'

export async function submitJob(tool, file) {
  const response = await fetch(`${API_ORIGIN}/api/jobs`, {
    method: 'POST',
    headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-Tool': tool },
    body: file,
  })
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || `Job submission failed (${response.status})`)
  return response.json()
}

export async function getJob(id, token) {
  const response = await fetch(`${API_ORIGIN}/api/jobs/${encodeURIComponent(id)}`, { headers: { 'X-Job-Token': token } })
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || `Job status failed (${response.status})`)
  return response.json()
}

export async function getJobResult(id, token) {
  const response = await fetch(`${API_ORIGIN}/api/jobs/${encodeURIComponent(id)}/result`, { headers: { 'X-Job-Token': token } })
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || `Result download failed (${response.status})`)
  return response.blob()
}
