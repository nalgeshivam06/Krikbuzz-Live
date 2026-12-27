import { useEffect, useState } from "react";
import "./App.css";
import Leaderboard from "./features/leaderboard/Leaderboard";
import AuthPanel from "./features/auth/AuthPanel";
import FanPrediction from "./features/fan-predictions/FanPrediction";
import { apiUrl, websocketUrl } from "./config/api";

function getBallResult(ball) {
  if (ball.wicket?.isWicket) return "W";

  const extras = ball.extras || {};

  if (extras.wide > 0 || extras.type === "wide") return "WD";
  if (extras.noBall > 0 || extras.type === "noBall") return "NB";
  if (extras.bye > 0) return `${extras.bye}B`;
  if (extras.legBye > 0) return `${extras.legBye}LB`;

  if (ball.runs?.batter > 0) return ball.runs.batter;

  if (ball.runs?.total > 0) return ball.runs.total;

  return "0";
}

function getBallClass(ball) {
  if (ball.wicket?.isWicket) return "wicket";

  const extras = ball.extras || {};

  if (
    extras.wide > 0 ||
    extras.noBall > 0 ||
    ["wide", "noBall"].includes(extras.type)
  ) {
    return "extra";
  }

  if ([4, 6].includes(ball.runs?.batter)) return "boundary";

  return "normal";
}

function getMatchResult(scoreboard) {
  const { battingTeam, score, target } = scoreboard;

  if (scoreboard.status !== "completed") {
    if (target) {
      const runsNeeded = target - score.runs;
      const ballsRemaining = Math.max(0, 120 - score.legalBalls);

      return runsNeeded > 0
        ? `${battingTeam.name} need ${runsNeeded} runs from ${ballsRemaining} balls`
        : `${battingTeam.name} have reached the target`;
    }

    return `${battingTeam.name} batting`;
  }

  if (!target) return "Match completed";

  const runsShort = target - 1 - score.runs;

  if (runsShort > 0) {
    return `${battingTeam.name} lost by ${runsShort} runs`;
  }

  if (score.runs >= target) {
    return `${battingTeam.name} won the match`;
  }

  return "Match tied";
}

