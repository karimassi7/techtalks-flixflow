import apiClient from '../api/client.js'

export async function decideQuotation(quotationId, decision) {
  const { data } = await apiClient.post(`/quotations/${quotationId}/decision`, {
    decision,
  })
  return data
}
