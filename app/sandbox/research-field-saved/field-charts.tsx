import type { ReactNode } from "react";
import { FOREST, ONCOPRINT, RESPONSE, ADVERSE } from "./field-data";
import { NODULE } from "./case-data";
import styles from "./research-field.module.css";

/** The same scatter every time, on the server and in the browser. */
function scatter(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}
const round = (value: number) => Math.round(value * 10) / 10;
const points = (list: number[][]) => list.map(([x, y]) => `${round(x)},${round(y)}`).join(" ");

function Chart({ w, h, children }: { w: number; h: number; children: ReactNode }) {
  return <svg className={styles.chart} viewBox={`0 0 ${w} ${h}`} width={w} height={h}>{children}</svg>;
}

function Axes({ w, h, left, bottom, xs, ys }: { w: number; h: number; left: number; bottom: number; xs: string[]; ys: string[] }) {
  const floor = h - bottom;
  return (
    <>
      <path className={styles.axis} d={`M${left} 6V${floor}H${w}`} />
      {xs.map((label, i) => {
        const x = round(left + (i / (xs.length - 1)) * (w - left - 10));
        return <g key={label}><path className={styles.axis} d={`M${x} ${floor}v4`} /><text x={x} y={floor + 16} textAnchor={i ? "middle" : "start"}>{label}</text></g>;
      })}
      {ys.map((label, i) => {
        const y = round(10 + (i / (ys.length - 1)) * (floor - 10));
        return <g key={label}><path className={styles.axis} d={`M${left - 4} ${y}h4`} /><text x={left - 8} y={y + 4} textAnchor="end">{label}</text></g>;
      })}
    </>
  );
}

/** Survival, as steps, with ticks where people left the study. */
export function Survival() {
  const [w, h, left, bottom] = [256, 190, 32, 24];
  const floor = h - bottom;
  const arm = (rate: number, seed: number) => {
    const random = scatter(seed);
    const line: number[][] = [[left, 10]];
    const censored: number[][] = [];
    let y = 1;
    for (let i = 1; i <= 34; i++) {
      const x = left + (i / 34) * (w - left - 10);
      line.push([x, 10 + (1 - y) * (floor - 10)]);
      y *= 1 - rate * (0.3 + random() * 1.4);
      line.push([x, 10 + (1 - y) * (floor - 10)]);
      if (random() > 0.6 && i > 8) censored.push([x, 10 + (1 - y) * (floor - 10)]);
    }
    return { line, censored };
  };
  const [a, b] = [arm(0.028, 41), arm(0.066, 77)];
  return (
    <>
      <Chart w={w} h={h}>
        <Axes w={w} h={h} left={left} bottom={bottom} xs={["0", "6", "12", "18", "24"]} ys={["100", "75", "50", "25", "0"]} />
        <path className={styles.faint} d={`M${left} ${10 + (floor - 10) / 2}H${w}`} />
        {[a, b].map((one, i) => (
          <g key={i} data-accent={i === 0} data-second={i === 1}>
            <polyline className={styles.line} points={points(one.line)} />
            {one.censored.map(([x, y]) => <path key={x} className={styles.line} d={`M${round(x)} ${round(y - 3)}v6`} />)}
          </g>
        ))}
      </Chart>
      <table className={styles.table}>
        <tbody>
          <tr><th scope="row">At risk</th><td>274</td><td>241</td><td>198</td><td>142</td><td>87</td></tr>
          <tr><th scope="row">Control</th><td>274</td><td>203</td><td>121</td><td>64</td><td>22</td></tr>
        </tbody>
      </table>
    </>
  );
}

export function Waterfall() {
  const [w, h] = [540, 150];
  const step = (w - 34) / RESPONSE.length;
  const y = (value: number) => round(42 - value);
  return (
    <Chart w={w} h={h}>
      {[40, 0, -30, -100].map((value) => <g key={value}><path className={value ? styles.faint : styles.axis} d={`M34 ${y(value)}H${w}`} /><text x="28" y={y(value) + 4} textAnchor="end">{value}</text></g>)}
      {RESPONSE.map((value, i) => (
        <rect key={i} x={round(34 + i * step + 2)} width={round(step - 4)} y={Math.min(y(0), y(value))} height={Math.abs(value)} data-tone={value > 20 ? "accent" : value > -30 ? "light" : "ink"} />
      ))}
    </Chart>
  );
}

export function Forest() {
  const x = (value: number) => round(176 + ((Math.log(value) - Math.log(0.25)) / (Math.log(1.4) - Math.log(0.25))) * 240);
  const h = FOREST.length * 20 + 26;
  return (
    <Chart w={540} h={h}>
      <path className={styles.faint} d={`M${x(1)} 0V${h - 20}`} />
      {FOREST.map(([label, n, ratio, low, high], i) => {
        const y = 10 + i * 20;
        const last = i === FOREST.length - 1;
        return (
          <g key={label} data-accent={last}>
            <text className={styles.strong} x="0" y={y + 4}>{label}</text>
            <text x="164" y={y + 4} textAnchor="end">{n}</text>
            <path className={styles.line} d={`M${x(low)} ${y}H${x(high)}`} />
            {i ? <rect x={x(ratio) - 3.5} y={y - 3.5} width="7" height="7" data-tone={last ? "accent" : "ink"} /> : <path data-tone="ink" d={`M${x(ratio) - 7} ${y}l7 -5 7 5 -7 5z`} />}
            <text x="540" y={y + 4} textAnchor="end">{`${ratio.toFixed(2)} (${low.toFixed(2)}–${high.toFixed(2)})`}</text>
          </g>
        );
      })}
      {[0.25, 0.5, 1].map((value) => <text key={value} x={x(value)} y={h - 4} textAnchor="middle">{value}</text>)}
    </Chart>
  );
}

