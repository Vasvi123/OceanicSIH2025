import { useEffect, useMemo, useState } from 'react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Area, AreaChart } from 'recharts'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import api from '../../services/api'
import { getCurrentUser, logout } from '../../services/auth'

export default function Dashboard() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [records, setRecords] = useState([])

  const obisPoints = useMemo(() => records.filter(r => r.source?.startsWith('obis') && r.latitude && r.longitude), [records])
  const fisheries = useMemo(() => records.filter(r => r.source === 'data.gov.in' && r.year), [records])
  const noaa = useMemo(() => records.filter(r => r.source?.startsWith('noaa')), [records])

  const kpis = useMemo(() => {
    const total = records.length
    const providers = new Set(records.map(r => (r.source || '').split('/')[0]))
    const speciesCount = new Set(records.filter(r => r.species).map(r => r.species)).size
    const latestYear = fisheries.reduce((acc, v) => Math.max(acc, Number(String(v.year).slice(0,4)) || 0), 0)
    return { total, providers: providers.size, speciesCount, latestYear }
  }, [records, fisheries])

  async function fetchData() {
    setLoading(true)
    setError('')
    try {
      const data = await api.getData()
      setRecords(data)
    } catch (e) {
      setError('Failed to load data. Try ingesting providers below.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const fisheriesChartData = useMemo(() => {
    return [...fisheries]
      .map(d => ({
        year: String(d.year),
        total: Number(d.total_fish_production_lakh_tonnes ?? d.total) || 0,
        marine: Number(d.marine_fish_production_lakh_tonnes ?? d.marine) || 0,
        inland: Number(d.inland_fish_production_lakh_tonnes ?? d.inland) || 0,
      }))
      .sort((a, b) => a.year.localeCompare(b.year))
  }, [fisheries])

  const center = obisPoints.length ? [obisPoints[0].latitude, obisPoints[0].longitude] : [20.5937, 78.9629]

  return (
    <div className="container">
      <div className="navbar mb-24">
        <div>
          <span className="brand">Oceanic Data Sync</span>
        </div>
        <div>
          <span style={{color:'#9fb3cd', marginRight:12}}>{getCurrentUser()?.email}</span>
          <button className="btn neutral" onClick={fetchData} disabled={loading} style={{marginRight:8}}>Refresh</button>
          <button className="btn" onClick={syncAll} disabled={loading}>Sync All</button>
          <button className="btn neutral" style={{marginLeft:8}} onClick={()=>{ logout(); window.location.href='/' }}>Logout</button>
        </div>
      </div>

      <div className="stats grid grid-4 mb-24">
        <div className="stat">
          <div className="stat-title">Total Records</div>
          <div className="stat-value">{kpis.total}</div>
          <div className="stat-desc">From all providers</div>
        </div>
        <div className="stat">
          <div className="stat-title">Providers Ingested</div>
          <div className="stat-value">{kpis.providers}</div>
          <div className="stat-desc">Active sources</div>
        </div>
        <div className="stat">
          <div className="stat-title">Unique Species</div>
          <div className="stat-value">{kpis.speciesCount}</div>
          <div className="stat-desc">From OBIS</div>
        </div>
        <div className="stat">
          <div className="stat-title">Latest Year (Fisheries)</div>
          <div className="stat-value">{kpis.latestYear || '-'} </div>
          <div className="stat-desc">data.gov.in</div>
        </div>
      </div>

      <div className="grid grid-3 mb-24">
        <div className="card" style={{gridColumn: 'span 2'}}>
          <div className="card-body">
            <h2 className="card-title">Fisheries Production (Lakh Tonnes)</h2>
            <div style={{width: '100%', height: 288}}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={fisheriesChartData}>
                  <defs>
                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="year" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Area type="monotone" dataKey="total" stroke="#10b981" fill="url(#colorTotal)" name="Total" />
                  <Line type="monotone" dataKey="marine" stroke="#3b82f6" name="Marine" />
                  <Line type="monotone" dataKey="inland" stroke="#f59e0b" name="Inland" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="card-body">
            <h2 className="card-title">Biodiversity Map (OBIS)</h2>
            <div className="map-container">
              <MapContainer center={center} zoom={4} scrollWheelZoom={false} style={{height: '100%', width: '100%'}}>
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {obisPoints.slice(0, 300).map((p, idx) => (
                  <Marker position={[p.latitude, p.longitude]} key={idx}>
                    <Popup>
                      <div style={{fontSize: 12}}>
                        <div><strong>{p.species || 'Unknown species'}</strong></div>
                        <div>{p.eventDate || 'No date'}</div>
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-3">
        <div className="card" style={{gridColumn: 'span 2'}}>
          <div className="card-body">
            <h2 className="card-title">Data Records</h2>
            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    <th>Source</th>
                    <th>Timestamp</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {records.slice(0, 50).map((r, i) => (
                    <tr key={i}>
                      <td>{r.source}</td>
                      <td>{r.timestamp || r.ingestion_timestamp}</td>
                      <td title={JSON.stringify(r)}>
                        {r.species || r.year || r.product || r.endpoint || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <h2 className="card-title">Ingest Providers</h2>
            {error && <div style={{background:'#3b1d2a', color:'#ffb4c8', padding:10, borderRadius:10, border:'1px solid rgba(255,255,255,0.06)', marginBottom:8}}>{error}</div>}
            <ProviderButtons onAfterIngest={fetchData} />
          </div>
        </div>
      </div>
    </div>
  )
}

function ProviderButtons({ onAfterIngest }) {
  const [busy, setBusy] = useState(false)

  async function run(provider, payload) {
    setBusy(true)
    try {
      await api.ingest(provider, payload)
      await onAfterIngest()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{display:'flex', flexDirection:'column', gap:8}}>
      <button className="btn" disabled={busy} onClick={() => run('fisheries', {})}>Ingest Fisheries</button>
      <button className="btn secondary" disabled={busy} onClick={() => run('obis', { endpoint: 'occurrence', params: { scientificname: 'Sardinella', size: 50 } })}>Ingest OBIS</button>
      <button className="btn neutral" disabled={busy} onClick={() => run('open-meteo', { latitude: 20.5, longitude: 78.9 })}>Ingest Open-Meteo</button>
      <button className="btn neutral" disabled={busy} onClick={() => run('noaa', { station: '8723214', product: 'water_temperature', date: 'latest' })}>Ingest NOAA</button>
      <button className="btn neutral" disabled={busy} onClick={() => run('worms', { scientificname: 'Sardinella' })}>Ingest WoRMS</button>
      <button className="btn neutral" disabled={busy} onClick={() => run('bold', { taxon: 'Sardinella' })}>Ingest BOLD</button>
      <button className="btn neutral" disabled={busy} onClick={() => run('cmfri', { year: '2023' })}>Ingest CMFRI PDFs</button>
    </div>
  )
}

async function syncAll() {
  try {
    await api.ingest('fisheries', {})
  } catch {}
  try {
    await api.ingest('obis', { endpoint: 'occurrence', params: { scientificname: 'Sardinella', size: 50 } })
  } catch {}
  try {
    await api.ingest('open-meteo', { latitude: 20.5, longitude: 78.9 })
  } catch {}
  try {
    await api.ingest('noaa', { station: '8723214', product: 'water_temperature', date: 'latest' })
  } catch {}
  try {
    await api.ingest('worms', { scientificname: 'Sardinella' })
  } catch {}
  try {
    await api.ingest('bold', { taxon: 'Sardinella' })
  } catch {}
}


