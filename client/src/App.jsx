
import { useEffect, useState } from 'react'
import './App.css'

function getBallResult(ball) {
  if (ball.wicket?.isWicket) return 'W'

  const extras = ball.extras || {}

  if (extras.wide > 0 || extras.type === 'wide') return 'WD'
  if (extras.noBall > 0 || extras.type === 'noBall') return 'NB'
  if (extras.bye > 0) return `${extras.bye}B`
  if (extras.legBye > 0) return `${extras.legBye}LB`

  if (ball.runs?.batter > 0) return ball.runs.batter

  if (ball.runs?.total > 0) return ball.runs.total

  return '0'
}

function getBallClass(ball) {
  if (ball.wicket?.isWicket) return 'wicket'

  const extras = ball.extras || {}

  if (
    extras.wide > 0 ||
    extras.noBall > 0 ||
    ['wide', 'noBall'].includes(extras.type)
  ) {
    return 'extra'
  }

  if ([4, 6].includes(ball.runs?.batter)) return 'boundary'

  return 'normal'
}

function getMatchResult(scoreboard) {
  const { battingTeam, score, target } = scoreboard

  if (scoreboard.status !== 'completed') {
    if (target) {
      const runsNeeded = target - score.runs
      const ballsRemaining = Math.max(0, 120 - score.legalBalls)

      return runsNeeded > 0
        ? `${battingTeam.name} need ${runsNeeded} runs from ${ballsRemaining} balls`
        : `${battingTeam.name} have reached the target`
    }

    return `${battingTeam.name} batting`
  }

  if (!target) return 'Match completed'

  const runsShort = target - 1 - score.runs

  if (runsShort > 0) {
    return `${battingTeam.name} lost by ${runsShort} runs`
  }

  if (score.runs >= target) {
    return `${battingTeam.name} won the match`
  }

  return 'Match tied'
}

