import React from "react";

const formatWeiToAvax = (wei) => {
  if (wei === 0n) return "0.00";
  const base = 10n ** 18n;
  const major = wei / base;
  const remainder = wei % base;
  const remString = remainder.toString().padStart(18, "0").slice(0, 2);
  return `${major}.${remString}`;
};

const ScoreCards = ({ employees, history }) => {
  const payrollRuns = history.length;
  const avgScore = employees.length
    ? Math.round(employees.reduce((acc, emp) => acc + (emp.contributionScore || 0), 0) / employees.length)
    : 0;
  const totalPaidWei = history.reduce((acc, h) => acc + BigInt(h.totalPaid || 0), 0n);
  const totalPaid = formatWeiToAvax(totalPaidWei);

  const cards = [
    { label: "Avg Contribution Score", value: avgScore },
    { label: "Payroll Runs", value: payrollRuns },
    { label: "Total Paid", value: `${totalPaid} AVAX` },
  ];

  return (
    <div className="cards">
      {cards.map((card) => (
        <div key={card.label} className="card">
          <p>{card.label}</p>
          <h2>{card.value}</h2>
        </div>
      ))}
      <style jsx>{`
        .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; }
        .card { border: 1px solid rgba(116, 247, 255, 0.25); border-radius: 12px; padding: 1rem; background: linear-gradient(145deg, rgba(9, 9, 11, 0.8), rgba(8, 16, 24, 0.85)); color: #f4faff; }
        .card p { font-size: 0.75rem; letter-spacing: 0.08em; text-transform: uppercase; color: #81d0ff; }
        .card h2 { margin: 0.45rem 0 0; font-size: 1.9rem; }
      `}</style>
    </div>
  );
};

export default ScoreCards;
