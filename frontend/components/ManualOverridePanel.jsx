import React, { useState } from "react";
import axios from "axios";

const ManualOverridePanel = ({ backendUrl }) => {
  const [form, setForm] = useState({ wallet: "", amountWei: "" });
  const [status, setStatus] = useState(null);

  const submit = async (evt) => {
    evt.preventDefault();
    try {
      await axios.post(`${backendUrl}/manual-pay`, form);
      setStatus({ type: "success", message: "Manual payment dispatched." });
    } catch (error) {
      setStatus({ type: "error", message: error.response?.data?.error || error.message });
    }
  };

  return (
    <div className="panel">
      <h3>Manual Override</h3>
      <form onSubmit={submit}>
        <label>
          Wallet / ID
          <input value={form.wallet} onChange={(e) => setForm({ ...form, wallet: e.target.value })} required />
        </label>
        <label>
          Amount (wei)
          <input value={form.amountWei} onChange={(e) => setForm({ ...form, amountWei: e.target.value })} required />
        </label>
        <button type="submit">Send Manual Payment</button>
      </form>
      {status && <p className={status.type}>{status.message}</p>}
      <style jsx>{`
        .panel { border: 1px solid rgba(255,255,255,0.15); border-radius: 12px; padding: 1rem; background: rgba(10, 18, 28, 0.95); color: #f1fbff; }
        form { display: grid; gap: 0.75rem; }
        label { font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.05em; }
        input { margin-top: 0.25rem; padding: 0.6rem; border-radius: 8px; border: 1px solid rgba(255,255,255,0.2); background: rgba(2,6,18,0.9); color: #fff; }
        button { padding: 0.75rem 1rem; border-radius: 999px; border: none; background: linear-gradient(120deg, #00c9ff, #92fe9d); color: #04121f; font-weight: 600; cursor: pointer; }
        .success { color: #4ade80; }
        .error { color: #ff647c; }
      `}</style>
    </div>
  );
};

export default ManualOverridePanel;
