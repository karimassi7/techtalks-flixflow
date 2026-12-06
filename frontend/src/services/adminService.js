import apiClient from '../api/client.js'

export async function listCustomers(page = 1, pageSize = 10) {
  const { data } = await apiClient.get('/users/customers', {
    params: { page, page_size: pageSize },
  })
  return data
}

export async function listRepairRequests({ page = 1, pageSize = 20, status = '' } = {}) {
  const params = { page, page_size: pageSize }
  if (status) {
    params.status = status
  }
  const { data } = await apiClient.get('/repair-requests', { params })
  return data
}

export async function getRepairRequestById(requestId) {
  const targetId = Number(requestId)
  if (!Number.isInteger(targetId) || targetId <= 0) {
    throw new Error('Invalid repair request id.')
  }

  const firstPage = await listRepairRequests({ page: 1, pageSize: 100 })
  const firstMatch = firstPage.items?.find((item) => item.id === targetId)
  if (firstMatch) {
    return firstMatch
  }

  for (let page = 2; page <= (firstPage.total_pages ?? 0); page += 1) {
    const result = await listRepairRequests({ page, pageSize: 100 })
    const match = result.items?.find((item) => item.id === targetId)
    if (match) {
      return match
    }
  }

  const error = new Error('Repair request not found.')
  error.response = { status: 404, data: { detail: error.message } }
  throw error
}
