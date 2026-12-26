import { useEffect, useState } from 'react'

function Leaderboard() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function fetchLeaderboard() {
      try {
        const response = await fetch('/api/leaderboard')
        const result = await response.json()

        if (!response.ok || !result.success) {
          throw new Error(result.message || 'Failed to load leaderboard')
        }

        setUsers(result.data)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchLeaderboard()
  }, [])

  if (loading) {
    return <section className="panel">Loading leaderboard...</section>
  }

  if (error) {
    return <section className="panel">{error}</section>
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
        <p>No users on the leaderboard yet.</p>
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
  )
}

export default Leaderboard