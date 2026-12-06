import apiClient from '../api/client.js'

export async function startDiagnosis(requestId) {
  const { data } = await apiClient.post(`/repair-requests/${requestId}/diagnosis`)
  return data
}

export async function issueQuotation(requestId, {
  diagnosis,
  estimatedCost,
  notes,
}) {
  const { data } = await apiClient.post(`/repair-requests/${requestId}/quotation`, {
    diagnosis,
    estimated_cost: Number(estimatedCost),
    notes: notes?.trim() || null,
  })
  return data
}

export async function decideQuotation(quotationId, decision) {
  const { data } = await apiClient.post(`/quotations/${quotationId}/decision`, {
    decision,
  })
  return data
}
