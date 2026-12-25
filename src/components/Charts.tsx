import React, { ReactNode, useRef, useState } from 'react';
import { Animated, Platform, PointerEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { prettyDate, prettyShort, round1 } from '@/format';
import { useProgress } from '@/motion';
import { keyToDate } from '@/store';
import { colors, fonts, type } from '@/theme';

/** Left column for y labels; the plot starts here. */
const GUTTER = 44;
/** Room above the tallest mark so the selection line always shows. */
const HEADROOM = 1.1;

const int = (n: number) => Math.round(n).toLocaleString('en-IN');
const litres = (ml: number) => `${Math.round(ml / 100) / 10} L`;

// ---------------------------------------------------------------- Axis helpers

/** Bars narrow as the range grows (7 / 30 / 90 days); thin the x labels so they never overlap or clip. */
function axisLayout(n: number) {
  return {
    gap: n > 45 ? 1 : n > 14 ? 2 : n > 7 ? 5 : 8,
    step: n > 10 ? Math.ceil(n / 6) : 1,
  };
}

/** x-axis text: weekday names when sparse, day of month when dense (names clip in narrow slots). */
function tickLabel(d: { key: string; label: string }, i: number, step: number, isToday?: boolean) {
  if (!(i % step === 0 || isToday)) return '';
  const dom = step > 1 && /^\d{4}-\d{2}-\d{2}$/.test(d.key) ? String(Number(d.key.slice(8))) : null;
  return dom ?? d.label;
}

/** At most four round values between lo and hi. */
function niceTicks(lo: number, hi: number) {
  const rough = (hi - lo) / 3;
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = ([1, 2, 2.5, 5].find((s) => s * mag >= rough) ?? 10) * mag;
  const first = Math.ceil(lo / step - 1e-9);
  const count = Math.floor(hi / step + 1e-9) - first + 1;
  return Array.from({ length: count }, (_, i) => (first + i) * step);
}

// ---------------------------------------------------------------- Shared parts

/** Transparent layer over a plot: reports the x under a tap, a sideways drag, or the mouse. */
function Scrub({ onX, onLeave }: { onX: (x: number) => void; onLeave: () => void }) {
  const start = useRef({ x: 0, y: 0 });
  // Touch also fires pointer events on web, and its "leave" would clear the selection on finger up.
  const mouse = (fn: (e: PointerEvent) => void) => (e: PointerEvent) => {
    if (e.nativeEvent.pointerType === 'mouse') fn(e);
  };
  return (
    <View
      style={StyleSheet.absoluteFill}
      onStartShouldSetResponder={() => true}
      onResponderGrant={(e) => {
        start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
      }}
      onResponderMove={(e) => {
        const dx = Math.abs(e.nativeEvent.pageX - start.current.x);
        const dy = Math.abs(e.nativeEvent.pageY - start.current.y);
        // Leave vertical movement to the page scroll
        if (dx > 4 && dx > dy) onX(e.nativeEvent.locationX);
      }}
      onResponderRelease={(e) => onX(e.nativeEvent.locationX)}
      {...(Platform.OS === 'web'
        ? { onPointerMove: mouse((e) => onX(e.nativeEvent.offsetX)), onPointerLeave: mouse(onLeave) }
        : null)}
    />
  );
}

/** Fixed height, above the plot, so inspecting a day never moves or clips anything. */
function Readout({ date, note, value, unit }: { date: string; note: string; value: string; unit?: string }) {
  return (
    <View style={styles.readout}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={type.smallStrong} numberOfLines={1}>
          {date}
        </Text>
        <Text style={type.caption} numberOfLines={1}>
          {note}
        </Text>
      </View>
      <Text style={type.numberMd}>
        {value}
        {unit ? <Text style={type.small}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

function YLabel({ y, children, strong }: { y: number; children: string; strong?: boolean }) {
  return (
    <Text
      style={[styles.axis, styles.yLabel, { top: y - (strong ? 15 : 8) }, strong && styles.axisStrong]}
      numberOfLines={strong ? 2 : 1}
    >
      {children}
    </Text>
  );
}

const Rule = ({ y, width, target }: { y: number; width: number; target?: boolean }) => (
  <Line
    x1={0}
    x2={width}
    y1={y}
    y2={y}
    stroke={target ? colors.ink : colors.line}
    strokeWidth={target ? 1.5 : 1}
    strokeDasharray={target ? '5 4' : undefined}
  />
);

const Cursor = ({ x, height }: { x: number; height: number }) => (
  <Line x1={x} x2={x} y1={0} y2={height} stroke={colors.ink} strokeWidth={1.5} />
);

interface Day {
  key: string;
  label: string;
  isToday?: boolean;
}

/** Selection by day key, so it survives (or falls away) when the range changes. Defaults to the last day. */
function useSelection(items: { key: string }[]) {
  const [key, setKey] = useState<string | null>(null);
  const found = items.findIndex((d) => d.key === key);
  return {
    active: found >= 0 ? found : null,
    index: found >= 0 ? found : items.length - 1,
    select: (i: number) => setKey(items[Math.min(items.length - 1, Math.max(0, i))]?.key ?? null),
    clear: () => setKey(null),
  };
}

const dayName = (d: Day) => (d.isToday ? 'Today' : prettyDate(d.key));

/** Bars as two paths (today and the rest), so 90 days cost the same as 7. They rise together once. */
function Bars({
  values,
  todayIndex,
  max,
  target,
  width,
  height,
  color,
  todayColor = color,
  active,
  ticks = [],
}: {
  values: number[];
  todayIndex: number;
  max: number;
  target?: number;
  width: number;
  height: number;
  color: string;
  todayColor?: string;
  active: number | null;
  ticks?: number[];
}) {
  const p = useProgress(1);
  const slot = width / values.length;
  const barW = Math.min(34, Math.max(1, slot - axisLayout(values.length).gap));
  const y = (v: number) => height - (v / max) * height;
  const bar = (v: number, i: number) => {
    if (v <= 0) return '';
    const top = Math.min(y(v), height - 2);
    const r = Math.min(4, barW / 2, height - top);
    const x = i * slot + (slot - barW) / 2;
    return `M${x},${height}V${top + r}Q${x},${top} ${x + r},${top}H${x + barW - r}Q${x + barW},${top} ${x + barW},${top + r}V${height}Z`;
  };
  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        {ticks.map((t) => (
          <Rule key={t} y={y(t)} width={width} />
        ))}
        {active != null ? <Cursor x={(active + 0.5) * slot} height={height} /> : null}
      </Svg>
      <Animated.View
        style={{ transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }] }}
      >
        <Svg width={width} height={height}>
          <Path d={values.map((v, i) => (i === todayIndex ? '' : bar(v, i))).join('')} fill={color} />
          <Path d={todayIndex >= 0 ? bar(values[todayIndex], todayIndex) : ''} fill={todayColor} />
        </Svg>
      </Animated.View>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Rule y={height - 0.5} width={width} />
        {target ? <Rule y={y(target)} width={width} target /> : null}
      </Svg>
    </View>
  );
}

/** Labels sit on their bar's centre and may overflow a narrow slot, so dense ranges never clip. */
function XAxis({ items, width }: { items: Day[]; width: number }) {
  const { step } = axisLayout(items.length);
  const slot = width / items.length;
  return (
    <View style={{ height: 17, marginTop: 6 }}>
      {items.map((d, i) => {
        const text = tickLabel(d, i, step, d.isToday);
        return text ? (
          <Text
            key={d.key}
            style={[styles.axis, styles.xLabel, { left: (i + 0.5) * slot - 18 }, d.isToday && styles.axisStrong]}
          >
            {text}
          </Text>
        ) : null;
      })}
    </View>
  );
}

/** Measures itself and hands the plot width down. `gutter` reserves room for y labels on the left. */
function Plot({
  summary,
  readout,
  gutter = 0,
  onX,
  onLeave,
  children,
}: {
  summary: string;
  readout?: ReactNode;
  gutter?: number;
  onX: (x: number, width: number) => void;
  onLeave: () => void;
  children: (width: number) => ReactNode;
}) {
  const [full, setFull] = useState(0);
  const width = full - gutter;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={summary}>
      {readout}
      <View onLayout={(e) => setFull(e.nativeEvent.layout.width)} style={{ paddingLeft: gutter, minHeight: 120 }}>
        {width > 0 ? (
          <>
            {children(width)}
            <View style={[StyleSheet.absoluteFill, { left: gutter }]}>
              <Scrub onX={(x) => onX(x, width)} onLeave={onLeave} />
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
}

/** One series of daily bars with a labelled target line. */
function DailyBars({
  items,
  values,
  target,
  format,
  color,
  todayColor,
  readout,
  summary,
}: {
  items: Day[];
  values: number[];
  target: number;
  format: (v: number) => string;
  color: string;
  todayColor?: string;
  readout: (index: number) => ReactNode;
  summary: string;
}) {
  const H = 150;
  const s = useSelection(items);
  const max = Math.max(target, ...values, 1) * HEADROOM;
  const ticks = niceTicks(0, max);
  const y = (v: number) => H - (v / max) * H;
  return (
    <Plot
      summary={summary}
      gutter={GUTTER}
      readout={readout(s.index)}
      onX={(x, w) => s.select(Math.floor((x / w) * items.length))}
      onLeave={s.clear}
    >
      {(width) => (
        <>
          <View style={[StyleSheet.absoluteFill, { right: undefined, width: GUTTER }]}>
            {ticks
              .filter((t) => Math.abs(y(t) - y(target)) > 24)
              .map((t) => (
                <YLabel key={t} y={y(t)}>
                  {format(t)}
                </YLabel>
              ))}
            <YLabel y={y(target)} strong>{`Target\n${format(target)}`}</YLabel>
          </View>
          <Bars
            values={values}
            todayIndex={items.findIndex((d) => d.isToday)}
            max={max}
            target={target}
            width={width}
            height={H}
            color={color}
            todayColor={todayColor}
            active={s.active}
            ticks={ticks}
          />
          <XAxis items={items} width={width} />
        </>
      )}
    </Plot>
  );
}

// ---------------------------------------------------------------- Calories

export function WeeklyCalories({ data, target }: { data: (Day & { kcal: number })[]; target: number }) {
  if (!data.length) return null;
  const logged = data.filter((d) => d.kcal > 0);
  const top = logged.reduce((a, d) => (d.kcal > a.kcal ? d : a), data[0]);
  return (
    <DailyBars
      items={data}
      values={data.map((d) => d.kcal)}
      target={target}
      format={int}
      color={colors.lineStrong}
      todayColor={colors.haldi}
      summary={
        `Bar chart of calories per day, last ${data.length} days. Target ${int(target)}. ` +
        (logged.length
          ? `${logged.length} days logged, highest ${int(top.kcal)} on ${prettyShort(top.key)}.`
          : 'Nothing logged.')
      }
      readout={(i) => {
        const d = data[i];
        const diff = d.kcal - target;
        return (
          <Readout
            date={dayName(d)}
            value={int(d.kcal)}
            unit="kcal"
            note={
              d.kcal === 0
                ? 'Nothing logged'
                : diff === 0
                  ? 'Exactly on target'
                  : `${int(Math.abs(diff))} ${diff > 0 ? 'over' : 'under'} target`
            }
          />
        );
      }}
    />
  );
}

// ---------------------------------------------------------------- Weight

export function WeightChart({ points }: { points: { key: string; kg: number }[] }) {
  const sorted = [...points].sort((a, b) => (a.key < b.key ? -1 : 1));
  const s = useSelection(sorted);
  const reveal = useProgress(1, { duration: 900 });
  if (!sorted.length) return null;

  const H = 160;
  const PAD = 8;
  const kgs = sorted.map((p) => p.kg);
  const min = Math.min(...kgs) - 1;
  const max = Math.max(...kgs) + 1;
  const y = (kg: number) => PAD + (1 - (kg - min) / (max - min)) * (H - PAD * 2);
  const ticks = niceTicks(min, max);

  const day = (key: string) => Math.round(keyToDate(key).getTime() / 86400000);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const span = Math.max(day(last.key) - day(first.key), 1);
  const xAt = (key: string, w: number) =>
    sorted.length === 1 ? w / 2 : PAD + ((day(key) - day(first.key)) / span) * (w - PAD * 2);

  const picked = sorted[s.index];
  const before = sorted[s.index - 1];
  const change = before ? round1(picked.kg - before.kg) : 0;

  return (
    <Plot
      gutter={GUTTER}
      summary={`Line chart of weight, ${sorted.length} weigh-ins. ${round1(first.kg)} kg on ${prettyShort(first.key)}, ${round1(last.kg)} kg on ${prettyShort(last.key)}.`}
      readout={
        <Readout
          date={prettyDate(picked.key)}
          value={String(round1(picked.kg))}
          unit="kg"
          note={
            !before
              ? 'First weigh-in shown'
              : change === 0
                ? `Same as ${prettyShort(before.key)}`
                : `${Math.abs(change)} kg ${change > 0 ? 'up' : 'down'} from ${prettyShort(before.key)}`
          }
        />
      }
      onX={(x, w) => {
        const gap = (p: { key: string }) => Math.abs(xAt(p.key, w) - x);
        s.select(sorted.reduce((best, p, i) => (gap(p) < gap(sorted[best]) ? i : best), 0));
      }}
      onLeave={s.clear}
    >
      {(width) => {
        const line = sorted.map((p, i) => `${i ? 'L' : 'M'}${xAt(p.key, width)},${y(p.kg)}`).join('');
        const slide = (from: number) => ({
          transform: [{ translateX: reveal.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }],
        });
        return (
          <>
            <View style={[StyleSheet.absoluteFill, { right: undefined, width: GUTTER }]}>
              {ticks.map((t) => (
                <YLabel key={t} y={y(t)}>
                  {String(Math.round(t * 100) / 100)}
                </YLabel>
              ))}
            </View>
            <View style={{ width, height: H, overflow: 'hidden' }}>
              <Svg width={width} height={H} style={StyleSheet.absoluteFill}>
                {ticks.map((t) => (
                  <Rule key={t} y={y(t)} width={width} />
                ))}
                {s.active != null ? <Cursor x={xAt(picked.key, width)} height={H} /> : null}
              </Svg>
              {/* Opposing slides wipe the line in from the left using transforms only */}
              <Animated.View style={[{ width, height: H, overflow: 'hidden' }, slide(-width)]}>
                <Animated.View style={slide(width)}>
                  <Svg width={width} height={H}>
                    <Path
                      d={line}
                      stroke={colors.ink}
                      strokeWidth={2.5}
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {sorted.map((p, i) =>
                      i === s.index || sorted.length <= 14 ? (
                        <Circle
                          key={p.key}
                          cx={xAt(p.key, width)}
                          cy={y(p.kg)}
                          r={i === s.index ? 6 : 3.5}
                          fill={i === s.index ? colors.haldi : colors.surface}
                          stroke={colors.ink}
                          strokeWidth={2}
                        />
                      ) : null
                    )}
                  </Svg>
                </Animated.View>
              </Animated.View>
            </View>
            <View style={styles.ends}>
              <Text style={styles.axis}>{prettyShort(first.key)}</Text>
              {sorted.length > 1 ? <Text style={styles.axis}>{prettyShort(last.key)}</Text> : null}
            </View>
          </>
        );
      }}
    </Plot>
  );
}

// ---------------------------------------------------------------- Macros and water

type MacroDay = Day & { protein?: number; carbs?: number; fat?: number; waterMl?: number };

/**
 * Water when `waterTarget` is given, otherwise protein, carbs and fat as three strips sharing one x axis.
 * Each strip is scaled to its own target, so grams of fat stay readable next to grams of carbs.
 */
export function MacroTrendChart({
  data,
  proteinTarget,
  carbTarget,
  fatTarget,
  waterTarget,
}: {
  data: MacroDay[];
  proteinTarget?: number;
  carbTarget?: number;
  fatTarget?: number;
  waterTarget?: number;
}) {
  const s = useSelection(data);
  if (!data.length) return null;

  if (waterTarget != null) {
    const values = data.map((d) => d.waterMl ?? 0);
    const met = values.filter((v) => v >= waterTarget).length;
    return (
      <DailyBars
        items={data}
        values={values}
        target={waterTarget}
        format={litres}
        color={colors.water}
        summary={`Bar chart of water per day, last ${data.length} days. Target ${waterTarget / 1000} litres, met on ${met} days.`}
        readout={(i) => {
          const left = waterTarget - values[i];
          return (
            <Readout
              date={dayName(data[i])}
              value={String(Math.round(values[i] / 10) / 100)}
              unit="L"
              note={values[i] === 0 ? 'Nothing logged' : left > 0 ? `${left / 1000} L short of target` : 'Target met'}
            />
          );
        }}
      />
    );
  }

  const strips = [
    { name: 'Protein', values: data.map((d) => d.protein ?? 0), target: proteinTarget, color: colors.protein },
    { name: 'Carbs', values: data.map((d) => d.carbs ?? 0), target: carbTarget, color: colors.carbs },
    { name: 'Fat', values: data.map((d) => d.fat ?? 0), target: fatTarget, color: colors.fat },
  ];
  const todayIndex = data.findIndex((d) => d.isToday);

  return (
    <Plot
      summary={`Bar charts of protein, carbs and fat per day, last ${data.length} days. ${strips
        .map((m) => `${m.name} peaked at ${int(Math.max(...m.values))} grams${m.target ? `, target ${int(m.target)}` : ''}.`)
        .join(' ')}`}
      readout={<Text style={[type.smallStrong, { marginBottom: 10 }]}>{dayName(data[s.index])}</Text>}
      onX={(x, w) => s.select(Math.floor((x / w) * data.length))}
      onLeave={s.clear}
    >
      {(width) => (
        <>
          {strips.map((m, i) => (
            <View key={m.name} style={{ marginTop: i ? 14 : 0 }}>
              <View style={styles.stripHead}>
                <View style={[styles.swatch, { backgroundColor: m.color }]} />
                <Text style={[type.small, { flex: 1 }]}>{m.name}</Text>
                <Text style={type.numberSm}>
                  {int(m.values[s.index])}
                  <Text style={type.small}>{m.target ? ` of ${int(m.target)} g` : ' g'}</Text>
                </Text>
              </View>
              <Bars
                values={m.values}
                todayIndex={todayIndex}
                max={Math.max(m.target ?? 0, ...m.values, 1) * HEADROOM}
                target={m.target}
                width={width}
                height={56}
                color={m.color}
                active={s.active}
              />
            </View>
          ))}
          <XAxis items={data} width={width} />
        </>
      )}
    </Plot>
  );
}

const styles = StyleSheet.create({
  readout: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  axis: { ...type.caption, fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
  axisStrong: { fontFamily: fonts.bold, color: colors.ink },
  yLabel: { position: 'absolute', left: 0, width: GUTTER - 6 },
  xLabel: { position: 'absolute', width: 36, textAlign: 'center' },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  stripHead: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 6 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
});
