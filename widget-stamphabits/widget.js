// StampHabits pribadi: satu kebiasaan, satu stempel tiap hari, sepuluh hari jadi satu kartu.
// Plus jurnal mood cepat: pilih rasanya hari ini.
const HABIT = "Habit harian";
const SIZE = 10;
const MOODS = [
  { n: 1, icon: "smiley-sad", label: "Sedih" },
  { n: 2, icon: "smiley-meh", label: "Biasa" },
  { n: 3, icon: "smiley", label: "Oke" },
  { n: 4, icon: "smiley-wink", label: "Senang" },
  { n: 5, icon: "smiley-sticker", label: "Baik banget" },
];

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const streak = (markOf, today) => { if (markOf(today) === false) return 0; let n = 0; for (let day = markOf(today) ? today : today - 1; markOf(day) && n < 3660; day--) n++; return n; };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const P = (light, dark) => ({ light, dark }), LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const CORAL = "#F2545B", SOFT = P("#FDE3E4", "#4A2326"), DEEP = P("#B0262E", "#FF9DA1"), BLUE = P("#5468E8", "#8E9BFF");
const S = system({ ground: P("#FFFFFF", "#16171D"), well: P("#F3F4F9", "#24262F"), ink: P("#1D1F2B", "#EEF0F6"), gray: P("#1D1F2BB3", "#EEF0F6B3"), muted: P("#1D1F2B9E", "#EEF0F68C"), accent: CORAL });
const { t, second, main, quiet, hero } = S;

// --- data ---
const view = ctx => {
  const today = dayOf(ctx.now, ctx.timeZone), log = ctx.state.log || {};
  const start = ctx.state.start ?? today, idx = Math.max(0, today - start), card = Math.floor(idx / SIZE), first = start + card * SIZE;
  const slots = Array.from({ length: SIZE }, (_, i) => ({ day: first + i, s: log[first + i]?.s || null, today: first + i === today, future: first + i > today }));
  const done = slots.filter(x => x.s).length, rec = log[today] || {};
  const chain = streak(d => (log[d]?.s ? true : undefined), today);
  const journey = Array.from({ length: 4 }, (_, c) => Array.from({ length: SIZE }, (_, i) => start + c * SIZE + i).filter(d => log[d]?.s).length);
  return { today, log, start, idx, card: card + 1, slots, done, stamped: !!rec.s, kind: rec.s, mood: rec.m || null, chain, journey };
};

// --- bagian ---
const slot = (x, d) => {
  if (x.s === "full") return ZStack({ width: d, height: d }, Circle({ fill: CORAL, width: d, height: d }), Icon("check", { font: Math.round(d * 0.5), weight: "bold", color: "#FFFFFF", label: "Distempel" }));
  if (x.s === "mini") return ZStack({ width: d, height: d }, Circle({ fill: SOFT, width: d, height: d }), Circle({ stroke: CORAL, lineWidth: 2, width: d - 2, height: d - 2 }), Icon("plant", { font: Math.round(d * 0.5), style: "fill", color: DEEP, label: "Versi 2 menit" }));
  if (x.today) return Circle({ stroke: BLUE, lineWidth: 2.5, width: d - 3, height: d - 3, frameAlign: "center", label: "Hari ini, belum distempel" });
  if (x.future) return Circle({ stroke: { color: S.ink, opacity: 0.25 }, lineWidth: 1.5, dash: [3, 3], width: d - 2, height: d - 2, label: "Belum tiba" });
  return Circle({ fill: { color: S.ink, opacity: 0.1 }, width: d, height: d, label: "Bolong" });
};
const card = (v, d, gap, perRow = 5) => VStack({ spacing: gap, align: "leading" },
  ...Array.from({ length: SIZE / perRow }, (_, r) => HStack({ spacing: gap }, ...v.slots.slice(r * perRow, r * perRow + perRow).map(x => ZStack({ width: d, height: d }, slot(x, d))))));