function App() {
  const [activeTab, setActiveTab] = useState("Overview");
  const [apiStatus, setApiStatus] = useState("Checking");
  const [match, setMatch] = useState(null);
  const [recentBalls, setRecentBalls] = useState([]);
  const [inningsSummaries, setInningsSummaries] = useState([]);
  const [prediction, setPrediction] = useState(null);
  const [, setConnectionStatus] = useState("Connecting");

  // Ask the Match
  const [question, setQuestion] = useState("");
  const [aiAnswer, setAiAnswer] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatError, setChatError] = useState("");

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("krikbuzz_user") || "null");
    } catch {
      return null;
    }
  });

  const [showAuth, setShowAuth] = useState(false);

  function handleSignOut() {
    localStorage.removeItem("krikbuzz_token");
    localStorage.removeItem("krikbuzz_user");
    setCurrentUser(null);
    setShowAuth(false);
    setChatInput("");
    setChatError("");
  }

  useEffect(() => {
    fetch(apiUrl("/api/health"))
      .then((response) => {
        if (!response.ok) throw new Error("API unavailable");
        return response.json();
      })
      .then(() => setApiStatus("Connected"))
      .catch(() => setApiStatus("Disconnected"));
  }, []);

  useEffect(() => {
    let cancelled = false;
    let socket = null;
    let reconnectTimer = null;
    let reconnectDelay = 2000;
    let lastSeq = 0;

    async function refreshScoreboard() {
      const response = await fetch(apiUrl("/api/matches/demo/scoreboard"));

      if (!response.ok) {
        throw new Error("Failed to refresh scoreboard");
      }

      const data = await response.json();

      if (!cancelled) {
        setMatch(data.scoreboard);
      }

      return data.scoreboard;
    }

    async function refreshChat() {
      try {
        const response = await fetch(apiUrl("/api/chat/demo"));

        if (!response.ok) {
          throw new Error("Failed to fetch chat history");
        }

        const result = await response.json();

        if (!cancelled && result.success) {
          setChatMessages(result.data);
        }
      } catch (error) {
        console.error("Chat history fetch failed:", error);
      }
    }

    refreshChat();

    async function connectLiveMatch() {
      try {
        const [scoreboardResponse, ballsResponse, predictionResponse, summaryResponse] =
          await Promise.all([
            fetch(apiUrl("/api/matches/demo/scoreboard")),
            fetch(apiUrl("/api/matches/demo/balls?limit=10")),
            fetch(apiUrl("/api/predictions/demo")),
            fetch(apiUrl("/api/matches/demo/summary")),
          ]);

        if (
          !scoreboardResponse.ok ||
          !ballsResponse.ok ||
          !predictionResponse.ok ||
          !summaryResponse.ok
        ) {
          throw new Error("Failed to fetch match data");
        }

        const scoreboardData = await scoreboardResponse.json();
        const ballsData = await ballsResponse.json();

        const predictionData = await predictionResponse.json();
        const summaryData = await summaryResponse.json();

        if (cancelled) return;

        const initialMatch = scoreboardData.scoreboard;

        setMatch(initialMatch);

        setPrediction(predictionData.data);
        setInningsSummaries(summaryData.summaries || []);

        setRecentBalls([...ballsData.balls].reverse());

        lastSeq = ballsData.balls.reduce(
          (latest, ball) => Math.max(latest, ball.seq),
          0,
        );

        if (initialMatch.status !== "live") {
          setConnectionStatus("Match completed");
          return;
        }

        connectWebSocket();
      } catch (error) {
        console.error("Live match initialization failed:", error);
        setConnectionStatus("Disconnected");
      }
    }

    function connectWebSocket() {
      if (cancelled) return;

      const wsUrl = websocketUrl(`/ws?matchId=demo&since=${lastSeq}`);

      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        if (cancelled) return;

        console.log("WEBSOCKET CONNECTED");
        setConnectionStatus("Connected");
        reconnectDelay = 2000;
      };

      socket.onmessage = async (event) => {
        try {
          const message = JSON.parse(event.data);

          if (message.type === "innings-summary") {
            setInningsSummaries((previous) => {
              const next = previous.filter((item) => !(item.innings === message.data.innings && item.cycleId === message.data.cycleId));
              return [...next, message.data];
            });
            return;
          }

          if (message.type === "prediction") {
            setPrediction(message.data);
            console.log("LIVE PREDICTION UPDATED:", message.data);
            return;
          }
          if (message.type === "chat") {
            setChatMessages((previousMessages) => {
              const alreadyExists = previousMessages.some(
                (item) => item._id === message.data._id,
              );

              if (alreadyExists) return previousMessages;

              return [...previousMessages, message.data].slice(-50);
            });

            return;
          }
          if (message.type === "commentary") {
            setRecentBalls((previousBalls) =>
              previousBalls.map((ball) =>
                ball.seq === message.data.seq
                  ? { ...ball, commentary: message.data.commentary }
                  : ball,
              ),
            );

            return;
          }

          if (message.type !== "ball") return;

          const ball = message.data;

          if (ball.seq <= lastSeq) return;

          lastSeq = ball.seq;

          setRecentBalls((previousBalls) =>
            [ball, ...previousBalls].slice(0, 10),
          );

          await refreshScoreboard();

          console.log("LIVE SCORE UPDATED:", ball.seq);
        } catch (error) {
          console.error("WebSocket message error:", error);
        }
      };

      socket.onerror = (error) => {
        console.error("WEBSOCKET ERROR:", error);
      };

      socket.onclose = () => {
        if (cancelled) return;

        setConnectionStatus("Reconnecting");
        console.log("WEBSOCKET DISCONNECTED");

        reconnectTimer = setTimeout(() => {
          connectWebSocket();
        }, reconnectDelay);

        reconnectDelay = Math.min(reconnectDelay * 2, 15000);
      };
    }

    connectLiveMatch();

    return () => {
      cancelled = true;
      clearTimeout(reconnectTimer);

      if (socket) {
        socket.onclose = null;
        socket.close();
      }
    };
  }, []);

  const battingTeam = match?.battingTeam;
  const bowlingTeam = match?.bowlingTeam;
  const currentScore = match?.score;

  const previousInnings = match?.inningsScores?.find(
    (innings) => innings.innings !== match.innings,
  );

  const matchResult = match ? getMatchResult(match) : "";

  async function handleAskMatch(event) {
    event.preventDefault();

    if (question.trim().length < 3) {
      setAiError("Please enter a question with at least 3 characters.");
      return;
    }

    setAiLoading(true);
    setAiError("");
    setAiAnswer("");

    try {
      const response = await fetch(apiUrl("/api/matches/demo/ask"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: question.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to get AI response");
      }

      setAiAnswer(result.data.answer);
    } catch (error) {
      setAiError(error.message || "Unable to contact AI assistant.");
    } finally {
      setAiLoading(false);
    }
  }
  async function handleSendChat(event) {
    event.preventDefault();

    const cleanMessage = chatInput.trim();
    if (!cleanMessage) return;
    if (!currentUser) {
      setShowAuth(true);
      setChatError("Sign in to join the live chat.");
      return;
    }

    try {
      setChatError("");

      const response = await fetch(apiUrl("/api/matches/demo/chat"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("krikbuzz_token")}`,
        },
        body: JSON.stringify({
          text: cleanMessage,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to send message");
      }

      setChatMessages((previousMessages) => {
        const alreadyExists = previousMessages.some(
          (item) => item._id === result.data._id,
        );

        if (alreadyExists) return previousMessages;

        return [...previousMessages, result.data].slice(-50);
      });

      setChatInput("");
    } catch (error) {
      setChatError(error.message);
    }
  }
  const latestBall = recentBalls[0];

  const runsNeeded = match?.target
    ? Math.max(0, match.target - currentScore.runs)
    : null;

  const requiredRate =
    runsNeeded !== null && currentScore.legalBalls < 120
      ? ((runsNeeded / (120 - currentScore.legalBalls)) * 6).toFixed(2)
      : null;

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
          {["Overview", "Matches", "Predictions", "Leaderboard"].map((tab) => (
            <button
              key={tab}
              className={activeTab === tab ? "nav-link active" : "nav-link"}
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
          {currentUser ? (
            <>
              <span className="signed-in-user">
                {currentUser.username || currentUser.name || "Fan"}
              </span>
              <button className="login-button" onClick={handleSignOut}>
                Sign out
              </button>
            </>
          ) : (
            <button className="login-button" onClick={() => setShowAuth(true)}>
              Sign in
            </button>
          )}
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
            {match?.status === "live" ? "LIVE MATCH" : "MATCH CENTRE"}
          </div>
        </div>
        {activeTab === "Leaderboard" ? (
          <Leaderboard matchId={match?.matchId || "demo"} />
        ) : (
          <>
            <section className="scoreboard">
              <div className="match-info">
                <span className="match-tag">DEMO MATCH</span>
                <span>
                  {match
                    ? `${match.format} \u00B7 Innings ${match.innings}`
                    : "Loading match..."}
                </span>
                <span className="match-live">
                  <span />
                  {match?.status?.toUpperCase() || "LOADING"}
                </span>
              </div>

              <div className="teams">
                <div className="team">
                  <div className="team-flag">
                    {battingTeam?.shortName || "---"}
                  </div>

                  <div>
                    <h2>{battingTeam?.name || "Loading..."}</h2>
                    <p>{battingTeam?.shortName || ""}</p>
                  </div>

                  <div className="team-score">
                    <strong>
                      {currentScore ? (
                        <>
                          {currentScore.runs}
                          <span>/{currentScore.wickets}</span>
                        </>
                      ) : (
                        "Loading..."
                      )}
                    </strong>
                    <small>{match?.overs || ""} Overs</small>
                  </div>
                </div>

                <div className="versus">VS</div>

                <div className="team">
                  <div className="team-flag">
                    {bowlingTeam?.shortName || "---"}
                  </div>

                  <div>
                    <h2>{bowlingTeam?.name || "Loading..."}</h2>
                    <p>{bowlingTeam?.shortName || ""}</p>
                  </div>

                  <div className="team-score">
                    <strong>
                      {previousInnings ? (
                        <>
                          {previousInnings.runs}
                          <span>/{previousInnings.wickets}</span>
                        </>
                      ) : (
                        "--"
                      )}
                    </strong>
                    <small>
                      {previousInnings
                        ? `${Math.floor(previousInnings.legalBalls / 6)}.${previousInnings.legalBalls % 6} Overs`
                        : "Yet to bat"}
                    </small>
                  </div>
                </div>
              </div>

              <div className="match-situation">
                <span className="situation-icon">{'\u{1F3CF}'}</span>
                <p>{matchResult}</p>
                <span className="situation-rate">
                  {match?.status === "live"
                    ? `RR ${currentScore?.runRate?.toFixed(2) ?? "0.00"}`
                    : match?.status?.toUpperCase()}
                </span>
              </div>

              <div className="score-stats">
                <div className="stat">
                  <span>Run Rate</span>
                  <strong>{currentScore?.runRate?.toFixed(2) ?? "--"}</strong>
                </div>

                <div className="stat">
                  <span>Required Rate</span>
                  <strong>
                    {match?.status === "completed"
                      ? "--"
                      : (requiredRate ?? "--")}
                  </strong>
                </div>

                <div className="stat">
                  <span>Target</span>
                  <strong>{match?.target ?? "--"}</strong>
                </div>

                <div className="stat">
                  <span>Runs Needed</span>
                  <strong>
                    {match?.status === "completed"
                      ? "--"
                      : (runsNeeded ?? "--")}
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
                        ? `OVER ${latestBall.over + 1} \u00B7 BALL ${latestBall.ballInOver}`
                        : "NO DELIVERIES"}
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
                            title={ball.commentary || ""}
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
                        : "--"}
                    </div>

                    <div>
                      <strong>
                        {latestBall?.commentary ||
                          "Waiting for match updates..."}
                      </strong>
                      <p>
                        {latestBall
                          ? `${latestBall.batter} \u00B7 ${latestBall.bowler}`
                          : "The latest delivery commentary will appear here."}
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
                      {battingTeam?.shortName || "MATCH"}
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
                              {match?.currentPlayers?.striker ||
                                "Not available"}
                            </strong>
                          </td>
                        </tr>

                        <tr>
                          <td>Non-striker</td>
                          <td>
                            <strong>
                              {match?.currentPlayers?.nonStriker ||
                                "Not available"}
                            </strong>
                          </td>
                        </tr>

                        <tr>
                          <td>Bowler</td>
                          <td>
                            <strong>
                              {match?.currentPlayers?.bowler || "Not available"}
                            </strong>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>

              <aside className="side-column">
                {inningsSummaries.length > 0 && (
                  <section className="panel">
                    <div className="panel-heading">
                      <div>
                        <p className="eyebrow">AI MATCH RECAP</p>
                        <h2>Innings Highlights</h2>
                      </div>
                      <span className="small-tag">INNINGS {inningsSummaries[inningsSummaries.length - 1].innings}</span>
                    </div>
                    <p>{inningsSummaries[inningsSummaries.length - 1].narrative}</p>
                    <ul>
                      {inningsSummaries[inningsSummaries.length - 1].highlights.map((highlight, index) => (
                        <li key={index}>{highlight}</li>
                      ))}
                    </ul>
                    <span className="ai-footnote">
                      Summary source: {inningsSummaries[inningsSummaries.length - 1].generatedBy === "gemini" ? "Gemini" : "verified match-data fallback"}
                    </span>
                  </section>
                )}
                <section className="panel ai-panel">
                  <div className="panel-heading">
                    <div>
                      <p className="eyebrow">POWERED BY GEMINI</p>
                      <h2>Ask the Match</h2>
                    </div>
                    <span className="ai-icon">{'\u2726'}</span>
                  </div>

                  <div className="ai-content">
                    <span className="ai-badge">LIVE MATCH AI</span>

                    <p>
                      Ask anything about the current match, score, players or
                      match situation.
                    </p>

                    <form onSubmit={handleAskMatch} className="ask-match-form">
                      <input
                        type="text"
                        value={question}
                        onChange={(event) => setQuestion(event.target.value)}
                        placeholder="e.g. Who is likely to win?"
                        maxLength={500}
                        disabled={aiLoading}
                      />

                      <button
                        type="submit"
                        disabled={aiLoading || question.trim().length < 3}
                      >
                        {aiLoading ? "Thinking..." : "Ask AI"}
                      </button>
                    </form>

                    {aiError && <p className="ai-error">{aiError}</p>}

                    {aiAnswer && (
                      <div className="ai-answer">
                        <strong>AI Answer</strong>
                        <p>{aiAnswer}</p>
                      </div>
                    )}

                    <span className="ai-footnote">
                      Answers generated using live match data.
                    </span>
                  </div>
                </section>

                <section className="panel prediction-panel">
                  <div className="panel-heading">
                    <div>
                      <p className="eyebrow">AI MATCH ANALYSIS</p>
                      <h2>Win Probability</h2>
                    </div>
                    <span className="prediction-icon">{'\u{1F3AF}'}</span>
                  </div>

                  {prediction ? (
                    <>
                      <div className="win-probability">
                        <div className="probability-team">
                          <span>{prediction.homeTeam}</span>
                          <strong>
                            {(prediction.homeWinProbability * 100).toFixed(1)}%
                          </strong>
                        </div>

                        <div className="probability-bar">
                          <div
                            className="probability-home"
                            style={{
                              width: `${prediction.homeWinProbability * 100}%`,
                            }}
                          />
                          <div
                            className="probability-away"
                            style={{
                              width: `${prediction.awayWinProbability * 100}%`,
                            }}
                          />
                        </div>

                        <div className="probability-team">
                          <span>{prediction.awayTeam}</span>
                          <strong>
                            {(prediction.awayWinProbability * 100).toFixed(1)}%
                          </strong>
                        </div>
                      </div>

                      <div className="predicted-winner">
                        <span>AI PREDICTED WINNER</span>
                        <strong>
                          {prediction.predictedWinner || "Match tied"}
                        </strong>
                      </div>

                      {prediction.projectedScore !== null &&
                        prediction.projectedScore !== undefined && (
                          <p className="prediction-note">
                            Projected first innings score:{" "}
                            {prediction.projectedScore}
                          </p>
                        )}

                      <p className="prediction-note">
                        Model: {prediction.modelVersion} {"\\u00B7"} Updated live
                      </p>
                    </>
                  ) : (
                    <p className="prediction-note">
                      Calculating match probabilities...
                    </p>
                  )}
                </section>
                <FanPrediction
                  match={match}
                  currentUser={currentUser}
                  onRequireAuth={() => setShowAuth(true)}
                />

                <section className="panel community-panel">
                  <div className="panel-heading">
                    <div>
                      <p className="eyebrow">COMMUNITY</p>
                      <h2>Fan Zone</h2>
                    </div>
                    <span>{'\u{1F4AC}'}</span>
                  </div>

                  <div className="chat-messages">
                    {chatMessages.length === 0 ? (
                      <p className="chat-note">
                        No messages yet. Start the conversation!
                      </p>
                    ) : (
                      chatMessages.map((item) => (
                        <div className="chat-preview" key={item._id}>
                          <div className="chat-avatar">
                            {item.username.charAt(0).toUpperCase()}
                          </div>
                          <div className="chat-message-content">
                            <strong>{item.username}</strong>
                            <p>{item.message}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <form className="chat-form" onSubmit={handleSendChat}>
                    <input
                      type="text"
                      placeholder="Share your thoughts..."
                      value={chatInput}
                      maxLength={300}
                      onChange={(event) => setChatInput(event.target.value)}
                    />

                    <button type="submit" disabled={!chatInput.trim()}>
                      Send
                    </button>
                  </form>

                  {chatError && <p className="chat-error">{chatError}</p>}
                </section>
              </aside>
            </div>
          </>
        )}

        <footer className="footer">
          <span>{"\\u00A9"} 2026 Krikbuzz Live</span>
          <span>Built for cricket fans, powered by technology.</span>
          <span>DEMO ENVIRONMENT</span>
        </footer>
      </main>
      {showAuth && (
        <div className="auth-overlay">
          <div className="auth-modal">
            <button className="auth-close" onClick={() => setShowAuth(false)}>
              {"\\u00D7"}
            </button>

            <AuthPanel
              onAuthenticated={(user) => {
                setCurrentUser(user);
                setShowAuth(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
