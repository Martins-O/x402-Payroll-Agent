import React from "react";
import useSWR from "swr";
import axios from "axios";

import EmployeeTable from "./components/EmployeeTable.jsx";
import ScoreCards from "./components/ScoreCards.jsx";
import HistoryTable from "./components/HistoryTable.jsx";
import CountdownCard from "./components/CountdownCard.jsx";
import ManualOverridePanel from "./components/ManualOverridePanel.jsx";

const API_BASE = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4000";
const fetcher = (url) => axios.get(url).then((res) => res.data);

const Dashboard = () => {
  const { data: employeeData } = useSWR(`${API_BASE}/employees`, fetcher, { refreshInterval: 10000 });
  const { data: historyData } = useSWR(`${API_BASE}/payroll-history`, fetcher, { refreshInterval: 15000 });

  const employees = employeeData?.employees || [];
  const history = historyData?.history || [];
  const lastRun = history[0]?.timestamp || new Date().toISOString();

  return (
    <main>
      <header>
        <div>
          <p>x402 PAYROLL AGENT</p>
          <h1>Avalanche-native payroll automation</h1>
        </div>
        <CountdownCard lastRun={lastRun} cadenceSeconds={Number(process.env.NEXT_PUBLIC_PAYROLL_CADENCE || 604800)} />
      </header>
      <ScoreCards employees={employees} history={history} />
      <section className="grid">
        <EmployeeTable employees={employees} />
        <ManualOverridePanel backendUrl={API_BASE} />
      </section>
      <HistoryTable history={history} />
      <style jsx>{`
        main { min-height: 100vh; padding: 2rem; background: radial-gradient(circle at top, #02101f, #01060b 55%); color: #fff; font-family: 'Space Grotesk', sans-serif; }
        header { display: flex; align-items: center; justify-content: space-between; gap: 1.5rem; margin-bottom: 2rem; }
        header p { letter-spacing: 0.3em; font-size: 0.75rem; color: #74f7ff; }
        header h1 { margin: 0.3rem 0 0; font-size: 2.5rem; max-width: 420px; }
        section.grid { display: grid; grid-template-columns: 2fr 1fr; gap: 1.5rem; margin: 2rem 0; }
        @media (max-width: 960px) {
          section.grid { grid-template-columns: 1fr; }
          header { flex-direction: column; }
        }
      `}</style>
    </main>
  );
};

export default Dashboard;
