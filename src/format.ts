import { dateKey, keyToDate, shiftKey } from './store';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const lastNDays = (n: number, endKey: string = dateKey()) =>
  Array.from({ length: n }, (_, i) => shiftKey(endKey, i - (n - 1)));

export const weekdayShort = (key: string) => WEEKDAYS[keyToDate(key).getDay()];

export const dayNum = (key: string) => keyToDate(key).getDate();

export const prettyDate = (key: string) => {
  const d = keyToDate(key);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

export const prettyShort = (key: string) => {
  const d = keyToDate(key);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

export const greeting = () => {
  const h = new Date().getHours();
  if (h < 5) return 'Late night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

export const round1 = (n: number) => Math.round(n * 10) / 10;

export const bmiLabel = (bmi: number) => {
  if (bmi < 18.5) return { text: 'Underweight', color: '#D97706' };
  if (bmi < 25) return { text: 'Healthy', color: '#059669' };
  if (bmi < 30) return { text: 'Overweight', color: '#D97706' };
  return { text: 'Obese', color: '#DC2626' };
};
