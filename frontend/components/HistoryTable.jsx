import React from "react";

const HistoryTable = ({ history }) => {
  return (
    <div className="panel">
      <h3>Payment History</h3>
      <table>
        <thead>
          <tr>
            <th>Cycle</th>
            <th>Timestamp</th>
            <th>Tx Hash</th>
          </tr>
        </thead>
        <tbody>
          {history.map((row) => (
            <tr key={row.cycleId || row.timestamp}>
              <td>{row.cycleId || '—'}</td>
              <td>{row.timestamp}</td>
              <td>
                {row.txHash ? (
                  <a href={`https://testnet.snowtrace.io/tx/${row.txHash}`} target="_blank" rel="noreferrer">
                    {row.txHash.slice(0, 10)}...
                  </a>
                ) : (
                  'pending'
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <style jsx>{`
        .panel { background: rgba(7, 12, 20, 0.9); border-radius: 14px; padding: 1.25rem; border: 1px solid rgba(100, 255, 218, 0.15); }
        h3 { margin-top: 0; color: #e5f6ff; }
        table { width: 100%; border-collapse: collapse; }
        th, td { padding: 0.5rem; border-bottom: 1px solid rgba(255,255,255,0.05); color: #cfe9ff; font-size: 0.9rem; }
        a { color: #7fe3ff; }
      `}</style>
    </div>
  );
};

export default HistoryTable;
