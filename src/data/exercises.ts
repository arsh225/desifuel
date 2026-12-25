import { Exercise } from '../types';

export const EXERCISES: Exercise[] = [
  // Yoga & Pranayam
  { id: 'surya-namaskar', name: 'Surya Namaskar', hindi: 'सूर्य नमस्कार', category: 'Yoga & Pranayam', met: 8 },
  { id: 'hatha-yoga', name: 'Hatha yoga', hindi: 'हठ योग', category: 'Yoga & Pranayam', met: 3 },
  { id: 'power-yoga', name: 'Power yoga', hindi: 'पावर योग', category: 'Yoga & Pranayam', met: 4.5 },
  { id: 'pranayama', name: 'Pranayama', hindi: 'प्राणायाम', category: 'Yoga & Pranayam', met: 1.8 },
  { id: 'meditation', name: 'Meditation', hindi: 'ध्यान', category: 'Yoga & Pranayam', met: 1.3 },
  { id: 'stretching', name: 'Full-body stretch', hindi: 'स्ट्रेचिंग', category: 'Yoga & Pranayam', met: 2.3 },

  // Cardio
  { id: 'walk', name: 'Brisk walking', hindi: 'तेज़ चाल', category: 'Cardio', met: 4.3 },
  { id: 'jog', name: 'Jogging', hindi: 'जॉगिंग', category: 'Cardio', met: 7 },
  { id: 'run', name: 'Running', hindi: 'दौड़', category: 'Cardio', met: 9.8 },
  { id: 'cycling', name: 'Cycling', hindi: 'साइकिलिंग', category: 'Cardio', met: 7.5 },
  { id: 'swimming', name: 'Swimming', hindi: 'तैराकी', category: 'Cardio', met: 8 },
  { id: 'skipping', name: 'Skipping rope', hindi: 'रस्सी कूद', category: 'Cardio', met: 12 },
  { id: 'stair-climb', name: 'Stair climbing', hindi: 'सीढ़ी चढ़ना', category: 'Cardio', met: 8.8 },
  { id: 'bollywood-dance', name: 'Bollywood dance', hindi: 'डांस', category: 'Cardio', met: 7.3 },

  // Strength
  { id: 'weight-training', name: 'Weight training', hindi: 'वेट ट्रेनिंग', category: 'Strength', met: 5 },
  { id: 'bodyweight', name: 'Bodyweight circuit', hindi: 'बॉडीवेट', category: 'Strength', met: 6 },
  { id: 'pushups', name: 'Push-ups', hindi: 'पुश-अप्स', category: 'Strength', met: 8 },
  { id: 'squats', name: 'Squats', hindi: 'स्क्वाट्स', category: 'Strength', met: 6 },
  { id: 'plank', name: 'Core & plank', hindi: 'कोर', category: 'Strength', met: 3.5 },
  { id: 'kettlebell', name: 'Kettlebell workout', hindi: 'केटलबेल', category: 'Strength', met: 8 },
  { id: 'resistance-band', name: 'Resistance band', hindi: 'रेज़िस्टेंस बैंड', category: 'Strength', met: 3.5 },

  // Sports
  { id: 'badminton', name: 'Badminton', hindi: 'बैडमिंटन', category: 'Sports', met: 5.5 },
  { id: 'cricket', name: 'Cricket', hindi: 'क्रिकेट', category: 'Sports', met: 5 },
  { id: 'football', name: 'Football', hindi: 'फुटबॉल', category: 'Sports', met: 7 },
  { id: 'table-tennis', name: 'Table tennis', hindi: 'टेबल टेनिस', category: 'Sports', met: 4 },
  { id: 'kabaddi', name: 'Kabaddi', hindi: 'कबड्डी', category: 'Sports', met: 7 },
  { id: 'kho-kho', name: 'Kho-kho', hindi: 'खो-खो', category: 'Sports', met: 6.5 },
  { id: 'tennis', name: 'Tennis', hindi: 'टेनिस', category: 'Sports', met: 7.3 },
  { id: 'basketball', name: 'Basketball', hindi: 'बास्केटबॉल', category: 'Sports', met: 6.5 },

  // Home workouts
  { id: 'burpees', name: 'Burpees', hindi: 'बर्पीज़', category: 'Home Workouts', met: 8 },
  { id: 'mountain-climbers', name: 'Mountain climbers', hindi: 'माउंटेन क्लाइंबर', category: 'Home Workouts', met: 8 },
  { id: 'hiit', name: 'HIIT circuit', hindi: 'हाई-इंटेंसिटी', category: 'Home Workouts', met: 9 },
  { id: 'aerobics', name: 'Aerobics', hindi: 'एरोबिक्स', category: 'Home Workouts', met: 6.5 },
  { id: 'zumba', name: 'Zumba', hindi: 'ज़ुम्बा', category: 'Home Workouts', met: 7 },
  { id: 'pilates', name: 'Pilates', hindi: 'पिलेट्स', category: 'Home Workouts', met: 3 },
];

export const EXERCISE_CATEGORIES = Array.from(new Set(EXERCISES.map((e) => e.category)));

export const burnFor = (met: number, weightKg: number, minutes: number) =>
  Math.round((met * 3.5 * weightKg * minutes) / 200);

export const findExercise = (id: string) => EXERCISES.find((e) => e.id === id);
