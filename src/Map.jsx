import React, { useState, useMemo, useRef, useLayoutEffect } from "react";
import {
  Monitor,
  Server,
  Database,
  Layers,
  ChevronDown,
  ChevronRight,
  PanelTop,
  Box,
  Braces,
  Table2,
  Plus,
  Minus,
  Maximize,
  Scan,
  Minimize,
  SlidersHorizontal,
  Check,
  Folder,
  ShoppingCart,
  ShieldCheck,
  Package,
  CreditCard,
  ReceiptText,
  Users,
  ShoppingBag,
  Boxes,
  LogIn,
  PanelsTopLeft,
  Network,
  Route,
  Workflow,
  FileCode2,
  CodeXml,
  UserRound,
  LayoutGrid,
  PanelRight,
  RotateCcw,
} from "lucide-react";
const groups = ["Frontend", "Backend", "Database", "Other"];
const icons = [Monitor, Server, Database, Folder];
const colors = ["#3977ee", "#8756e7", "#099e79", "#68758b"];
const types = {
  LoginPage: LogIn,
  ProductList: LayoutGrid,
  CartDrawer: ShoppingCart,
  CheckoutPage: CreditCard,
  AuthService: ShieldCheck,
  ProductService: Package,
  OrderService: ReceiptText,
  CartService: ShoppingCart,
  PaymentService: CreditCard,
  User: UserRound,
  Product: Box,
  Order: ShoppingBag,
};
const W = 250,
  gap = 92,
  head = 55,
  step = 86,
  H = 70;
