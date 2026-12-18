import {
  Area,
  AreaChart,
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { day, group, platforms, total, type Msg } from "./model";
const colors = ["#8b5cf6", "#18b8a1", "#f5a451"];
const tip = (
  <Tooltip
    contentStyle={{
      background: "var(--card)",
      border: "1px solid var(--line)",
      borderRadius: 10,
    }}
    itemStyle={{ color: "var(--text)" }}
    cursor={{ fill: "#8881" }}
  />
);
export default function Charts({
  rows,
  start,
  end,
  detail,
}: {
  rows: Msg[];
  start: string;
  end: string;
  detail: boolean;
}) {
  const daily = [];
  const dates = new Map(group(rows, (m) => day(m.at)));
  const cursor = new Date(start + "T12:00");
  for (
    let i = 0;
    i < 366 && day(+cursor) <= end;
    i++, cursor.setDate(cursor.getDate() + 1)
  ) {
    const date = day(+cursor),
      ms = dates.get(date) ?? [];
    daily.push({
      date,
      label: cursor.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      Input: total(ms, "user"),
      Output: total(ms, "assistant"),
      Tokens: total(ms),
    });
  }
  const dist = platforms.map((name) => ({
    name,
    value: total(rows.filter((m) => m.site === name)),
  }));
  const peak = Math.max(...daily.map((d) => d.Tokens), 1);
  const axes = (
    <>
      <CartesianGrid
        vertical={false}
        stroke="var(--line)"
        strokeDasharray="3 4"
      />
      <XAxis
        tick={{ fill: "var(--muted)" }}
        dataKey="label"
        axisLine={false}
        tickLine={false}
        minTickGap={24}
        tickMargin={10}
      />
      <YAxis
        tick={{ fill: "var(--muted)" }}
        width={45}
        axisLine={false}
        tickLine={false}
        tickFormatter={(n) => (n >= 1000 ? n / 1000 + "k" : n)}
      />
      {tip}
    </>
  );
  return (
    <div className="charts">
      <section>
        <h2>Token consumption</h2>
        <ResponsiveContainer width="100%" height={245}>
          <AreaChart data={daily} margin={{ top: 10, right: 16, bottom: 8 }}>
            <defs>
              <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor={colors[0]} stopOpacity={0.44} />
                <stop offset="1" stopColor={colors[0]} stopOpacity={0} />
              </linearGradient>
            </defs>
            {axes}
            <Area
              isAnimationActive={false}
              type="monotone"
              dataKey="Tokens"
              stroke={colors[0]}
              strokeWidth={2.5}
              fill="url(#fill)"
              dot={daily.length < 3}
            />
          </AreaChart>
        </ResponsiveContainer>
      </section>
      <section>
        <h2>By platform</h2>
        <div className="platform-ring">
          <ResponsiveContainer width="100%" height={154}>
            <PieChart>
              <Pie
                isAnimationActive={false}
                data={dist}
                dataKey="value"
                innerRadius={55}
                outerRadius={71}
                paddingAngle={3}
                stroke="none"
              >
                {dist.map((d, i) => (
                  <Cell key={d.name} fill={colors[i]} />
                ))}
              </Pie>
              {tip}
            </PieChart>
          </ResponsiveContainer>
          <strong>
            {Intl.NumberFormat("en", { notation: "compact" }).format(
              total(rows),
            )}
          </strong>
        </div>
        {dist.map((d, i) => (
          <div className="between" key={d.name}>
            <span>
              <i style={{ background: colors[i] }} />
              {d.name}
            </span>
            {Math.round((100 * d.value) / (total(rows) || 1))}%
          </div>
        ))}
      </section>
      <section>
        <h2>Input & output</h2>
        <p>
          <i style={{ background: colors[0] }} />
          Input　
          <i style={{ background: colors[1] }} />
          Output
        </p>
        <ResponsiveContainer width="100%" height={190}>
          <BarChart data={daily}>
            {axes}
            <Bar
              isAnimationActive={false}
              dataKey="Input"
              stackId="a"
              fill={colors[0]}
            />
            <Bar
              isAnimationActive={false}
              dataKey="Output"
              stackId="a"
              fill={colors[1]}
              radius={[3, 3, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </section>
      <section>
        <h2>Daily activity</h2>
        <div className="heat">
          {daily.map((d) => (
            <span
              key={d.date}
              aria-label={d.date + " " + d.Tokens}
              title={d.date + " · " + d.Tokens}
              style={{ opacity: 0.12 + (0.88 * d.Tokens) / peak }}
            />
          ))}
        </div>
        <p>
          Peak · {daily.find((d) => d.Tokens === peak)?.date} ·{" "}
          {peak.toLocaleString()} tokens
        </p>
      </section>
      {detail && (
        <section>
          <h2>Usage by hour</h2>
          <ResponsiveContainer width="100%" height={210}>
            <BarChart
              data={Array.from({ length: 24 }, (_, label) => ({
                label,
                Tokens: total(
                  rows.filter((m) => new Date(m.at).getHours() === label),
                ),
              }))}
            >
              {axes}
              <Bar
                isAnimationActive={false}
                dataKey="Tokens"
                fill={colors[0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </section>
      )}
    </div>
  );
}
