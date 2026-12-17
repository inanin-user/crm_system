"use client";
import { useState } from "react";
import { withBasePath } from "@/lib/basePath"; // adjust to your path

export default function CheckinPage() {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const checkin = async () => {
    const token = new URLSearchParams(window.location.search).get("t");
    if (!token) {
      setMessage("二維碼無效，請重新掃描");
      return;
    }

    setLoading(true);
    setMessage("");
    try {
      const res = await fetch(withBasePath("/api/attendance/qr-checkin"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      if (res.status === 401) {
        const back = `/scan-checkin${window.location.search}`;
        window.location.href = withBasePath(`/login?redirect=${encodeURIComponent(back)}`);
        return;
      }

      const result = await res.json();
      setMessage(result.message);
      if (res.ok) setDone(true);
    } catch {
      setMessage("網絡錯誤，請重試");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="p-6 text-center">
      <button
        onClick={checkin}
        disabled={loading || done}
        className="px-6 py-3 bg-blue-600 text-white rounded-md disabled:opacity-50"
      >
        {done ? "已簽到" : loading ? "簽到中..." : "確認簽到"}
      </button>
      <p className="mt-4">{message}</p>
    </main>
  );
}