function layout(files, edges, closed, visible) {
  const layers = groups.filter(
    (l) => visible.includes(l) && files.some((f) => f.layer === l),
  );
  const nodes = new Map(),
    cols = layers.map((l, i) => {
      const items = files.filter((f) => f.layer === l),
        ci = groups.indexOf(l);
      const h = closed.includes(l) ? head : head + items.length * step;
      const x = i * (W + gap),
        y = -h / 2;
      items.forEach((f, k) =>
        nodes.set(f.path, {
          x,
          y: y + (closed.includes(l) ? head / 2 : head + k * step + H / 2),
          ci,
          closed: closed.includes(l),
        }),
      );
      return { l, ci, items, h, x, y };
    });
  const width = layers.length * (W + gap) - gap,
    height = Math.max(0, ...cols.map((c) => c.h));
  const links = [];
  for (const e of edges) {
    const a = nodes.get(e.from),
      b = nodes.get(e.to);
    if (!a || !b || (a.closed && a.x === b.x)) continue;
    const sign = b.x >= a.x ? 1 : -1;
    const same = a.x === b.x;
    const x1 = a.x + (sign > 0 ? W - (a.closed ? 0 : 15) : a.closed ? 0 : 15),
      x2 =
        b.x + (sign < 0 || same ? W - (b.closed ? 0 : 15) : b.closed ? 0 : 15);
    const y1 = a.y,
      y2 = b.y;
    let d;
    if (same) {
      let via = x1 + 46 + Math.min(22, Math.abs(y2 - y1) / 5);
      d =
        "M" +
        x1 +
        " " +
        y1 +
        " C" +
        via +
        " " +
        y1 +
        " " +
        via +
        " " +
        y2 +
        " " +
        x2 +
        " " +
        y2;
    } else if (Math.abs(a.x - b.x) > W + gap) {
      const mid = -height / 2 - 22;
      d =
        "M" +
        x1 +
        " " +
        y1 +
        " C" +
        (x1 + sign * 84) +
        " " +
        y1 +
        " " +
        (x1 + sign * 12) +
        " " +
        mid +
        " " +
        (x1 + sign * 106) +
        " " +
        mid +
        " H" +
        (x2 - sign * 106) +
        " C" +
        (x2 - sign * 12) +
        " " +
        mid +
        " " +
        (x2 - sign * 84) +
        " " +
        y2 +
        " " +
        x2 +
        " " +
        y2;
    } else
      d =
        "M" +
        x1 +
        " " +
        y1 +
        " C" +
        (x1 + sign * 61) +
        " " +
        y1 +
        " " +
        (x2 - sign * 61) +
        " " +
        y2 +
        " " +
        x2 +
        " " +
        y2;
    links.push({
      ...e,
      d,
      x1,
      y1,
      x2,
      y2,
      sign: same ? -1 : sign,
      ci: a.ci,
      ti: b.ci,
    });
  }
  return { cols, nodes, links, width, height };
}
export function Diagram({
  graph,
  select,
  selected,
  full,
  setFull,
  focus,
  setFocus,
}) {
  const defaults = graph.list.some((f) => f.layer !== "Other")
    ? groups.slice(0, 3)
    : groups;
  const [closed, collapse] = useState([]),
    [visible, filter] = useState(defaults),
    [kinds, toggleKind] = useState(["Verified", "Inferred"]),
    [menu, open] = useState(""),
    [hover, highlight] = useState(""),
    [size, resize] = useState([1100, 740]),
    [camera, move] = useState({ x: 0, y: 0, z: 1 }),
    [page, setPage] = useState(0);
  const canvas = useRef(null),
    drag = useRef(null);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([e]) =>
      resize([e.contentRect.width, e.contentRect.height]),
    );
    observer.observe(canvas.current);
    return () => observer.disconnect();
  }, []);
  const [w, h] = size;
  const files = graph.list;
  const available = groups.filter((l) => graph.list.some((f) => f.layer === l));
  const shown = files.filter((f) => visible.includes(f.layer));
  const activePage = focus
    ? Math.max(0, Math.floor(shown.findIndex((f) => f.path === focus) / 30))
    : Math.min(page, Math.max(0, Math.ceil(shown.length / 30) - 1));
  useLayoutEffect(() => {
    setPage(activePage);
  }, [activePage]);
  const chunk = shown.slice(activePage * 30, activePage * 30 + 30);
  const model = layout(
    chunk,
    graph.edges.filter((e) =>
      kinds.includes(e.inferred ? "Inferred" : "Verified"),
    ),
    closed,
    visible,
  );
  const { width, height, cols, links, nodes } = model;
  const narrow = w < 690;
  const base = narrow
    ? Math.max(0.72, Math.min(1.1, (w - 58) / W, (h - 194) / height))
    : Math.max(0.55, Math.min(1.12, (w - 70) / width, (h - 147) / height));
  const center = cols[Math.floor((cols.length - 1) / 2)];
  const centeredX = center ? (width / 2 - center.x - W / 2) * base : 0;
  useLayoutEffect(() => {
    if (!focus) move({ x: narrow ? centeredX : 0, y: 0, z: 1 });
  }, [narrow, width, base, activePage]);

  const z = camera.z * base,
    origin = [w / 2 + camera.x, h / 2 + camera.y];
  const left = origin[0] - (width * z) / 2,
    top = origin[1];
  const fit = () =>
    move({
      x: 0,
      y: 0,
      z: narrow
        ? Math.min(1, (w - 20) / width / base, (h - 130) / height / base)
        : Math.min(1, (h - 120) / height / base),
    });
  useLayoutEffect(() => {
    if (focus) {
      const l = graph.by.get(focus).layer;
      if (!visible.includes(l)) filter([...visible, l]);
      if (closed.includes(l)) collapse(closed.filter((v) => v !== l));
    }
  }, [focus]);
  useLayoutEffect(() => {
    if (focus && nodes.has(focus)) {
      let n = nodes.get(focus);
      if (
        narrow ||
        height * base > h - 130 ||
        width * base > w - 20 ||
        selected
      )
        move({
          x: (width / 2 - n.x - W / 2) * base - (selected && w > 690 ? 170 : 0),
          y: height * base > h - 130 ? -n.y * base : 0,
          z: 1,
        });
    }
  }, [focus, visible, closed, w, h]);
  const active = hover || selected || focus;
  const related = new Set([
    active,
    ...links.flatMap((e) =>
      e.from === active ? [e.to] : e.to === active ? [e.from] : [],
    ),
  ]);
  function zoom(factor, x = 0, y = 0) {
    move((c) => {
      const z = Math.max(0.15, Math.min(3, c.z * factor)),
        r = z / c.z;
      return { z, x: x + (c.x - x) * r, y: y + (c.y - y) * r };
    });
  }
  const flip = (arr, k) =>
    arr.includes(k) ? arr.filter((x) => x !== k) : [...arr, k];
  const mm = Math.min(130 / width, 76 / height);
  return (
    <section
      className="canvas"
      ref={canvas}
      onWheel={(e) => {
        const r = canvas.current.getBoundingClientRect();
        zoom(
          Math.exp(-e.deltaY * 0.0016),
          e.clientX - r.x - w / 2,
          e.clientY - r.y - h / 2,
        );
      }}
      onPointerDown={(e) => {
        if (e.target.closest("button,.popup,.minimap,input")) return;
        open("");
        drag.current = { x: e.clientX - camera.x, y: e.clientY - camera.y };
        canvas.current.setPointerCapture(e.pointerId);
        setFocus("");
      }}
      onPointerMove={(e) => {
        if (drag.current)
          move({
            ...camera,
            x: e.clientX - drag.current.x,
            y: e.clientY - drag.current.y,
          });
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      style={{ backgroundPosition: camera.x + "px " + camera.y + "px" }}
    >
      <div className="map-tools">
        <button
          className="float"
          onClick={() => open(menu === "layers" ? "" : "layers")}
        >
          <Layers size={16} />
          {visible.length >= 3
            ? "All layers"
            : visible.length === 1
              ? visible[0]
              : visible.length + " layers"}
          <ChevronDown size={14} />
        </button>
        <button
          title="Filter connections"
          aria-label="Filter connections"
          className={"float square " + (kinds.length !== 2 ? "on" : "")}
          onClick={() => open(menu === "links" ? "" : "links")}
        >
          <SlidersHorizontal size={16} />
        </button>
        {menu && (
          <div className="popup filters">
            <label>
              {menu === "layers" ? "Visible layers" : "Relationship types"}
            </label>
            {(menu === "layers" ? available : ["Verified", "Inferred"]).map(
              (item) => {
                const arr = menu === "layers" ? visible : kinds;
                return (
                  <button
                    key={item}
                    onClick={() => {
                      if (menu === "layers") {
                        const next = flip(arr, item);
                        if (!next.some((l) => available.includes(l))) return;
                        filter(next);
                        setFocus("");
                        setPage(0);
                        fit();
                      } else toggleKind(flip(arr, item));
                    }}
                  >
                    <span
                      className={
                        "tick " + (arr.includes(item) ? "checked" : "")
                      }
                    >
                      {arr.includes(item) && <Check size={12} />}
                    </span>
                    {item}
                  </button>
                );
              },
            )}
            <button
              onClick={() => {
                filter(defaults);
                toggleKind(["Verified", "Inferred"]);
                setPage(0);
                open("");
                setFocus("");
                fit();
              }}
            >
              <RotateCcw size={14} />
              Reset filters
            </button>
          </div>
        )}
        {shown.length > 30 && (
          <div className="float pagination">
            <button
              disabled={!activePage}
              onClick={() => {
                setFocus("");
                setPage(activePage - 1);
                fit();
              }}
            >
              Prev
            </button>
            {activePage + 1} / {Math.ceil(shown.length / 30)}
            <button
              disabled={(activePage + 1) * 30 >= shown.length}
              onClick={() => {
                setFocus("");
                setPage(activePage + 1);
                fit();
              }}
            >
              Next
            </button>
          </div>
        )}
      </div>
      <button
        className="float square expand"
        title={full ? "Exit full screen" : "Full screen"}
        onClick={() => setFull(!full)}
      >
        {full ? <Minimize size={17} /> : <Maximize size={17} />}
      </button>
      <div
        className="world"
        style={{
          transform: "translate(" + left + "px," + top + "px) scale(" + z + ")",
        }}
      >
        {cols.map(({ l, ci, items, h, x, y }) => (
          <div
            key={l}
            className={"group layer" + ci}
            style={{ left: x, top: y, width: W, height: h }}
          >
            <button
              className="grouphead"
              onClick={() => {
                collapse(flip(closed, l));
                setFocus("");
              }}
            >
              {React.createElement(icons[ci], { size: 18 })}
              {l}
              <span>{items.length}</span>
              {closed.includes(l) ? (
                <ChevronRight size={16} />
              ) : (
                <ChevronDown size={16} />
              )}
            </button>
          </div>
        ))}
        <svg className="wires" width="1" height="1">
          {links.map((e, i) => {
            const c = colors[e.ci];
            return (
              <g
                key={i}
                opacity={
                  active && active !== e.from && active !== e.to ? 0.14 : 1
                }
              >
                <path
                  d={e.d}
                  stroke={c}
                  strokeWidth={1.7}
                  fill="none"
                  strokeDasharray={e.inferred ? "6 5" : ""}
                  opacity=".82"
                />
                <circle
                  cx={e.x1}
                  cy={e.y1}
                  r="4"
                  fill="white"
                  stroke={c}
                  strokeWidth="2"
                />
                <path
                  d={
                    "M" +
                    (e.x2 - e.sign * 11) +
                    " " +
                    (e.y2 - 4.6) +
                    " l" +
                    e.sign * 8 +
                    " 4.6 l" +
                    -e.sign * 8 +
                    " 4.6Z"
                  }
                  fill={c}
                />
              </g>
            );
          })}
        </svg>
        {chunk.map((f) => {
          const n = nodes.get(f.path);
          if (!n || n.closed) return null;
          const Icon =
            (Object.hasOwn(types, f.name) ? types[f.name] : null) ||
            [PanelTop, Braces, Table2, FileCode2][n.ci];
          return (
            <button
              className={
                "node layer" + n.ci + (active === f.path ? " selected" : "")
              }
              key={f.path}
              style={{
                left: n.x + 15,
                top: n.y - H / 2,
                width: W - 30,
                height: H,
                opacity: active && !related.has(f.path) ? 0.46 : 1,
              }}
              onMouseEnter={() => highlight(f.path)}
              onMouseLeave={() => highlight("")}
              onClick={() => {
                select(f);
                setFocus(f.path);
              }}
              title={f.path}
            >
              <span className="node-icon">
                <Icon size={20} />
              </span>
              <span className="node-copy">
                <strong>{f.name}</strong>
                <small>{f.file}</small>
              </span>
            </button>
          );
        })}
      </div>
      {narrow && cols.length > 1 && (
        <div className="switch-layer float">
          {cols.map((c) => (
            <button
              key={c.l}
              className={
                "layer" +
                c.ci +
                (Math.abs(left + (c.x + W / 2) * z - w / 2) < (W * z) / 2
                  ? " shown"
                  : "")
              }
              onClick={() => {
                setFocus("");
                move({ x: (width / 2 - c.x - W / 2) * base, y: 0, z: 1 });
              }}
            >
              {c.l}
            </button>
          ))}
        </div>
      )}
      <div className="float zoom">
        <button title="Zoom out" onClick={() => zoom(1 / 1.18)}>
          <Minus />
        </button>
        <button className="percent" onClick={fit}>
          {Math.round(camera.z * 100)}%
        </button>
        <button title="Zoom in" onClick={() => zoom(1.18)}>
          <Plus />
        </button>
        <i />
        <button title="Fit to view" onClick={fit}>
          <Scan />
        </button>
      </div>
      <div className="legend">
        <span>
          <i />
          Verified
        </span>
        <span>
          <i />
          Inferred
        </span>
      </div>
      {cols.length > 0 && (
        <svg
          className="minimap float"
          viewBox="0 0 154 96"
          aria-label="Architecture overview"
          onPointerDown={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            move({
              ...camera,
              x: ((77 - ((e.clientX - r.x) * 154) / r.width) * z) / mm,
              y: ((48 - ((e.clientY - r.y) * 96) / r.height) * z) / mm,
            });
          }}
        >
          <g
            transform={
              "translate(" + (77 - (width * mm) / 2) + " 48) scale(" + mm + ")"
            }
          >
            {links.map((e, i) => (
              <path
                key={i}
                d={e.d}
                stroke="#b0bacd"
                fill="none"
                strokeWidth="7"
              />
            ))}
            {cols.map((c) => (
              <rect
                key={c.l}
                x={c.x}
                y={c.y}
                width={W}
                height={c.h}
                fill={colors[c.ci]}
                opacity=".13"
                rx="16"
              />
            ))}
            {[...nodes].map(([p, n]) => (
              <rect
                key={p}
                x={n.x + 25}
                y={n.y - 26}
                width={W - 50}
                height="52"
                rx="10"
                fill={colors[n.ci]}
                opacity=".48"
              />
            ))}
            {camera.z > 1 && (
              <rect
                x={width / 2 + (-camera.x - w / 2) / z}
                y={(-camera.y - h / 2) / z}
                width={w / z}
                height={h / z}
                fill="#64748b12"
                stroke="#8190a8"
                strokeWidth="8"
              />
            )}
          </g>
        </svg>
      )}
    </section>
  );
}
