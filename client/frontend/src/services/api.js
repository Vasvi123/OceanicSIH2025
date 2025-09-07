import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 20000,
})

async function ingest(provider, payload) {
  const { data } = await client.post('/ingest/', { provider, payload })
  return data
}

async function getData() {
  const { data } = await client.get('/data/')
  return data
}

export default { ingest, getData }


