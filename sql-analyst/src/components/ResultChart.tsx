"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Row = Record<string, string | number>;

export function ResultChart({ data }: { data: Row[] }) {
  if (!data || data.length === 0) return null;

  const keys = Object.keys(data[0]);
  const labelKey = keys.find((k) => typeof data[0][k] === "string") ?? keys[0];
  const valueKey = keys.find((k) => typeof data[0][k] === "number") ?? keys[1];
  if (!labelKey || !valueKey) return null;

  return (
    <div className="h-64 w-full rounded-lg border border-border bg-panel p-4">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid stroke="#232D38" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey={labelKey} stroke="#8A97A6" fontSize={12} tickLine={false} />
          <YAxis stroke="#8A97A6" fontSize={12} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.03)" }}
            contentStyle={{
              background: "#131A22",
              border: "1px solid #232D38",
              borderRadius: 8,
              color: "#E7ECF2",
              fontSize: 12,
            }}
          />
          <Bar dataKey={valueKey} fill="#E8A54B" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
