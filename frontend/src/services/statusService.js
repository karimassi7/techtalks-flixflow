import apiClient from '../api/client.js'

export async function trackByReference(referenceNumber) {
  const encoded = encodeURIComponent(referenceNumber.trim())
  const { data } = await apiClient.get(`/repair-requests/track/${encoded}`)
  return data
}

export async function postStatusUpdate(requestId, { status, note }) {
  const { data } = await apiClient.post(`/repair-requests/${requestId}/status`, {
    status,
    note,
  })
  return data
}
