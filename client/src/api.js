export async function api(user, url, method = 'GET', body) {
  const response = await fetch('/api/' + url, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: user?.token || '' },
    body: body && JSON.stringify(body)
  }).catch(() => null)
  const data = await response?.json().catch(() => null)
  if (!response?.ok) {
    alert('⚠ Ошибка: ' + (data?.error || 'сервер недоступен'))
    return null
  }
  return data
}
