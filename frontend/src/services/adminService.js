import apiClient from '../api/client.js'

export async function listRepairRequests({ page = 1, pageSize = 20, status } = {}) {
  const params = { page, page_size: pageSize }
  if (status) {
    params.status = status
  }
  const { data } = await apiClient.get('/repair-requests', { params })
  return data
}

export async function listCustomers({ page = 1, pageSize = 20 } = {}) {
  const { data } = await apiClient.get('/users/customers', {
    params: { page, page_size: pageSize },
  })
  return data
}

export async function getAdminRequestDetail(requestId) {
  const { data } = await apiClient.get(`/repair-requests/${requestId}`)
  return data
}

export async function startDiagnosis(requestId) {
  const { data } = await apiClient.post(`/repair-requests/${requestId}/diagnosis`)
  return data
}

export async function issueQuotation(
  requestId,
  { diagnosis, estimatedCost, notes },
) {
  const { data } = await apiClient.post(`/repair-requests/${requestId}/quotation`, {
    diagnosis,
    estimated_cost: Number(estimatedCost),
    notes: notes?.trim() ? notes.trim() : null,
  })
  return data
}
