import { useEffect, useState } from 'react'

function FanPrediction({ match, currentUser, onRequireAuth }) {
  const [selected, setSelected] = useState('')
  const [loading, setLoading] = useState(false)
  const [checking, setChecking] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function fetchMyPrediction() {
      setSelected('')
      setMessage('')
      setError('')

      if (!currentUser || !match?.matchId) return

      setChecking(true)

      try {
        const response = await fetch(
          `/api/predictions/${match.matchId}/fan`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem('krikbuzz_token')}`,
            },
          },
        )

        const data = await response.json()

        if (!response.ok || !data.success) {
          throw new Error(data.message || 'Could not fetch your prediction')
        }

        if (!cancelled && data.data) {
          setSelected(data.data.predictedResult)
          setMessage('Your prediction is already saved!')
        }
      } catch (err) {
        if (!cancelled) setError(err.message)
      } finally {
        if (!cancelled) setChecking(false)
      }
    }

    fetchMyPrediction()

    return () => {
      cancelled = true
    }
  }, [currentUser, match?.matchId])

  if (!match) return null

  const homeTeam =
    match.innings % 2 === 1 ? match.battingTeam : match.bowlingTeam

  const awayTeam =
    match.innings % 2 === 1 ? match.bowlingTeam : match.battingTeam

  async function submitPrediction(result) {
    if (!currentUser) {
      onRequireAuth()
      return
    }

    setSelected(result)
    setLoading(true)
    setMessage('')
    setError('')

    try {
      const response = await fetch(`/api/predictions/${match.matchId}/fan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('krikbuzz_token')}`,
        },
        body: JSON.stringify({ predictedResult: result }),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Could not submit prediction')
      }

      setMessage('Your prediction has been submitted successfully!')
    } catch (err) {
      setError(err.message)
      setSelected('')
    } finally {
      setLoading(false)
    }
  }

  const predictionLocked =
    loading || checking || Boolean(selected) || match.status === 'completed'

  return (
    <section className="panel fan-prediction-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">PREDICT & WIN</p>
          <h2>Who Will Win?</h2>
        </div>
        <span>🏏</span>
      </div>

      <p>Make your match prediction and earn 10 points for a correct answer.</p>

      <div className="fan-prediction-options">
        <button
          type="button"
          disabled={predictionLocked}
          onClick={() => submitPrediction('home')}
        >
          {homeTeam?.shortName || 'Home'}
        </button>

        <button
          type="button"
          disabled={predictionLocked}
          onClick={() => submitPrediction('away')}
        >
          {awayTeam?.shortName || 'Away'}
        </button>

        <button
          type="button"
          disabled={predictionLocked}
          onClick={() => submitPrediction('tie')}
        >
          Tie
        </button>
      </div>

      {checking && <p>Checking your saved prediction...</p>}
      {loading && <p>Submitting your prediction...</p>}

      {selected && (
        <p className="prediction-success">
          Your selection: {
            selected === 'home'
              ? homeTeam?.name
              : selected === 'away'
                ? awayTeam?.name
                : 'Tie'
          }
        </p>
      )}

      {message && <p className="prediction-success">{message}</p>}
      {error && <p className="ai-error">{error}</p>}

      {!currentUser && <p>Sign in to submit your prediction.</p>}
    </section>
  )
}

export default FanPrediction