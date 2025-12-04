import React, { useEffect, useState } from "react";
import dayjs from "dayjs";

const CountdownCard = ({ lastRun, cadenceSeconds = 604800 }) => {
  const [remaining, setRemaining] = useState("");

  useEffect(() => {
    const timer = setInterval(() => {
      const target = dayjs(lastRun).add(cadenceSeconds, "second");
      const diff = target.diff(dayjs(), "second");
      const safeDiff = diff > 0 ? diff : 0;
      const days = Math.floor(safeDiff / 86400);
      const hours = Math.floor((safeDiff % 86400) / 3600);
      const minutes = Math.floor((safeDiff % 3600) / 60);
      setRemaining(`${days}d ${hours}h ${minutes}m`);
    }, 1000);
    return () => clearInterval(timer);
  }, [lastRun, cadenceSeconds]);

  return (
    <div className="countdown">
      <p>Next Payroll Cycle</p>
      <h2>{remaining || "calculating"}</h2>
      <style jsx>{`
        .countdown { border: 1px dashed rgba(127, 227, 255, 0.3); border-radius: 14px; padding: 1.5rem; background: rgba(8, 25, 40, 0.8); color: #eff8ff; }
        p { text-transform: uppercase; letter-spacing: 0.08em; color: #7fe3ff; }
        h2 { font-size: 2rem; margin: 0.4rem 0 0; }
      `}</style>
    </div>
  );
};

export default CountdownCard;
