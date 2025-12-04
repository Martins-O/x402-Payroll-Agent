import dynamic from "next/dynamic";

const Dashboard = dynamic(() => import("../dashboard.jsx"), { ssr: false });

export default function Home() {
  return <Dashboard />;
}
