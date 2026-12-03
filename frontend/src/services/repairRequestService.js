import apiClient from '../api/client.js'

export async function submitRepairRequest({
  serviceId,
  deviceType,
  deviceBrand,
  deviceModel,
  problemDescription,
}) {
  const { data } = await apiClient.post('/repair-requests', {
    service_id: Number(serviceId),
    device_type: deviceType,
    device_brand: deviceBrand,
    device_model: deviceModel,
    problem_description: problemDescription,
  })
  return data
}

export async function getRepairRequestDetail(requestId) {
  const { data } = await apiClient.get(`/repair-requests/${requestId}`)
  return data
}
