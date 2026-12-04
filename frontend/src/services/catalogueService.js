import apiClient from '../api/client.js'

export async function listActiveServices() {
  const { data } = await apiClient.get('/services')
  return data
}

export async function createService(payload) {
  const { data } = await apiClient.post('/services', payload)
  return data
}

export async function updateService(serviceId, payload) {
  const { data } = await apiClient.patch(`/services/${serviceId}`, payload)
  return data
}
