
import { useEffect, useState } from 'react'
import './App.css'

const recentBalls = [
  { ball: '1', result: '1', type: 'run' },
  { ball: '2', result: '4', type: 'four' },
  { ball: '3', result: '0', type: 'dot' },
  { ball: '4', result: '2', type: 'run' },
  { ball: '5', result: '6', type: 'six' },
  { ball: '6', result: 'W', type: 'wicket' },
]

const stats = [
  { label: 'Run Rate', value: '8.42' },
  { label: 'Required Rate', value: '9.15' },
  { label: 'Partnership', value: '42 (21)' },
  { label: 'Last 5 Overs', value: '48 runs' },
]

function App() {
  const [activeTab, setActiveTab] = useState('Overview')
  const [apiStatus, setApiStatus] = useState('Checking')
  const [match, setMatch] = useState(null)
  const [recentBalls, setRecentBalls] = useState([]);

  //console.log('APP COMPONENT RENDERED')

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
    let ws;
    let cancelled = false;

    async function connectLiveMatch() {
      try {
        const response = await fetch('/api/matches/demo');

        if (!response.ok) {
          throw new Error('Failed to fetch match');
        }

        const data = await response.json();

        if (cancelled) return;

        const initialMatch = data.match;
        setMatch(initialMatch);

        // Start from the latest saved ball.
        let lastSeq = initialMatch.currentSeq;

        ws = new WebSocket(
          `ws://${window.location.hostname}:5000/ws?matchId=demo&since=${lastSeq}`
        );

        ws.onopen = () => {
          console.log('WEBSOCKET CONNECTED');
        };

        ws.onmessage = (event) => {
          const message = JSON.parse(event.data);

          if (message.type !== 'ball') return;

          const ball = message.data;

          // Ignore duplicate or old events.
          if (ball.seq <= lastSeq) return;

          lastSeq = ball.seq;
          
          setRecentBalls((previousBalls) =>
            [ball, ...previousBalls].slice(0, 10)
          );

          setMatch((previousMatch) => {
            if (!previousMatch) return previousMatch;

            const runs = previousMatch.score.runs + ball.runs.total;

            const wickets =
              previousMatch.score.wickets +
              (ball.wicket?.isWicket ? 1 : 0);

            const legalBalls =
              previousMatch.score.legalBalls +
              (ball.isLegalDelivery ? 1 : 0);

            return {
              ...previousMatch,
              currentSeq: ball.seq,
              score: {
                runs,
                wickets,
                legalBalls,
                runRate:
                  legalBalls === 0
                    ? 0
                    : Number(((runs / legalBalls) * 6).toFixed(2)),
              },
            };
          });

          console.log('LIVE SCORE UPDATED:', ball.seq);
        };

        ws.onerror = (error) => {
          console.error('WEBSOCKET ERROR:', error);
        };

        ws.onclose = () => {
          console.log('WEBSOCKET DISCONNECTED');
        };
      } catch (error) {
        console.error('Live match error:', error);
      }
    }

    connectLiveMatch();

    return () => {
      cancelled = true;
      ws?.close();
    };
  }, []);
  

  return (
    <div className="app">
      <header className="topbar">
        <a href="/" className="brand">
          <span className="brand-icon">K</span>
          <span>KRIK<span className="brand-green">BUZZ</span></span>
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
            <span className="live-dot" /> LIVE MATCH
          </div>
        </div>

        <section className="scoreboard">
          <div className="match-info">
            <span className="match-tag">DEMO MATCH</span>
            <span>International T20 · 1st Innings</span>
            <span className="match-live"><span /> LIVE</span>
          </div>

          <div className="teams">
            <div className="team">
              <div className="team-flag">🇮🇳</div>
              <div>
                <h2>India</h2>
                <p>IND</p>
              </div>
            <div className="team-score">
                <strong>
                  {match ? (
                    <>
                      {match.score.runs}
                      <span>/{match.score.wickets}</span>
                    </>
                  ) : 'Loading...'}
                </strong>
                <small>
                  {match
                    ? `${Math.floor(match.score.legalBalls / 6)}.${match.score.legalBalls % 6} Overs`
                    : ''}
                </small>
            </div>
            </div>

            <div className="versus">VS</div>

            <div className="team">
              <div className="team-flag">🇦🇺</div>
              <div>
                <h2>Australia</h2>
                <p>AUS</p>
              </div>
              <div className="team-score">
                <strong>142<span>/5</span></strong>
                <small>15.3 Overs</small>
              </div>
            </div>
          </div>

          <div className="match-situation">
            <span className="situation-icon">🏏</span>
            <p>Australia need <strong>45 runs</strong> from 27 balls</p>
            <span className="situation-rate">RR 9.16</span>
          </div>

          <div className="score-stats">
            {stats.map((item) => (
              <div className="stat" key={item.label}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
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
                <span className="over-label">OVER 16 · BALL 3</span>
              </div>

              {/* <div className="current-over">
                <span className="over-title">RECENT DELIVERIES</span>
                <div className="ball-list">
                  {recentBalls.map((ball) => (
                    <div className={`ball ${ball.type}`} key={ball.ball}>
                      {ball.result}
                    </div>
                  ))}
                </div>
              </div> */}
              <div className="current-over">
                <span className="over-title">RECENT DELIVERIES</span>

                <div className="ball-list">
                  {recentBalls.length > 0 ? (
                    recentBalls.map((ball) => {
                      const result =
                        ball.wicket?.isWicket
                          ? 'W'
                          : ball.extras?.type === 'wide'
                            ? 'WD'
                            : ball.extras?.type === 'noBall'
                              ? 'NB'
                              : ball.runs.batter > 0
                                ? ball.runs.batter
                                : ball.extras?.runs > 0
                                  ? ball.extras.runs
                                  : '0';

                      return (
                        // <div className="ball" key={ball.seq}>
                        //   {result}
                        // </div>
                        <div
                          className={`ball ${
                            ball.wicket?.isWicket
                              ? 'wicket'
                              : ['wide', 'noBall'].includes(ball.extras?.type)
                                ? 'extra'
                                : [4, 6].includes(ball.runs.batter)
                                  ? 'boundary'
                                  : 'normal'
                          }`}
                          key={ball.seq}
                        >
                          {result}
                        </div>
                        
                      );
                    })
                  ) : (
                    <span>Waiting for deliveries...</span>
                  )}
                </div>
              </div>

              <div className="delivery-detail">
                <div className="delivery-number">16.3</div>
                <div>
                  <strong>Good length delivery, defended!</strong>
                  <p>The batter plays it safely back towards the bowler.</p>
                </div>
              </div>
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">MATCH ANALYTICS</p>
                  <h2>Batting Performance</h2>
                </div>
                <span className="small-tag">AUSTRALIA</span>
              </div>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Batter</th>
                      <th>R</th>
                      <th>B</th>
                      <th>4s</th>
                      <th>6s</th>
                      <th>SR</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><strong>Travis Head</strong><small>Not out</small></td>
                      <td>68</td>
                      <td>35</td>
                      <td>7</td>
                      <td>3</td>
                      <td>194.28</td>
                    </tr>
                    <tr>
                      <td><strong>Glenn Maxwell</strong><small>Not out</small></td>
                      <td>24</td>
                      <td>16</td>
                      <td>2</td>
                      <td>1</td>
                      <td>150.00</td>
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
                <span className="ai-badge">MATCH INSIGHT</span>
                <p>
                  Australia are building momentum through a strong partnership.
                  With over nine runs required per over, the next few deliveries
                  could prove decisive.
                </p>
                <span className="ai-footnote">Demo commentary · Not live AI yet</span>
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
                How many runs will Australia score in the next over?
              </p>
              <div className="prediction-options">
                {['0–5', '6–10', '11+'].map((option) => (
                  <button key={option} className="prediction-option">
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
