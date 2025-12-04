import React from "react";

const EmployeeTable = ({ employees }) => {
  if (!employees.length) {
    return <p className="empty">No employees synced yet.</p>;
  }
  return (
    <div className="panel">
      <div className="panel-header">
        <h3>Employee Contribution Scores</h3>
      </div>
      <table>
        <thead>
          <tr>
            <th>Name / Wallet</th>
            <th>Contribution Score</th>
            <th>Last Payroll</th>
          </tr>
        </thead>
        <tbody>
          {employees.map((emp) => (
            <tr key={emp.name}>
              <td>
                <strong>{emp.name}</strong>
                <div className="sub">{emp.wallet || emp.name}</div>
              </td>
              <td>{emp.contributionScore || 0}</td>
              <td>{emp.payrollHistory?.at(-1)?.timestamp || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <style jsx>{`
        .panel { background: rgba(26, 28, 35, 0.9); border: 1px solid rgba(116, 247, 255, 0.2); border-radius: 14px; padding: 1.25rem; }
        .panel-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; }
        table { width: 100%; border-collapse: collapse; color: #f6f7fb; }
        th { text-align: left; text-transform: uppercase; font-size: 0.7rem; letter-spacing: 0.08em; color: #81d0ff; }
        td { padding: 0.75rem 0; border-bottom: 1px solid rgba(255,255,255,0.05); }
        .sub { font-size: 0.8rem; color: #8ea9c1; }
        .empty { padding: 1rem; color: #9cb8cc; }
      `}</style>
    </div>
  );
};

export default EmployeeTable;