const stampBtn = (v, h, o = {}) => v.stamped
  ? quiet("Batalkan", "undo", {}, { icon: "arrow-bend-up-left", height: h, frameAlign: "center", ...o })
  : main("Stempel", "stamp", { kind: "full" }, { icon: "seal-check", height: h, frameAlign: "center", background: CORAL, ...o });
const moodRow = (v, d, gap) => HStack({ spacing: gap },
  ...MOODS.map(m => Button({ action: "mood", args: { n: m.n } },
    Icon(m.icon, { font: d > 36 ? 28 : 17, style: v.mood === m.n ? "fill" : undefined, color: v.mood === m.n ? CORAL : S.gray, width: d, height: d, background: v.mood === m.n ? SOFT : "clear", cornerRadius: d / 2, label: (v.mood === m.n ? "Dipilih: " : "") + m.label }))));
// kartu sebagai satu Dots: stempel penuh, versi 2 menit lebih pucat, hari ini bercincin
const dots = (v, o = {}) => Dots({ data: v.slots.map(x => (x.s === "full" ? 1 : x.s === "mini" ? 0.45 : 0)), columns: 5, gap: 0.25, color: CORAL, today: v.slots.findIndex(x => x.today), label: "Kartu stempel: " + v.done + " dari " + SIZE, ...o });
const status = v => v.stamped ? (v.kind === "mini" ? "Versi 2 menit, beres" : "Hari ini beres") : v.chain ? "Rantai " + v.chain + " hari" : "Belum distempel";

