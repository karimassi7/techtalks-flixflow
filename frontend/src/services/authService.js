import apiClient from '../api/client.js'

export async function loginRequest({ email, password }) {
  const { data } = await apiClient.post('/auth/login', { email, password })
  return data
}

export async function registerRequest({ fullName, email, password }) {
  const { data } = await apiClient.post('/auth/register', {
    full_name: fullName,
    email,
    password,
  })
  return data
}