function App() {
  const [activeTab, setActiveTab] = useState('Overview')
  const [apiStatus, setApiStatus] = useState('Checking')
  const [match, setMatch] = useState(null)
  const [recentBalls, setRecentBalls] = useState([])
  const [connectionStatus, setConnectionStatus] = useState('Connecting')

  useEffect(() => {
    fetch('/api/health')
      .then((response) => {
        if (!response.ok) throw new Error('API unavailable')
        return response.json()
      })
      .then(() => setApiStatus('Connected'))
      .catch(() => setApiStatus('Disconnected'))
  }, [])

  useEffect(() => {
    let cancelled = false
    let socket = null
    let reconnectTimer = null
    let reconnectDelay = 2000
    let lastSeq = 0

    async function refreshScoreboard() {
      const response = await fetch('/api/matches/demo-live/scoreboard')

      if (!response.ok) {
        throw new Error('Failed to refresh scoreboard')
      }

      const data = await response.json()

      if (!cancelled) {
        setMatch(data.scoreboard)
      }

      return data.scoreboard
    }

    async function connectLiveMatch() {
      try {
        const [scoreboardResponse, ballsResponse] = await Promise.all([
          fetch('/api/matches/demo-live/scoreboard'),
          fetch('/api/matches/demo-live/balls?limit=10'),
        ])

        if (!scoreboardResponse.ok || !ballsResponse.ok) {
          throw new Error('Failed to fetch match data')
        }

        const scoreboardData = await scoreboardResponse.json()
        const ballsData = await ballsResponse.json()

        if (cancelled) return

        const initialMatch = scoreboardData.scoreboard

        setMatch(initialMatch)

        setRecentBalls(
          [...ballsData.balls].reverse()
        )

        lastSeq = ballsData.balls.reduce(
          (latest, ball) => Math.max(latest, ball.seq),
          0
        )

        if (initialMatch.status !== 'live') {
          setConnectionStatus('Match completed')
          return
        }

        connectWebSocket()
      } catch (error) {
        console.error('Live match initialization failed:', error)
        setConnectionStatus('Disconnected')
      }
    }

    function connectWebSocket() {
      if (cancelled) return

      const protocol =
        window.location.protocol === 'https:' ? 'wss:' : 'ws:'

      const wsUrl =
        `${protocol}//${window.location.host}/ws?matchId=demo-live&since=${lastSeq}`

      socket = new WebSocket(wsUrl)

      socket.onopen = () => {
        if (cancelled) return

        console.log('WEBSOCKET CONNECTED')
        setConnectionStatus('Connected')
        reconnectDelay = 2000
      }

      socket.onmessage = async (event) => {
        try {
          const message = JSON.parse(event.data)

          if (message.type !== 'ball') return

          const ball = message.data

          if (ball.seq <= lastSeq) return

          lastSeq = ball.seq

          setRecentBalls((previousBalls) =>
            [ball, ...previousBalls].slice(0, 10)
          )

          await refreshScoreboard()

          console.log('LIVE SCORE UPDATED:', ball.seq)
        } catch (error) {
          console.error('WebSocket message error:', error)
        }
      }

      socket.onerror = (error) => {
        console.error('WEBSOCKET ERROR:', error)
      }

      socket.onclose = () => {
        if (cancelled) return

        setConnectionStatus('Reconnecting')
        console.log('WEBSOCKET DISCONNECTED')

        reconnectTimer = setTimeout(() => {
          connectWebSocket()
        }, reconnectDelay)

        reconnectDelay = Math.min(reconnectDelay * 2, 15000)
      }
    }

    connectLiveMatch()

    return () => {
      cancelled = true
      clearTimeout(reconnectTimer)

      if (socket) {
        socket.onclose = null
        socket.close()
      }
    }
  }, [])

  const battingTeam = match?.battingTeam
  const bowlingTeam = match?.bowlingTeam
  const currentScore = match?.score

  const previousInnings = match?.inningsScores?.find(
    (innings) => innings.innings !== match.innings
  )

  const matchResult = match ? getMatchResult(match) : ''

  const latestBall = recentBalls[0]

  const runsNeeded = match?.target
    ? Math.max(0, match.target - currentScore.runs)
    : null

  const requiredRate =
    runsNeeded !== null && currentScore.legalBalls < 120
      ? (
          (runsNeeded / (120 - currentScore.legalBalls)) * 6
        ).toFixed(2)
      : null

  return (
    <div className="app">
      <header className="topbar">
        <a href="/" className="brand">
          <span className="brand-icon">K</span>
          <span>
            KRIK<span className="brand-green">BUZZ</span>
          </span>
          <span className="brand-live">LIVE</span>
        </a>

        <nav className="main-nav">
          {['Overview', 'Matches', 'Predictions', 'Leaderboard'].map((tab) => (
            <button
              key={tab}
              className={activeTab === tab ? 'nav-link active' : 'nav-link'}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          ))}
        </nav>

        <div className="header-right">
          <span className={`api-status ${apiStatus.toLowerCase()}`}>
            <span className="status-dot" />
            API {apiStatus}
          </span>
          <button className="login-button">Sign in</button>
        </div>
      </header>

      <main className="dashboard">
        <div className="page-heading">
          <div>
            <p className="eyebrow">YOUR CRICKET COMMAND CENTRE</p>
            <h1>Match Centre</h1>
            <p className="page-subtitle">
              Every ball. Every moment. Every insight.
            </p>
          </div>

          <div className="live-label">
            <span className="live-dot" />
            {match?.status === 'live' ? 'LIVE MATCH' : 'MATCH CENTRE'}
          </div>
        </div>

        <section className="scoreboard">
          <div className="match-info">
            <span className="match-tag">DEMO MATCH</span>
            <span>
              {match
                ? `${match.format} · Innings ${match.innings}`
                : 'Loading match...'}
            </span>
            <span className="match-live">
              <span />
              {match?.status?.toUpperCase() || 'LOADING'}
            </span>
          </div>

          <div className="teams">
            <div className="team">
              <div className="team-flag">
                {battingTeam?.shortName || '---'}
              </div>

              <div>
                <h2>{battingTeam?.name || 'Loading...'}</h2>
                <p>{battingTeam?.shortName || ''}</p>
              </div>

              <div className="team-score">
                <strong>
                  {currentScore ? (
                    <>
                      {currentScore.runs}
                      <span>/{currentScore.wickets}</span>
                    </>
                  ) : 'Loading...'}
                </strong>
                <small>{match?.overs || ''} Overs</small>
              </div>
            </div>

            <div className="versus">VS</div>

            <div className="team">
              <div className="team-flag">
                {bowlingTeam?.shortName || '---'}
              </div>

              <div>
                <h2>{bowlingTeam?.name || 'Loading...'}</h2>
                <p>{bowlingTeam?.shortName || ''}</p>
              </div>

              <div className="team-score">
                <strong>
                  {previousInnings ? (
                    <>
                      {previousInnings.runs}
                      <span>/{previousInnings.wickets}</span>
                    </>
                  ) : '--'}
                </strong>
                <small>
                  {previousInnings
                    ? `${Math.floor(previousInnings.legalBalls / 6)}.${previousInnings.legalBalls % 6} Overs`
                    : 'Yet to bat'}
                </small>
              </div>
            </div>
          </div>

          <div className="match-situation">
            <span className="situation-icon">🏏</span>
            <p>{matchResult}</p>
            <span className="situation-rate">
              {match?.status === 'live'
                ? `RR ${currentScore?.runRate?.toFixed(2) ?? '0.00'}`
                : match?.status?.toUpperCase()}
            </span>
          </div>

          <div className="score-stats">
            <div className="stat">
              <span>Run Rate</span>
              <strong>{currentScore?.runRate?.toFixed(2) ?? '--'}</strong>
            </div>

            <div className="stat">
              <span>Required Rate</span>
              <strong>
                {match?.status === 'completed' ? '--' : requiredRate ?? '--'}
              </strong>
            </div>

            <div className="stat">
              <span>Target</span>
              <strong>{match?.target ?? '--'}</strong>
            </div>

            <div className="stat">
              <span>Runs Needed</span>
              <strong>
                {match?.status === 'completed' ? '--' : runsNeeded ?? '--'}
              </strong>
            </div>
          </div>
        </section>

        <div className="content-grid">
          <div className="main-column">
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">LIVE FEED</p>
                  <h2>Ball by Ball</h2>
                </div>

                <span className="over-label">
                  {latestBall
                    ? `OVER ${latestBall.over + 1} · BALL ${latestBall.ballInOver}`
                    : 'NO DELIVERIES'}
                </span>
              </div>

              <div className="current-over">
                <span className="over-title">RECENT DELIVERIES</span>

                <div className="ball-list">
                  {recentBalls.length > 0 ? (
                    recentBalls.map((ball) => (
                      <div
                        className={`ball ${getBallClass(ball)}`}
                        key={ball.seq}
                        title={ball.commentary || ''}
                      >
                        {getBallResult(ball)}
                      </div>
                    ))
                  ) : (
                    <span>No deliveries available.</span>
                  )}
                </div>
              </div>

              <div className="delivery-detail">
                <div className="delivery-number">
                  {latestBall
                    ? `${latestBall.over + 1}.${latestBall.ballInOver}`
                    : '--'}
                </div>

                <div>
                  <strong>
                    {latestBall?.commentary || 'Waiting for match updates...'}
                  </strong>
                  <p>
                    {latestBall
                      ? `${latestBall.batter} · ${latestBall.bowler}`
                      : 'The latest delivery commentary will appear here.'}
                  </p>
                </div>
              </div>
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">MATCH STATUS</p>
                  <h2>Current Players</h2>
                </div>
                <span className="small-tag">
                  {battingTeam?.shortName || 'MATCH'}
                </span>
              </div>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Role</th>
                      <th>Player</th>
                    </tr>
                  </thead>

                  <tbody>
                    <tr>
                      <td>Striker</td>
                      <td>
                        <strong>
                          {match?.currentPlayers?.striker || 'Not available'}
                        </strong>
                      </td>
                    </tr>

                    <tr>
                      <td>Non-striker</td>
                      <td>
                        <strong>
                          {match?.currentPlayers?.nonStriker || 'Not available'}
                        </strong>
                      </td>
                    </tr>

                    <tr>
                      <td>Bowler</td>
                      <td>
                        <strong>
                          {match?.currentPlayers?.bowler || 'Not available'}
                        </strong>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <aside className="side-column">
            <section className="panel ai-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">POWERED BY GEMINI</p>
                  <h2>AI Commentary</h2>
                </div>
                <span className="ai-icon">✦</span>
              </div>

              <div className="ai-content">
                <span className="ai-badge">LATEST DELIVERY</span>

                <p>
                  {latestBall?.commentary ||
                    'AI match insights will appear here as the match progresses.'}
                </p>

                <span className="ai-footnote">
                  Live ball feed · AI analysis integration pending
                </span>
              </div>
            </section>

            <section className="panel prediction-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">FAN ENGAGEMENT</p>
                  <h2>Over Predictions</h2>
                </div>
                <span className="prediction-icon">🎯</span>
              </div>

              <p className="panel-description">
                How many runs will the batting team score in the next over?
              </p>

              <div className="prediction-options">
                {['0–5', '6–10', '11+'].map((option) => (
                  <button key={option} className="prediction-option" disabled>
                    {option}
                  </button>
                ))}
              </div>

              <p className="prediction-note">Predictions coming soon</p>
            </section>

            <section className="panel community-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">COMMUNITY</p>
                  <h2>Fan Zone</h2>
                </div>
                <span>💬</span>
              </div>

              <div className="chat-preview">
                <div className="chat-avatar">R</div>
                <div>
                  <strong>Rahul</strong>
                  <p>What a partnership! 🔥</p>
                </div>
              </div>

              <div className="chat-preview">
                <div className="chat-avatar second">A</div>
                <div>
                  <strong>Alex</strong>
                  <p>Need a wicket now!</p>
                </div>
              </div>

              <p className="chat-note">Live fan chat coming soon</p>
            </section>
          </aside>
        </div>

        <footer className="footer">
          <span>© 2026 Krikbuzz Live</span>
          <span>Built for cricket fans, powered by technology.</span>
          <span>DEMO ENVIRONMENT</span>
        </footer>
      </main>
    </div>
  )
}

export default App
