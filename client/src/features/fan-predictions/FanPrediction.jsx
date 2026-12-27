import { useEffect, useMemo, useState } from 'react'
import { apiUrl } from '../../config/api'

const BUCKETS = [
  { value: '0-5', label: '0–5 runs', hint: 'A low-scoring over' },
  { value: '6-10', label: '6–10 runs', hint: 'A steady over' },
  { value: '11+', label: '11+ runs', hint: 'A big over' },
]

function FanPrediction({ match, currentUser, onRequireAuth }) {
  const [selected, setSelected] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const innings = match?.currentInnings ?? match?.innings ?? 1
  const legalBalls = match?.score?.legalBalls ?? 0
  const over = Math.floor(legalBalls / 6)
  const overLabel = over + 1
  const isLive = match?.status === 'live'

  useEffect(() => {
    setSelected('')
    setMessage('')
    setError('')
  }, [innings, over])

  const lockExplanation = useMemo(() => {
    if (!isLive) return 'Predictions are available while the match is live.'
    return `Predict the total runs scored in over ${overLabel} before its first delivery.`
  }, [isLive, overLabel])

  async function submitPrediction(bucket) {
    if (!currentUser) {
      onRequireAuth?.()
      return
    }

    setSelected(bucket)
    setLoading(true)
    setMessage('')
    setError('')

    try {
      const response = await fetch(apiUrl(`/api/matches/${match.matchId}/predictions`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('krikbuzz_token')}`,
        },
        body: JSON.stringify({ innings, over, bucket }),
      })
      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Could not submit your prediction')
      }

      setMessage(`Prediction saved for over ${overLabel}. Exact bucket: 10 points; adjacent bucket: 3 points.`)
    } catch (err) {
      setSelected('')
      setError(err.message || 'Could not submit your prediction')
    } finally {
      setLoading(false)
    }
  }

  if (!match) return null

  return (
    <section className="panel fan-prediction-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">PREDICT & WIN</p>
          <h2>Over-by-Over Prediction</h2>
        </div>
        <span aria-hidden="true">🏏</span>
      </div>

      <p>{lockExplanation}</p>
      <p className="prediction-note">
        Innings {innings} · Over {overLabel} · Choose the total runs for this over.
      </p>

      <div className="fan-prediction-options">
        {BUCKETS.map((bucket) => (
          <button
            key={bucket.value}
            type="button"
            disabled={!currentUser || !isLive || loading || Boolean(selected)}
            aria-pressed={selected === bucket.value}
            onClick={() => submitPrediction(bucket.value)}
          >
            <strong>{bucket.label}</strong>
            <small>{bucket.hint}</small>
          </button>
        ))}
      </div>

      {loading && <p role="status">Submitting your prediction...</p>}
      {message && <p className="prediction-success" role="status">{message}</p>}
      {error && <p className="ai-error" role="alert">{error}</p>}
      {!currentUser && <p>Sign in to predict this over.</p>}
      {isLive && selected && !loading && (
        <p className="prediction-note">Your selection: {selected}</p>
      )}
      {!isLive && <p className="prediction-note">This match is not currently accepting predictions.</p>}
    </section>
  )
}

export default FanPrediction
