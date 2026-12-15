// Jadwal shalat 5 waktu, dihitung di HP dari lokasi GPS dengan kriteria Kemenag RI:
// Subuh 20°, Isya 18°, Ashar bayangan 1x (Syafi'i), Maghrib saat matahari terbenam, ihtiyat +2 menit.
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
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const P = (light, dark) => ({ light, dark }), LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const S = system({ ground: P("#FFFFFF", "#111312"), well: P("#EEF4F1", "#1D2621"), accent: P("#1E7B5A", "#4CC38A") });
const { t, second, round, accent, muted, well } = S;
const NAMES = ["Subuh", "Dzuhur", "Ashar", "Maghrib", "Isya"];

// --- Astronomi ---
const rad = x => x * Math.PI / 180, deg = x => x * 180 / Math.PI, fix = (a, b) => a - b * Math.floor(a / b);
const sun = jd => {
  const D = jd - 2451545, g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
  const L = fix(q + 1.915 * Math.sin(rad(g)) + 0.02 * Math.sin(rad(2 * g)), 360), e = 23.439 - 0.00000036 * D;
  const RA = fix(deg(Math.atan2(Math.cos(rad(e)) * Math.sin(rad(L)), Math.cos(rad(L)))) / 15, 24);
  return { decl: deg(Math.asin(Math.sin(rad(e)) * Math.sin(rad(L)))), eqt: q / 15 - RA };
};
// 5 waktu shalat (ms) untuk hari kalender `day` di lokasi lat, lon
const prayerTimes = (day, lat, lon) => {
  const jd0 = day + 2440587.5 - lon / 360, at = h => sun(jd0 + h / 24);
  const noon = h => fix(12 - at(h).eqt, 24);
  const angle = (a, h, before) => {
    const { decl } = at(h), c = (-Math.sin(rad(a)) - Math.sin(rad(decl)) * Math.sin(rad(lat))) / (Math.cos(rad(decl)) * Math.cos(rad(lat)));
    const T = deg(Math.acos(Math.max(-1, Math.min(1, c)))) / 15;
    return noon(h) + (before ? -T : T);
  };
  const asr = h => { const { decl } = at(h); return angle(-deg(Math.atan(1 / (1 + Math.tan(rad(Math.abs(lat - decl)))))), h); };
  let s = [5, 12, 13, 18, 18, 6];
  for (let i = 0; i < 2; i++) s = [angle(20, s[0], true), noon(s[1]), asr(s[2]), angle(0.833, s[3]), angle(18, s[4]), angle(0.833, s[5], true)];
  const ms = h => day * DAY + (h - lon / 15) * 3600000;
  // ihtiyat: +2 menit untuk waktu shalat, -2 menit untuk terbit
  return [...s.slice(0, 5).map(h => Math.ceil((ms(h) + 2 * 60000) / 60000) * 60000), Math.floor((ms(s[5]) - 2 * 60000) / 60000) * 60000];
};