export function Volcano() {
  const [w, h, left, bottom] = [256, 200, 32, 24];
  const random = scatter(9);
  const dots = Array.from({ length: 190 }, () => {
    const change = (random() + random() + random() - 1.5) * 2.6;
    const power = Math.min(1, Math.abs(change) ** 1.6 * 0.16 * (0.3 + random() * 1.2) + random() * 0.07);
    return [left + ((change + 4) / 8) * (w - left - 10), h - bottom - 4 - power * 150, Math.abs(change) > 1.3 && power > 0.2 ? (change > 0 ? 2 : 1) : 0];
  });
  return (
    <Chart w={w} h={h}>
      <Axes w={w} h={h} left={left} bottom={bottom} xs={["−4", "−2", "0", "2", "4"]} ys={["40", "20", "0"]} />
      <path className={styles.faint} d={`M${left} 142H${w}M107 8V176M179 8V176`} />
      {dots.map(([x, y, kind], i) => <circle key={i} cx={round(x)} cy={round(y)} r={kind ? 2 : 1.4} data-tone={["light", "second", "accent"][kind]} />)}
      <circle cx="217" cy="34" r="3" data-tone="accent" /><text className={styles.strong} x="209" y="31" textAnchor="end">MET</text>
      <circle cx="64" cy="66" r="2" data-tone="second" /><text className={styles.strong} x="72" y="64">RB1</text>
    </Chart>
  );
}

export function Oncoprint() {
  return (
    <Chart w={256} h={ONCOPRINT.length * 16}>
      {ONCOPRINT.map(([gene, marks], row) => (
        <g key={gene}>
          <text className={styles.strong} x="0" y={row * 16 + 11}>{gene}</text>
          {Array.from(marks.slice(0, 32), (mark, i) => (
            <rect key={i} x={round(60 + i * 6.1)} y={row * 16 + (mark === "m" ? 4 : 1)} width="4.3" height={mark === "m" ? 6 : 12} data-tone={mark === "." ? "ghost" : mark === "a" ? "accent" : mark === "d" ? "second" : "ink"} />
          ))}
        </g>
      ))}
    </Chart>
  );
}

export function DoseResponse() {
  const [w, h, left, bottom] = [256, 160, 32, 24];
  const curve = (middle: number, floor: number) => Array.from({ length: 41 }, (_, i) => [left + (i / 40) * (w - left - 10), 12 + (1 - floor) * 120 * (1 - 1 / (1 + Math.exp((i / 40 - middle) * 13)))]);
  return (
    <Chart w={w} h={h}>
      <Axes w={w} h={h} left={left} bottom={bottom} xs={["0.1", "1", "10", "100", "1k"]} ys={["100", "50", "0"]} />
      {[curve(0.32, 0.02), curve(0.55, 0.08), curve(0.8, 0.25)].map((line, i) => (
        <g key={i} data-accent={i === 0} data-second={i === 1}>
          <polyline className={styles.line} points={points(line)} />
          {line.filter((_, at) => at % 6 === 2).map(([x, y]) => <circle key={x} className={styles.dot} cx={round(x)} cy={round(y)} r="2.6" />)}
        </g>
      ))}
    </Chart>
  );
}

export function Swimmers() {
  const stays = [212, 198, 187, 171, 166, 149, 138, 121, 117, 96, 88, 71, 60, 42];
  return (
    <Chart w={256} h={stays.length * 11 + 18}>
      {stays.map((stay, i) => (
        <g key={stay}>
          <text x="0" y={i * 11 + 9} style={{ fontSize: 8 }}>{String(i + 1).padStart(2, "0")}</text>
          <path className={styles.line} d={`M24 ${i * 11 + 6}H${24 + stay}`} />
          <circle cx={24 + ((i * 17) % 30) + 16} cy={i * 11 + 6} r="3" className={styles.dot} />
          {i < 5 ? <path data-tone="accent" d={`M${26 + stay} ${i * 11 + 2}l8 4 -8 4z`} /> : <path className={styles.line} d={`M${24 + stay} ${i * 11 + 2.5}v7`} />}
        </g>
      ))}
      <text x="24" y={stays.length * 11 + 16}>0</text><text x="130" y={stays.length * 11 + 16} textAnchor="middle">12</text><text x="256" y={stays.length * 11 + 16} textAnchor="end">24 mo</text>
    </Chart>
  );
}

export function Nodule() {
  const at = NODULE.map((value, i) => [4 + i * 45, 18 + ((22 - value) / 12) * 64]);
  return (
    <Chart w={256} h={92}>
      <polyline className={styles.line} points={points(at)} />
      {at.map(([x, y], i) => <g key={x} data-accent={i === 5}><circle className={styles.dot} cx={x} cy={round(y)} r="3" />{[0, 1, 4, 5].includes(i) && <text x={x + (i === 0 || i === 5 ? 8 : 0)} y={round(y) + (i === 0 || i === 5 ? 4 : -9)} textAnchor={i === 0 || i === 5 ? "start" : "middle"}>{NODULE[i]}</text>}</g>)}
    </Chart>
  );
}

export function Adverse() {
  return (
    <Chart w={256} h={ADVERSE.length * 17}>
      {ADVERSE.map(([name, any, severe], i) => (
        <g key={name}>
          <text className={styles.strong} x="0" y={i * 17 + 12}>{name}</text>
          <rect x="90" y={i * 17 + 5} width={any * 2} height="7" data-tone="light" />
          <rect x="90" y={i * 17 + 5} width={severe * 2} height="7" data-tone="ink" />
          <text x="256" y={i * 17 + 12} textAnchor="end">{any}%</text>
        </g>
      ))}
    </Chart>
  );
}