widget = {
  layout: 2,
  initialState: { start: null, log: {} },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    async stamp(ctx, args) {
      const today = dayOf(ctx.now, ctx.timeZone), log = ctx.state.log || (ctx.state.log = {});
      if (ctx.state.start == null) ctx.state.start = today;
      if (!log[today]?.s) log[today] = { ...(log[today] || {}), s: args?.kind === "mini" ? "mini" : "full" };
    },
    async undo(ctx) {
      const today = dayOf(ctx.now, ctx.timeZone), log = ctx.state.log || {};
      if (log[today]) { delete log[today].s; if (!log[today].m) delete log[today]; }
    },
    async mood(ctx, args) {
      const today = dayOf(ctx.now, ctx.timeZone), log = ctx.state.log || (ctx.state.log = {});
      const rec = log[today] || (log[today] = {});
      rec.m = rec.m === args?.n ? undefined : args?.n;
      if (!rec.m) delete rec.m;
      if (!rec.s && !rec.m) delete log[today];
      // simpan 60 hari terakhir saja
      for (const k of Object.keys(log)) if (+k < today - 60) delete log[k];
    },
  },
  leftOut: { small: ["mood"], medium: [] },
  render(ctx) {
    const f = ctx.family, v = view(ctx), W = ctx.width;
    const root = { ...S.root, design: "rounded", align: "leading", spacing: 0 };
    const count = v.done + "/" + SIZE;

    if (f === "small")
      return VStack({ ...root, spacing: 8 },
        HStack({ maxWidth: "infinity" }, t("Kartu " + v.card, 15, "semibold", LEFT), second(count, 15, { monospacedDigit: true, contentTransition: "numericText" })),
        dots(v, { maxWidth: "infinity" }),
        Spacer({ minLength: 0 }),
        stampBtn(v, 36, { maxWidth: "infinity", margin: { horizontal: -4, bottom: -4 } }));

    if (f === "medium")
      return VStack({ ...root, spacing: 8 },
        HStack({ spacing: 12, align: "top", maxWidth: "infinity" },
          VStack({ align: "leading", spacing: 2, width: 128 },
            second("Kartu " + v.card, 15),
            t(v.done + "/" + SIZE, 28, "bold", { contentTransition: "numericText", accentable: true }),
            second(v.chain ? "Rantai " + v.chain + " hari" : "Belum mulai", 15, { minScale: 0.8 })),
          dots(v, { height: 70, maxWidth: "infinity" })),
        Spacer({ minLength: 0 }),
        HStack({ spacing: 8, maxWidth: "infinity", margin: { horizontal: -4, bottom: -4 } }, stampBtn(v, 36, { maxWidth: "infinity" }), moodRow(v, 32, 2)));

    // large dan extraLarge
    const xl = f === "extraLarge", d = Math.floor((W - 40 - 4 * 18) / 5);
    // perjalanan 40 hari: 4 kartu, tiap batang terisi sesuai jumlah stempelnya
    const journey = () => {
      const w = W - 40, seg = (w - 3 * 8) / 4, end = v.start + 4 * SIZE - 1;
      const endText = formatOf("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(end * DAY));
      const days = Array.from({ length: 14 }, (_, i) => v.today - 13 + i), moods = days.map(dd => v.log[dd]?.m || 0);
      return VStack({ align: "leading", spacing: 8, maxWidth: "infinity" },
        HStack({ maxWidth: "infinity" }, t("Perjalanan 40 hari", 15, "semibold", LEFT), second("hari ke-" + Math.min(v.idx + 1, 40) + " dari 40", 15)),
        HStack({ spacing: 8 }, ...v.journey.map((n, c) => VStack({ align: "leading", spacing: 4, width: seg },
          ZStack({ align: "leading", width: seg, height: 10 }, Capsule({ fill: { color: S.ink, opacity: 0.15 }, width: seg, height: 10 }), Capsule({ fill: CORAL, width: Math.max(10, seg * n / SIZE), height: 10, hidden: n === 0 })),
          second("Kartu " + (c + 1) + " · " + n, 13)))),
        second("Kebiasaan terbentuk sekitar " + endText, 13),
        moods.some(Boolean) ? VStack({ align: "leading", spacing: 6, padding: { top: 8 } },
          t("Mood 14 hari", 15, "semibold"),
          Chart({ type: "bar", data: moods.map((y, i) => ({ x: "d" + i, y })), color: BLUE, barRadius: "capsule", barWidth: 0.5, domain: [0, 5], xAxis: false, yAxis: false, height: 56, width: w, label: "Mood 14 hari terakhir" })) : null);
    };
    return VStack({ ...root, spacing: 0 },
      t(HABIT, 17, "semibold"),
      HStack({ align: "bottom", padding: { top: 6 }, maxWidth: "infinity" }, hero("Kartu " + v.card, v.done + " dari " + SIZE), Spacer(), second(status(v), 15, { padding: { bottom: 6 } })),
      HStack({ padding: { vertical: 12 }, maxWidth: "infinity" }, card(v, d, 18)),
      HStack({ spacing: 8, maxWidth: "infinity", margin: { horizontal: -4 } },
        stampBtn(v, 40, { maxWidth: "infinity" }),
        quiet("2 menit", "stamp", { kind: "mini" }, { icon: "plant", height: 40, hidden: v.stamped })),
      HStack({ spacing: 8, padding: { top: 10 }, maxWidth: "infinity" }, second("Mood", 15, LEFT), moodRow(v, 40, 4)),
      xl ? Spacer({ minLength: 16 }) : null,
      xl ? journey() : null,
      Spacer({ minLength: 0 }));
  },
  lockScreen: {
    circular: ctx => { const v = view(ctx); return Gauge({ value: v.done, min: 0, max: SIZE, valueLabel: String(v.done), label: "Kartu", style: "circularCapacity" }); },
    rectangular: ctx => { const v = view(ctx); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text(HABIT, { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
      Text("Kartu " + v.card + " · " + v.done + "/" + SIZE, { font: 15, lineLimit: 1, minScale: 0.6 }),
      Text(v.stamped ? "Hari ini beres" : "Belum distempel", { font: 15, color: "secondary", lineLimit: 1, minScale: 0.6 })); },
    inline: ctx => { const v = view(ctx); return Text("Stempel " + v.done + "/" + SIZE + (v.stamped ? " · beres" : " · belum")); },
  },
  control: ctx => { const v = view(ctx); return { title: v.stamped ? "Beres hari ini" : "Stempel", value: "Kartu " + v.card + " " + v.done + "/" + SIZE, icon: "check", action: "stamp", args: { kind: "full" } }; },
};
