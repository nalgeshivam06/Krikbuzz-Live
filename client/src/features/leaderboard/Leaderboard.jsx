
import { useEffect, useState } from "react";
import { apiUrl } from "../../config/api";

function Leaderboard({ matchId = "demo" }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function fetchLeaderboard() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(
          apiUrl(`/api/matches/${encodeURIComponent(matchId)}/leaderboard`)
        );
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Failed to load leaderboard");
        }

        if (!cancelled) {
          setUsers(result.data || []);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchLeaderboard();

    return () => {
      cancelled = true;
    };
  }, [matchId]);

  if (loading) {
    return <section className="panel">Loading leaderboard...</section>;
  }

  if (error) {
    return <section className="panel">{error}</section>;
  }

  return (
    <section className="panel leaderboard-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">FAN RANKINGS</p>
          <h2>Leaderboard</h2>
        </div>
        <span>🏆</span>
      </div>

      {users.length === 0 ? (
        <p>No predictions scored for this match yet.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Fan</th>
                <th>Points</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.userId}>
                  <td>#{user.rank}</td>
                  <td>
                    <strong>{user.username}</strong>
                  </td>
                  <td>{user.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default Leaderboard;
