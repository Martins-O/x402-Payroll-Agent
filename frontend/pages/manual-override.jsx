import ManualOverridePanel from "../components/ManualOverridePanel.jsx";

const API_BASE = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4000";

export default function ManualOverridePage() {
  return (
    <main style={{ padding: "2rem", background: "#010912", minHeight: "100vh", color: "#fff" }}>
      <h1>Manual Payroll Override</h1>
      <p>Push emergency one-off salaries through x402 in a few clicks.</p>
      <ManualOverridePanel backendUrl={API_BASE} />
    </main>
  );
}