const scheduleFor = (ctx, offset = 0) => {
  const s = ctx.state;
  if (s.lat == null) return null;
  const day = dayOf(ctx.now, ctx.timeZone) + offset;
  return prayerTimes(day, s.lat, s.lon).slice(0, 5).map((at, i) => ({ name: NAMES[i], at }));
};
const nextOf = ctx => {
  const today = scheduleFor(ctx);
  if (!today) return null;
  return [...today, ...scheduleFor(ctx, 1)].find(p => p.at > ctx.now);
};
const clock = (ctx, at) => { const h12 = ctx.units?.hours === 12; return formatOf(ctx.locale, { hour: h12 ? "numeric" : "2-digit", minute: "2-digit", hourCycle: h12 ? "h12" : "h23", timeZone: ctx.timeZone }).format(new Date(at)); };
const placeName = ctx => ctx.state.place || "Lokasi Anda";
const dateLine = ctx => formatOf("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: ctx.timeZone }).format(new Date(ctx.now));
const minuteOfDay = (ctx, at) => { const p = {}; for (const { type, value } of formatOf("en-US", { timeZone: ctx.timeZone, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date(at))) p[type] = +value; return p.hour * 60 + p.minute; };

widget = {
  layout: 2,
  initialState: { lat: null, lon: null, place: null },
  refreshMinutes: 360,
  async load(ctx) {
    const here = await location.current({ maxAge: 600, place: true });
    ctx.state.lat = Math.round(here.latitude * 100) / 100;
    ctx.state.lon = Math.round(here.longitude * 100) / 100;
    ctx.state.place = here.place?.city || here.place?.name || null;
  },
  actions: {
    async refresh(ctx) { await widget.load(ctx); },
  },
  leftOut: { small: ["refresh"], medium: ["refresh"] },
  timeline(ctx) {
    const days = [scheduleFor(ctx), scheduleFor(ctx, 1)];
    const marks = days[0] ? days.flat().filter(p => p.at > ctx.now).map(p => ({ at: p.at + 1000, state: {} })) : [];
    return [...marks, ...midnights(ctx.now, 2)].sort((a, b) => a.at - b.at);
  },
  relevantNow(ctx) {
    const next = nextOf(ctx);
    return !!next && next.at - ctx.now < 15 * 60000;
  },
  render(ctx) {
    const f = ctx.family, W = ctx.width, today = scheduleFor(ctx), next = nextOf(ctx);
    const root = { ...S.root, align: "leading", spacing: 0 };
    const nextName = next ? next.name : "Shalat";
    const nextTime = next ? clock(ctx, next.at) : "—";
    const hero = font => t(nextTime, font, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.6 });
    const countdown = font => next
      ? HStack({ spacing: 4 }, second("dalam", font), Text({ date: next.at, style: "timer" }, { font, color: S.gray, monospacedDigit: true, fixedSize: true, lineLimit: 1 }))
      : second("Menunggu lokasi", font);
    const place = font => t(placeName(ctx), font, "regular", { color: muted, privacy: true, minScale: 0.8, ...LEFT });
    const head = font => HStack({ spacing: 6 }, Icon("mosque", { font: 17, color: accent, style: "fill", label: "Shalat" }), t(nextName, font, "semibold", { color: accent }));

    if (f === "small")
      return VStack({ ...root, spacing: 4 }, head(17), hero(34), countdown(15), Spacer(), place(13));

    // satu baris per waktu shalat; yang berikutnya diberi tanda hijau
    const row = (p, font, o = {}) => {
      const isNext = next && p.at === next.at, past = p.at <= ctx.now;
      const color = isNext ? accent : past ? muted : S.ink, weight = isNext ? "bold" : "regular";
      return HStack({ spacing: 8, maxWidth: "infinity", padding: { horizontal: 8 }, background: isNext ? well : "clear", cornerRadius: 8, ...o },
        Circle({ fill: isNext ? accent : "clear", width: 6, height: 6 }),
        t(p.name, font, weight, { color, ...LEFT }),
        t(p.at ? clock(ctx, p.at) : "--:--", font, weight, { color, monospacedDigit: true, fixedSize: true }));
    };
    const list = today || NAMES.map(name => ({ name, at: 0 }));

    if (f === "medium")
      return HStack({ ...root, spacing: 12, align: "top" },
        VStack({ align: "leading", spacing: 4, width: 128, maxHeight: "infinity" }, head(17), hero(34), countdown(15), Spacer(), place(13)),
        VStack({ spacing: 0, ...FULL }, ...list.map(p => row(p, 13, { maxHeight: "infinity" }))));

    // large dan extraLarge
    const xl = f === "extraLarge", w = W - 40;
    const track = () => VStack({ align: "leading", spacing: 6 },
      t("Sepanjang hari", 15, "semibold"),
      ZStack({ align: "topLeading", width: w, height: 12, label: "Posisi waktu shalat dalam 24 jam" },
        Capsule({ fill: { color: S.ink, opacity: 0.15 }, width: w, height: 4, offset: { x: 0, y: 4 } }),
        ...(today || []).map(p => Circle({ fill: p.at <= ctx.now ? muted : accent, width: 12, height: 12, offset: { x: minuteOfDay(ctx, p.at) / 1440 * (w - 12), y: 0 } }))),
      HStack({ width: w }, ...["00", "06", "12", "18", "24"].map((l, i) => t(l, 13, "regular", { color: muted, maxWidth: "infinity", frameAlign: i === 0 ? "leading" : i === 4 ? "trailing" : "center" }))));
    // waktu lain: imsak (10 menit sebelum Subuh), terbit, dan Subuh besok
    const extras = () => {
      if (!today) return [["Imsak", "--:--"], ["Terbit", "--:--"], ["Subuh besok", "--:--"]];
      const all = prayerTimes(dayOf(ctx.now, ctx.timeZone), ctx.state.lat, ctx.state.lon), tom = scheduleFor(ctx, 1);
      return [["Imsak", clock(ctx, all[0] - 10 * 60000)], ["Terbit", clock(ctx, all[5])], ["Subuh besok", clock(ctx, tom[0].at)]];
    };
    const tomorrowBlock = () => VStack({ align: "leading", spacing: 6 },
      t("Waktu lain", 15, "semibold"),
      HStack({ spacing: 8, width: w }, ...extras().map(([n, v]) => VStack({ align: "leading", spacing: 2, ...LEFT },
        t(n, 13, "regular", { color: S.gray }),
        t(v, 15, "semibold", { monospacedDigit: true })))));
    return VStack({ ...root, spacing: 0 },
      HStack({ align: "top", spacing: 8 },
        VStack({ align: "leading", spacing: 4, ...LEFT }, head(17), hero(48), countdown(15)),
        round("arrow-clockwise", "Perbarui lokasi", "refresh", {}, { frameAlign: "topTrailing" })),
      t(dateLine(ctx) + " · " + placeName(ctx), 13, "regular", { color: muted, privacy: true, minScale: 0.8, padding: { top: 8 }, ...LEFT }),
      VStack({ spacing: 0, ...FULL, padding: { top: 8 } }, ...list.map(p => row(p, 17, { maxHeight: "infinity" }))),
      xl ? VStack({ align: "leading", spacing: 16, padding: { top: 16, bottom: 4 } }, track(), tomorrowBlock()) : null);
  },
  lockScreen: {
    circular: ctx => { const n = nextOf(ctx); return VStack({ spacing: 0 }, Text(n ? n.name : "Shalat", { font: 13, lineLimit: 1, minScale: 0.6 }), Text(n ? clock(ctx, n.at) : "—", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const n = nextOf(ctx); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text(n ? n.name + " " + clock(ctx, n.at) : "Jadwal shalat", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
      n ? HStack({ spacing: 4 }, Text("dalam", { font: 15, color: "secondary" }), Text({ date: n.at, style: "timer" }, { font: 15, color: "secondary", fixedSize: true })) : Text("Menunggu lokasi", { font: 15, color: "secondary", lineLimit: 1 }),
      Text(placeName(ctx), { font: 15, color: "secondary", lineLimit: 1, minScale: 0.6, privacy: true })); },
    inline: ctx => { const n = nextOf(ctx); return Text(n ? n.name + " " + clock(ctx, n.at) : "Jadwal shalat"); },
  },
};
