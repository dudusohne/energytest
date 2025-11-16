/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react'
import * as exifr from 'exifr'

interface EnergyEntry {
  id: string
  imageURL: string | null
  value: number
  date: string // ISO string for easier storage
}

const STORAGE_KEY = 'energy_entries_v1'

function App() {
  const [entries, setEntries] = useState<EnergyEntry[]>([])
  const [filePreview, setFilePreview] = useState<string | null>(null)
  const [fileDate, setFileDate] = useState<string | null>(null)
  const [manualValue, setManualValue] = useState<string>('') // input as string
  const [loadingExif, setLoadingExif] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // load from localStorage
  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as EnergyEntry[]
        setEntries(parsed)
      } catch {
        // ignore
      }
    }
  }, [])

  // persist
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
  }, [entries])

  // quando escolhe arquivo, cria preview e tenta extrair EXIF date
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null)
    const f = e.target.files?.[0]
    if (!f) {
      setFilePreview(null)
      setFileDate(null)
      return
    }

    const url = URL.createObjectURL(f)
    setFilePreview(url)
    setFileDate(null)
    setLoadingExif(true)

    try {
      // tenta extrair DateTimeOriginal do EXIF
      const exif = await exifr.parse(f as File)
      const dt = (exif as any)?.DateTimeOriginal ?? (exif as any)?.CreateDate ?? null
      if (dt) {
        setFileDate(new Date(dt).toISOString())
      } else {
        setFileDate(null)
      }
    } catch (err) {
      console.warn('exif error', err)
      setFileDate(null)
    } finally {
      setLoadingExif(false)
    }
  }

  // salvar entrada manualmente
  const handleSaveManual = () => {
    setErrorMsg(null)
    const n = Number(manualValue.replace(',', '.').trim())
    if (!manualValue || Number.isNaN(n) || !isFinite(n)) {
      setErrorMsg('Informe um número válido para a leitura.')
      return
    }
    // leitura tipicamente inteira (kWh). Forçar inteiro:
    const value = Math.floor(n)

    const entry: EnergyEntry = {
      id: crypto.randomUUID(),
      imageURL: filePreview,
      value,
      date: fileDate ?? new Date().toISOString(),
    }

    setEntries(prev => [...prev, entry])
    // limpa inputs
    setFilePreview(null)
    setFileDate(null)
    setManualValue('')
    // limpa file input DOM: (opcional) -> find input and reset
    const fileInput = document.getElementById('file-input') as HTMLInputElement | null
    if (fileInput) fileInput.value = ''
  }

  const handleDelete = (id: string) => {
    setEntries(prev => prev.filter(p => p.id !== id))
  }

  const handleEditValue = (id: string) => {
    const found = entries.find(e => e.id === id)
    if (!found) return
    const newValStr = prompt('Novo valor (kWh):', String(found.value))
    if (newValStr === null) return
    const n = Number(newValStr.replace(',', '.').trim())
    if (Number.isNaN(n) || !isFinite(n)) {
      alert('Valor inválido')
      return
    }
    const newVal = Math.floor(n)
    setEntries(prev => prev.map(e => (e.id === id ? { ...e, value: newVal } : e)))
  }

  // cálculos
  const calculateStats = () => {
    if (entries.length < 2) return null
    const sorted = [...entries].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    const first = sorted[0]
    const last = sorted[sorted.length - 1]

    const diffKW = last.value - first.value
    const diffDays = (new Date(last.date).getTime() - new Date(first.date).getTime()) / (1000 * 3600 * 24)
    if (diffDays <= 0) return null

    const kwPerDay = diffKW / diffDays
    const kwPerMonth = kwPerDay * 30

    return {
      diffKW,
      diffDays,
      kwPerDay,
      kwPerMonth,
    }
  }

  const stats = calculateStats()

  return (
    <div style={{ padding: 16, maxWidth: 900, margin: '0 auto' }}>
      <span style={{ color: '#e7bf83', fontSize: '32px' }}>Energy Monitor</span>
      <h2 style={{color: '#797979'}}>Rua arcy wiltgen, 453</h2>

      <section style={{ marginBottom: 24 }}>
        <label style={{ display: 'block', marginBottom: 8 }}>
          1) Selecione a imagem do medidor*
        </label>
        <input id="file-input" type="file" accept="image/*" onChange={handleFileChange} />
        {loadingExif && <div>Extraindo dados da imagem...</div>}
        {filePreview && (
          <div style={{ marginTop: 12, display: 'flex', gap: 12, alignItems: 'center' }}>
            <img src={filePreview} alt="preview" style={{ width: 220, borderRadius: 6, boxShadow: '0 0 8px rgba(0,0,0,0.12)' }} />
            <div>
              <div><strong>Data (EXIF):</strong> {fileDate ? new Date(fileDate).toLocaleString() : 'não disponível'}</div>
            </div>
          </div>
        )}
      </section>

      <section style={{ marginBottom: 24 }}>
        <label style={{ display: 'block', marginBottom: 8 }}>2) Digite a leitura (kWh) e salve</label>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Ex: 27602"
            value={manualValue}
            onChange={e => setManualValue(e.target.value)}
            style={{ padding: '8px 10px', fontSize: 16, width: 200 }}
          />
          <button onClick={handleSaveManual} style={{ padding: '8px 12px' }}>
            Salvar leitura
          </button>
          <button
            onClick={() => {
              setFilePreview(null)
              setFileDate(null)
              setManualValue('')
              const fileInput = document.getElementById('file-input') as HTMLInputElement | null
              if (fileInput) fileInput.value = ''
            }}
            style={{ padding: '8px 12px' }}
          >
            Limpar
          </button>
        </div>
        {errorMsg && <div style={{ color: 'crimson', marginTop: 8 }}>{errorMsg}</div>}
      </section>

      <hr style={{ margin: '20px 0' }} />

      <section>
        <h2>Entradas</h2>
        {entries.length === 0 && <p>Nenhuma entrada ainda.</p>}
        <div style={{ display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
          {entries.map(e => (
            <div key={e.id} style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12, borderBottom: '1px solid #eee', paddingBottom: 12, height: '140px', overflow: 'hidden' }}>
              <div style={{ width: 140 }}>
                {e.imageURL ? (
                  <img src={e.imageURL} alt="thumb" style={{ width: 140, borderRadius: 4 }} />
                ) : (
                  <div style={{ width: 140, height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f6f6f6', borderRadius: 4 }}>
                    sem imagem
                  </div>
                )}
              </div>
              <div style={{ flex: 1 }}>
                <div><strong>Leitura:</strong> {e.value} kWh</div>
                <div><strong>Data:</strong> {new Date(e.date).toLocaleString()}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <button onClick={() => handleEditValue(e.id)} style={{ padding: '6px 10px' }}>Editar</button>
                <button onClick={() => handleDelete(e.id)} style={{ padding: '6px 10px' }}>Remover</button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <hr style={{ margin: '20px 0' }} />

      <section>
        <h2>Estatísticas</h2>
        {stats ? (
          <div>
            <div><strong>Consumo total (entre primeira e última):</strong> {stats.diffKW.toFixed(0)} kWh</div>
            <div><strong>Dias entre medições:</strong> {stats.diffDays.toFixed(1)} dias</div>
            <div><strong>Média diária:</strong> {stats.kwPerDay.toFixed(2)} kWh/dia</div>
            <div><strong>Média mensal estimada:</strong> {stats.kwPerMonth.toFixed(2)} kWh/mês</div>
          </div>
        ) : (
          <div>Envie pelo menos duas entradas (com datas distintas) para calcular estatísticas.</div>
        )}
      </section>
    </div>
  )
}

export default App
