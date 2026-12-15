import { useEffect, useRef, useState } from "react";
import type { Analysis } from "../python/analyze";

interface Props {
  data: Analysis;
  time: number; // events up to and including this time are visible
  current: number | null;
  hidden: number | null; // node whose return value is being predicted
}

const ROW = 96;
const PAD = 24;

export function Tree({ data, time, current, hidden }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const longest = data.nodes.reduce((m, n) => Math.max(m, n.label.length, (n.ret?.length ?? 0) + 2), 4);
  const nodeW = Math.min(200, Math.max(58, longest * 7.6 + 16));
  const slot = nodeW + 14;
  const width = Math.max(1, data.leaves) * slot + PAD * 2;
  const height = (data.maxDepth + 1) * ROW + PAD;
  const px = (x: number) => PAD + x * slot + slot / 2;
  const py = (depth: number) => PAD + depth * ROW;

  // Keep the active call in view by scrolling the canvas only, never the page.
  useEffect(() => {
    const el = box.current;
    const n = current === null ? data.nodes[0] : data.nodes[current];
    if (!el || !n) return;
    el.scrollTo({ left: px(n.x) * zoom - el.clientWidth / 2, top: py(n.depth) * zoom - el.clientHeight / 2 });
  }, [current, zoom, data]);

  const visible = data.nodes.filter((n) => n.start <= time);
  // The call that has just answered: show its value travelling up to the caller.
  const sent = current === null ? null : data.nodes[current];
  const returning = sent && sent.end === time && sent.parent !== null && sent.id !== hidden ? sent : null;
  return (
    <div className="stage">
      <div className="zoom">
        <button onClick={() => setZoom((z) => Math.max(0.3, z / 1.25))} aria-label="Zoom out">−</button>
        <button onClick={() => setZoom(Math.max(0.3, Math.min(1, (box.current!.clientWidth - 8) / width)))}>Fit</button>
        <button onClick={() => setZoom((z) => Math.min(2, z * 1.25))} aria-label="Zoom in">+</button>
      </div>
      <div className="canvas" ref={box} tabIndex={0} aria-label="Recursion tree">
        <svg width={width * zoom} height={height * zoom} viewBox={`0 0 ${width} ${height}`}>
          {visible.map((n) => {
            if (n.parent === null) return null;
            const p = data.nodes[n.parent];
            const y1 = py(p.depth) + 44;
            const y2 = py(n.depth);
            return (
              <path key={"e" + n.id} className={n === returning ? "edge returning" : "edge"}
                d={`M${px(p.x)},${y1} C${px(p.x)},${(y1 + y2) / 2} ${px(n.x)},${(y1 + y2) / 2} ${px(n.x)},${y2}`} />
            );
          })}
          {visible.map((n) => {
            const done = n.end !== null && n.end <= time;
            const cls = ["node", n.kind, done ? "done" : "open", n.id === current && "current"].filter(Boolean).join(" ");
            return (
              <g key={n.id} className={cls} transform={`translate(${px(n.x) - nodeW / 2},${py(n.depth)})`}>
                <title>{`${n.key}${done && n.id !== hidden ? ` returns ${n.ret}` : ""}`}</title>
                <rect width={nodeW} height={44} rx={10} />
                <text x={nodeW / 2} y={18} className="name">{n.label}</text>
                <text x={nodeW / 2} y={36} className="ret">
                  {n.id === hidden ? "= ?" : done ? `= ${n.ret!.length > 24 ? n.ret!.slice(0, 23) + "…" : n.ret}` : "…"}
                </text>
              </g>
            );
          })}
          {returning && (() => {
            const p = data.nodes[returning.parent!];
            const text = `${returning.ret!.length > 14 ? returning.ret!.slice(0, 13) + "…" : returning.ret} ↑`;
            const w = text.length * 8 + 12;
            return (
              <g className="bubble" transform={`translate(${(px(p.x) + px(returning.x)) / 2},${(py(p.depth) + 44 + py(returning.depth)) / 2})`}>
                <rect x={-w / 2} y={-11} width={w} height={22} rx={11} />
                <text y={4}>{text}</text>
              </g>
            );
          })()}
        </svg>
      </div>
      <ul className="legend">
        <li className="new">First time</li>
        <li className="repeat">Solved again</li>
        <li className="cached">From memo</li>
        <li className="base">Base case</li>
        <li>Dashed border: still waiting</li>
      </ul>
    </div>
  );
}
