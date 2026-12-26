# DesiFuel design system: Steel thali

The thali is the product's mechanism: one plate, separate bowls, a visibly full or empty day. The
interface is built from that object: steel ground, haldi for action, ingredient pigments for data.

It replaces "Desi Modern" (cream, Fraunces, terracotta, forest green).

## Rules

1. **Steel is the ground** (`bg`). White `Card`s sit flat on it: no borders, no shadows. Shadow is only for things that float (sheet, toast, segmented plate).
2. **Haldi is action.** One `primary` Button per view. Haldi always carries `ink`, never white. As text or icon on white use `haldiText`.
3. **Ink is selection.** Active chips, switches, tabs and radios are ink.
4. **Pigments are data only.** protein = palak green, carbs = tadka orange, fat = chukandar beet, water = neel blue, always in that order and always beside a written label. `carbsText` when orange must be text.
5. **`danger` (mirchi)** is for errors, destructive actions and being over target.
6. **One family.** Anek Latin at every size, weight does the work. Hindi names use the phone's own Devanagari font. Show one language at a time, never English and Hindi together. No serif, no mono, no uppercase tracked labels, no eyebrow above headings.
7. **Numbers are the heroes.** Use `type.number*` (tabular). Unit in `type.small` beside the number, never as large as it.
8. **Do not card everything.** Text, stats and headings can sit straight on steel. Never nest a Card in a Card; use `Divider` and `Row`.
9. **Copy is plain.** Sentence case, says what happens ("Add to lunch"). No exclamation marks, no emoji, no em dashes.

## Where things live

- `src/theme.ts` tokens. `src/motion.tsx` `Reveal`, `Press`, `useProgress`, `useReducedMotion`.
- `src/components/ui.tsx` Screen, Columns, SectionTitle, Card, Divider, Row, Button, IconButton, Chip, Segmented, OptionCard, Switch, Stepper, Field, AnimatedNumber, Meter, Stat, DietMark, MacroLine, EmptyState, Notice, Skeleton.
- `src/components/feedback.tsx` Sheet, Confirm, `useToast()`.
- `src/components/Thali.tsx` Thali, Katori, SteelPlate, ThaliMark.
- `src/app/(tabs)/index.tsx` is the reference screen.

## Motion

React Native `Animated`, native driver, transform and opacity only. No motion library: `motion/react` needs DOM APIs and crashes on device.
One easing (`motion.out`), no bounce. The signature moment is the plate: it lands on arrival and tilts back in perspective as Home scrolls. Everything else is quiet feedback. All of it stops under reduced motion.

## Layout

Phone first at 390, must hold at 320. At `WIDE` (900) the tab bar becomes a rail and `Columns` splits in two. Touch targets are at least 44.
The app is light only.
