/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react'
import * as exifr from 'exifr'

interface EnergyEntry {
  id: string
  imageURL: string | null
  value: number
  date: string
}

const STORAGE_KEY = 'energy_entries_v1'

const RGE_KW_ENTRIES = [
  {
    mounth: 2,
    value: 452,
  },
  {
    mounth: 3,
    value: 287,
  },
  {
    mounth: 4,
    value: 451,
  },
  {
    mounth: 5,
    value: 121,
  },
  {
    mounth: 6,
    value: 520,
  },
  {
    mounth: 7,
    value: 726,
  },
  {
    mounth: 8,
    value: 459,
  },
  {
    mounth: 9,
    value: 732,
  },
]

function App() {
  const [entries, setEntries] = useState<EnergyEntry[]>([])
  const [filePreview, setFilePreview] = useState<string | null>(null)
  const [fileDate, setFileDate] = useState<string | null>(null)
  const [manualValue, setManualValue] = useState('')
  const [loadingExif, setLoadingExif] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [openInputMenu, setOpenInputMenu] = useState(true)

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      try {
        setEntries(JSON.parse(raw))
      } catch {
        console.log('catch:::')
      }
    }
  }, [])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
  }, [entries])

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
      const exif = await exifr.parse(f as File)
      const dt = (exif as any)?.DateTimeOriginal ?? (exif as any)?.CreateDate ?? null
      setFileDate(dt ? new Date(dt).toISOString() : null)
    } catch {
      setFileDate(null)
    } finally {
      setLoadingExif(false)
    }
  }

  const handleSaveManual = () => {
    setErrorMsg(null)
    const n = Number(manualValue.replace(',', '.'))
    if (!manualValue || Number.isNaN(n)) {
      setErrorMsg('Informe um número válido.')
      return
    }

    const entry: EnergyEntry = {
      id: crypto.randomUUID(),
      imageURL: filePreview,
      value: Math.floor(n),
      date: fileDate ?? new Date().toISOString(),
    }

    setEntries(prev => [...prev, entry])
    setFilePreview(null)
    setFileDate(null)
    setManualValue('')
    const file = document.getElementById('file-input') as HTMLInputElement
    if (file) file.value = ''
  }

  const handleDelete = (id: string) => setEntries(prev => prev.filter(p => p.id !== id))

  const handleEditValue = (id: string) => {
    const found = entries.find(e => e.id === id)
    if (!found) return
    const nv = prompt('Novo valor:', String(found.value))
    if (!nv) return

    const n = Number(nv.replace(',', '.'))
    if (Number.isNaN(n)) return alert('Valor inválido')

    setEntries(prev => prev.map(e => (e.id === id ? { ...e, value: Math.floor(n) } : e)))
  }

  const calculateStats = () => {
    if (entries.length < 2) return null

    const sorted = [...entries].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    )

    const first = sorted[0]
    const last = sorted[sorted.length - 1]

    const diffKW = last.value - first.value
    const diffDays =
      (new Date(last.date).getTime() - new Date(first.date).getTime()) /
      (1000 * 3600 * 24)

    if (diffDays <= 0) return null

    return {
      diffKW,
      diffDays,
      kwPerDay: diffKW / diffDays,
      kwPerMonth: (diffKW / diffDays) * 30,
    }
  }

  const stats = calculateStats()

  const totalCobranca = RGE_KW_ENTRIES.reduce((acc, m) => acc + m.value, 0)
  const totalMeses = RGE_KW_ENTRIES.length
  const totalDias = totalMeses * 30

  const cobrancaPorDia = totalCobranca / totalDias
  const cobrancaPorMes = totalCobranca / totalMeses


  return (
    <div style={{ padding: 16, maxWidth: 900, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
          <span style={{ color: '#e7bf83', fontSize: 32 }}>Energy Monitor</span>
          <img src={"/src/assets/clockicon2.png"} style={{ width: '100px' }} />
        </div>
        <span style={{ color: '#9e9e9e' }}>
          <b>ENDEREÇO:</b> Rua arcy wiltgen, 453
        </span>
      </div>

      <div style={{ border: '1px solid gray', borderRadius: 12, padding: 16 }}>

        <button
          onClick={() => setOpenInputMenu(o => !o)}
          style={{
            width: '100%',
            padding: '10px',
            background: '#4d4949',
            border: 'none',
            borderRadius: 8,
            cursor: 'pointer',
            fontSize: 18,
            marginBottom: 12,
          }}
        >
          {openInputMenu ? '▲ Minimizar' : '▼ Adicionar nova leitura'}
        </button>

        {openInputMenu && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* UPLOAD */}
            <section>
              <label>1) Selecione a imagem*</label><br />
              <input id="file-input" type="file" accept="image/*" onChange={handleFileChange} />

              {loadingExif && <div>Extraindo dados...</div>}

              {filePreview && (
                <div style={{ marginTop: 12, display: 'flex', gap: 12 }}>
                  <img src={filePreview} style={{ width: 220, borderRadius: 6 }} />
                  <div>
                    <b>Data EXIF:</b> {fileDate ? new Date(fileDate).toLocaleString() : 'não disponível'}
                  </div>
                </div>
              )}
            </section>

            {/* INPUT MANUAL */}
            <section>
              <label>2) Digite a leitura (kWh)</label>
              <input
                type="text"
                value={manualValue}
                onChange={e => setManualValue(e.target.value)}
                placeholder="Ex: 27602"
                style={{ padding: 8, width: 200 }}
              />

              <div style={{ marginTop: 10, display: 'flex', gap: 10 }}>
                <button onClick={handleSaveManual} style={{ backgroundColor: 'green' }}>Salvar</button>
                <button onClick={() => {
                  setFilePreview(null)
                  setFileDate(null)
                  setManualValue('')
                  const f = document.getElementById('file-input') as HTMLInputElement
                  if (f) f.value = ''
                }}>
                  Limpar
                </button>
              </div>

              {errorMsg && <div style={{ color: 'crimson' }}>{errorMsg}</div>}
            </section>
          </div>
        )}

      </div>
      {/* ---------------------- END DROPDOWN ----------------------- */}

      <hr style={{ margin: '1px 0' }} />

      {/* ENTRADAS */}
      <section>
        <h2 style={{ color: '#e7e7c0' }}>Entradas</h2>
        {entries.length === 0 && <p>Nenhuma entrada.</p>}

        {entries.map(e => (
          <div key={e.id} style={{ display: 'flex', gap: 12, marginBottom: 16, borderBottom: '1px solid #eee', paddingBottom: 12 }}>
            <div>
              {e.imageURL ? (
                <img src={e.imageURL} style={{ width: 140, borderRadius: 4 }} />
              ) : (
                <div style={{ width: 140, height: 80, background: '#eee' }}>Sem imagem</div>
              )}
            </div>

            <div style={{ flex: 1 }}>
              <div>Leitura: <b>{e.value}</b> kWh</div>
              <div>Data: {new Date(e.date).toLocaleString()}</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button onClick={() => handleEditValue(e.id)}>Editar</button>
              <button onClick={() => handleDelete(e.id)}>Remover</button>
            </div>
          </div>
        ))}
      </section>

      <hr style={{ margin: '1px 0' }} />

      {/* ESTATÍSTICAS */}
      <section>
        <h2 style={{ color: '#e7e7c0' }}>Estatísticas</h2>
        {stats ? (
          <div>
            <div><b>Consumo total geral:</b> {stats.diffKW} kWh</div>
            <div><b>Dias totais desde a primeira medida:</b> {stats.diffDays.toFixed(1)}</div>
            <div><b style={{color: '#8adf75'}}>Média MEDIDA por DIA:</b> {stats.kwPerDay.toFixed(2)} kWh/dia</div>
            <div><b style={{ color: '#8adf75' }}>Média MEDIDA MÊS:</b> {stats.kwPerMonth.toFixed(2)} kWh/mês</div>
            <div><b style={{color: '#df7575'}}>Média RGE cobrada por DIA:</b> {cobrancaPorDia.toFixed(2)} kWh/dia</div>
            <div><b style={{ color: '#df7575' }}>Média RGE cobrada por MÊS:</b> {cobrancaPorMes.toFixed(2)} kWh/mês</div>
          </div>
        ) : (
          <p>Envie pelo menos duas entradas.</p>
        )}
      </section>

    </div>
  )
}

export default App
