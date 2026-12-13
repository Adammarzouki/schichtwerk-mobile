import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Home,
  Calendar,
  ArrowLeftRight,
  Bell,
  User,
  Clock,
  ChevronRight,
  ChevronLeft,
  Check,
  CheckCircle2,
  AlertTriangle,
  Shield,
  Heart,
  Plane,
  Stethoscope,
  Sparkles,
  Download,
  RefreshCw,
  LogOut,
  Users,
  Info,
  X,
  Plus,
  Moon,
  Sun,
  Sunset,
  GraduationCap,
  Palmtree,
  Eye,
  EyeOff,
  Lock,
  FileText,
  Sliders,
  Award,
  Activity,
  Phone,
  HelpCircle,
  ArrowRight,
  CalendarPlus,
  CheckSquare
} from 'lucide-react';
import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  runTransaction
} from 'firebase/firestore';

// ============================================================================
// FIREBASE CONFIGURATION & SHARED STATE INITIALIZATION
// Connects to the exact same Firestore document (`schichtwerk_shared_state/station_4b`)
// used by Schichtwerk Web so all actions synchronize live across Web and Mobile.
// ============================================================================
const firebaseConfig = {
  apiKey: typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config).apiKey : "AIzaSyDemoSchichtwerkSharedKey2027",
  authDomain: typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config).authDomain : "schichtwerk-demo.firebaseapp.com",
  projectId: typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config).projectId : "schichtwerk-demo",
  storageBucket: typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config).storageBucket : "schichtwerk-demo.appspot.com",
  messagingSenderId: typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config).messagingSenderId : "102938475610",
  appId: typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config).appId : "1:102938475610:web:schichtwerk4b"
};

let db = null;
try {
  const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  db = getFirestore(app);
} catch (err) {
  console.warn('Firebase offline fallback mode active:', err);
}

const SHARED_DOC_PATH = ['schichtwerk_shared_state', 'station_4b'];
const LOCAL_FALLBACK_KEY = 'schichtwerk_v4_shared_fallback';

// ============================================================================
// TRANSLATIONS (DE / EN / FR)
// ============================================================================
const I18N = {
  DE: {
    goodMorning: 'Guten Morgen',
    nextShift: 'NÄCHSTER DIENST · MORGEN',
    todayLabel: 'Mittwoch, 13. Januar',
    tabs: {
      home: 'Start',
      schedule: 'Dienstplan',
      swap: 'Tausch',
      notifications: 'Mitteilungen',
      profile: 'Profil'
    },
    quickActions: {
      wishes: 'Wünsche',
      vacation: 'Urlaub',
      swap: 'Tausch',
      hours: 'Stunden',
      sick: 'Krank melden'
    },
    syncLive: 'Synchronisiert · Echtzeit',
    syncLocal: 'Lokal · Demo-Modus',
    disclaimer:
      'Prototyp mit Beispieldaten – keine realen Mitarbeiterdaten. Initiative von Adam Marzouki. Nicht zertifiziert, kein Echtbetrieb.',
    shiftNames: {
      F: 'Frühdienst',
      S: 'Spätdienst',
      N: 'Nachtdienst',
      FB: 'Fortbildung',
      U: 'Urlaub',
      FREI: 'Frei',
      KRANK: 'Abwesend'
    }
  },
  EN: {
    goodMorning: 'Good Morning',
    nextShift: 'NEXT SHIFT · TOMORROW',
    todayLabel: 'Wednesday, January 13',
    tabs: {
      home: 'Home',
      schedule: 'Schedule',
      swap: 'Swap',
      notifications: 'Alerts',
      profile: 'Profile'
    },
    quickActions: {
      wishes: 'Wishes',
      vacation: 'Leave',
      swap: 'Swap',
      hours: 'Hours',
      sick: 'Sick Leave'
    },
    syncLive: 'Synced · Real-time',
    syncLocal: 'Local · Demo Mode',
    disclaimer:
      'Prototype with sample data – no real employee records. Initiative by Adam Marzouki. Not certified, not for live clinical operation.',
    shiftNames: {
      F: 'Early Shift',
      S: 'Late Shift',
      N: 'Night Shift',
      FB: 'Training',
      U: 'Vacation',
      FREI: 'Off Duty',
      KRANK: 'Absent'
    }
  },
  FR: {
    goodMorning: 'Bonjour',
    nextShift: 'PROCHAINE GARDE · DEMAIN',
    todayLabel: 'Mercredi 13 janvier',
    tabs: {
      home: 'Accueil',
      schedule: 'Planning',
      swap: 'Échange',
      notifications: 'Alertes',
      profile: 'Profil'
    },
    quickActions: {
      wishes: 'Souhaits',
      vacation: 'Congés',
      swap: 'Échange',
      hours: 'Heures',
      sick: 'Arrêt maladie'
    },
    syncLive: 'Synchronisé · Temps réel',
    syncLocal: 'Local · Mode démo',
    disclaimer:
      'Prototype avec données fictives – aucune donnée réelle. Initiative d’Adam Marzouki. Non certifié, hors exploitation réelle.',
    shiftNames: {
      F: 'Service du matin',
      S: 'Service du soir',
      N: 'Service de nuit',
      FB: 'Formation',
      U: 'Congés',
      FREI: 'Repos',
      KRANK: 'Absent'
    }
  }
};

// ============================================================================
// SHIFT METADATA & STYLING HELPERS
// ============================================================================
const SHIFT_META = {
  F: {
    code: 'F',
    label: 'Frühdienst',
    time: '06:00–14:30',
    hours: 8.0,
    breakMin: 30,
    badgeBg: 'bg-amber-100 text-amber-800 border-amber-300',
    solidBg: 'bg-amber-500 text-white',
    dot: 'bg-amber-500'
  },
  S: {
    code: 'S',
    label: 'Spätdienst',
    time: '13:45–22:15',
    hours: 8.0,
    breakMin: 30,
    badgeBg: 'bg-purple-100 text-purple-800 border-purple-300',
    solidBg: 'bg-purple-600 text-white',
    dot: 'bg-purple-600'
  },
  N: {
    code: 'N',
    label: 'Nachtdienst',
    time: '21:45–06:15',
    hours: 8.0,
    breakMin: 30,
    badgeBg: 'bg-blue-100 text-blue-800 border-blue-300',
    solidBg: 'bg-blue-700 text-white',
    dot: 'bg-blue-700'
  },
  FB: {
    code: 'FB',
    label: 'Fortbildung',
    time: '08:00–16:00',
    hours: 7.5,
    breakMin: 30,
    badgeBg: 'bg-teal-100 text-teal-800 border-teal-300',
    solidBg: 'bg-teal-600 text-white',
    dot: 'bg-teal-600'
  },
  U: {
    code: 'U',
    label: 'Urlaub',
    time: 'Ganztägig',
    hours: 7.7,
    breakMin: 0,
    badgeBg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    solidBg: 'bg-emerald-600 text-white',
    dot: 'bg-emerald-600'
  },
  KRANK: {
    code: 'KRANK',
    label: 'Abwesend',
    time: 'Ganztägig',
    hours: 0,
    breakMin: 0,
    badgeBg: 'bg-slate-200 text-slate-700 border-slate-300',
    solidBg: 'bg-slate-500 text-white',
    dot: 'bg-slate-400'
  }
};

// ============================================================================
// DEFAULT SEED DATA (IDENTICAL TO SCHICHTWERK WEB STATION 4B)
// ============================================================================
function createInitialSharedState() {
  const employees = [
    {
      id: 'emp-ab',
      name: 'Anna Becker',
      initials: 'AB',
      email: 'demo.pflegefachperson@schichtwerk.test',
      role: 'Pflegefachfrau · Praxisanleitung',
      qualification: 'Pflegefachkraft',
      isPraxisanleiter: true,
      fte: 100,
      weeklyHours: 38.5,
      hoursBalance: 6.5,
      vacationEntitlement: 30,
      vacationTaken: 0,
      vacationPlanned: 5,
      fatigueScore: 32,
      fatigueStatus: 'Unauffällig',
      weeksSinceBackwardRotation: 5,
      standbyEnabled: true,
      quietHoursEnabled: true,
      allowUrgentInQuietHours: true,
      hideFatigueScore: false,
      confidentialColleaguePref: 'Mira Krüger (Wunsch für gemeinsame Dienste)',
      qualificationsList: [
        { name: 'Pflegefachfrau PflBG', status: 'gültig', validUntil: 'unbefristet' },
        { name: 'Praxisanleiterin (300 Std.)', status: 'gültig', validUntil: 'unbefristet' },
        { name: 'Basishygiene & Infektionsschutz', status: 'gültig', validUntil: '11/2027' },
        { name: 'Reanimation (BLS/ALS)', status: 'läuft bald ab', validUntil: '02/2027' }
      ],
      restrictions: ['Keine medizinischen Einschränkungen hinterlegt'],
      fairness: {
        nights: { me: 3, teamAvg: 3.2 },
        weekends: { me: 2, teamAvg: 2.1 },
        holidays: { me: 1, teamAvg: 1.0 },
        jumpIns: { me: 1, teamAvg: 1.4 },
        wishesFulfilledPct: 87,
        planChanges: 2
      }
    },
    {
      id: 'emp-mk',
      name: 'Mira Krüger',
      initials: 'MK',
      email: 'mira.krueger@schichtwerk.test',
      role: 'Pflegefachfrau · Notfallpflege',
      qualification: 'Pflegefachkraft',
      isPraxisanleiter: false,
      fte: 100,
      weeklyHours: 38.5,
      hoursBalance: 2.0,
      vacationEntitlement: 30,
      vacationTaken: 0,
      vacationPlanned: 7,
      fatigueScore: 28,
      fatigueStatus: 'Unauffällig',
      weeksSinceBackwardRotation: 6,
      standbyEnabled: true,
      quietHoursEnabled: true,
      allowUrgentInQuietHours: true,
      hideFatigueScore: false,
      confidentialColleaguePref: '',
      qualificationsList: [
        { name: 'Pflegefachfrau PflBG', status: 'gültig', validUntil: 'unbefristet' },
        { name: 'Notfallpflege DKG', status: 'gültig', validUntil: 'unbefristet' }
      ],
      restrictions: [],
      fairness: {
        nights: { me: 4, teamAvg: 3.2 },
        weekends: { me: 2, teamAvg: 2.1 },
        holidays: { me: 1, teamAvg: 1.0 },
        jumpIns: { me: 2, teamAvg: 1.4 },
        wishesFulfilledPct: 90,
        planChanges: 1
      }
    },
    {
      id: 'emp-tb',
      name: 'Tobias Braun',
      initials: 'TB',
      email: 'tobias.braun@schichtwerk.test',
      role: 'Pflegefachmann · Wundexperte',
      qualification: 'Pflegefachkraft',
      isPraxisanleiter: true,
      fte: 80,
      weeklyHours: 30.8,
      hoursBalance: -1.5,
      vacationEntitlement: 30,
      vacationTaken: 0,
      vacationPlanned: 5,
      fatigueScore: 24,
      fatigueStatus: 'Unauffällig',
      weeksSinceBackwardRotation: 8,
      standbyEnabled: true,
      quietHoursEnabled: true,
      allowUrgentInQuietHours: false,
      hideFatigueScore: false,
      confidentialColleaguePref: '',
      qualificationsList: [
        { name: 'Pflegefachmann PflBG', status: 'gültig', validUntil: 'unbefristet' },
        { name: 'Wundexperte ICW', status: 'gültig', validUntil: '09/2027' }
      ],
      restrictions: ['Keine Nachtdienste (vereinbart)'],
      fairness: {
        nights: { me: 0, teamAvg: 3.2 },
        weekends: { me: 2, teamAvg: 2.1 },
        holidays: { me: 1, teamAvg: 1.0 },
        jumpIns: { me: 1, teamAvg: 1.4 },
        wishesFulfilledPct: 92,
        planChanges: 0
      }
    },
    {
      id: 'emp-js',
      name: 'Jonas Schmitt',
      initials: 'JS',
      email: 'jonas.schmitt@schichtwerk.test',
      role: 'Pflegefachmann',
      qualification: 'Pflegefachkraft',
      isPraxisanleiter: false,
      fte: 100,
      weeklyHours: 38.5,
      hoursBalance: 9.0,
      vacationEntitlement: 30,
      vacationTaken: 2,
      vacationPlanned: 4,
      fatigueScore: 44,
      fatigueStatus: 'Erhöht',
      weeksSinceBackwardRotation: 3,
      standbyEnabled: true,
      quietHoursEnabled: true,
      allowUrgentInQuietHours: true,
      hideFatigueScore: false,
      confidentialColleaguePref: '',
      qualificationsList: [
        { name: 'Pflegefachmann PflBG', status: 'gültig', validUntil: 'unbefristet' }
      ],
      restrictions: [],
      fairness: {
        nights: { me: 4, teamAvg: 3.2 },
        weekends: { me: 3, teamAvg: 2.1 },
        holidays: { me: 1, teamAvg: 1.0 },
        jumpIns: { me: 2, teamAvg: 1.4 },
        wishesFulfilledPct: 80,
        planChanges: 3
      }
    },
    {
      id: 'emp-lw',
      name: 'Lea Wolf',
      initials: 'LW',
      email: 'lea.wolf@schichtwerk.test',
      role: 'Pflegefachassistentin',
      qualification: 'Pflegeassistenz',
      isPraxisanleiter: false,
      fte: 75,
      weeklyHours: 28.9,
      hoursBalance: 1.0,
      vacationEntitlement: 30,
      vacationTaken: 0,
      vacationPlanned: 6,
      fatigueScore: 21,
      fatigueStatus: 'Unauffällig',
      weeksSinceBackwardRotation: 9,
      standbyEnabled: true,
      quietHoursEnabled: true,
      allowUrgentInQuietHours: true,
      hideFatigueScore: false,
      confidentialColleaguePref: '',
      qualificationsList: [
        { name: 'Pflegefachassistenz (1-jährig)', status: 'gültig', validUntil: 'unbefristet' }
      ],
      restrictions: [],
      fairness: {
        nights: { me: 1, teamAvg: 3.2 },
        weekends: { me: 2, teamAvg: 2.1 },
        holidays: { me: 0, teamAvg: 1.0 },
        jumpIns: { me: 1, teamAvg: 1.4 },
        wishesFulfilledPct: 95,
        planChanges: 1
      }
    },
    {
      id: 'emp-sk',
      name: 'Selin Kaya',
      initials: 'SK',
      email: 'selin.kaya@schichtwerk.test',
      role: 'Pflegefachfrau',
      qualification: 'Pflegefachkraft',
      isPraxisanleiter: false,
      fte: 100,
      weeklyHours: 38.5,
      hoursBalance: 4.0,
      vacationEntitlement: 30,
      vacationTaken: 0,
      vacationPlanned: 5,
      fatigueScore: 30,
      fatigueStatus: 'Unauffällig',
      weeksSinceBackwardRotation: 5,
      standbyEnabled: true,
      quietHoursEnabled: true,
      allowUrgentInQuietHours: true,
      hideFatigueScore: false,
      confidentialColleaguePref: '',
      qualificationsList: [{ name: 'Pflegefachfrau PflBG', status: 'gültig', validUntil: 'unbefristet' }],
      restrictions: [],
      fairness: {
        nights: { me: 3, teamAvg: 3.2 },
        weekends: { me: 2, teamAvg: 2.1 },
        holidays: { me: 1, teamAvg: 1.0 },
        jumpIns: { me: 1, teamAvg: 1.4 },
        wishesFulfilledPct: 88,
        planChanges: 1
      }
    }
  ];

  // January 2027 Schedule Assignments (Realistic 11h rest compliant schedules)
  // Today is Wednesday, 2027-01-13
  const assignments_jan = {
    'emp-ab': {
      '2027-01-01': 'U',
      '2027-01-02': 'F',
      '2027-01-03': 'F',
      '2027-01-06': 'S',
      '2027-01-07': 'S',
      '2027-01-08': 'FB',
      '2027-01-11': 'F',
      '2027-01-12': 'F',
      // 2027-01-13 (Today Wed): Frei · Wunsch erfüllt!
      '2027-01-14': 'S',
      '2027-01-15': 'S',
      // 2027-01-16 (Sat): Frei (Open replacement S available!)
      // 2027-01-17 (Sun): Frei
      '2027-01-18': 'F',
      '2027-01-19': 'F',
      '2027-01-20': 'S',
      '2027-01-22': 'N',
      '2027-01-23': 'N',
      '2027-01-24': 'N',
      '2027-01-27': 'F',
      '2027-01-28': 'F',
      '2027-01-29': 'S',
      '2027-01-30': 'S'
    },
    'emp-mk': {
      '2027-01-11': 'S',
      '2027-01-12': 'S',
      '2027-01-13': 'F',
      '2027-01-14': 'F',
      '2027-01-15': 'F',
      '2027-01-18': 'S',
      '2027-01-19': 'S',
      '2027-01-20': 'F',
      '2027-01-21': 'F',
      '2027-01-25': 'N',
      '2027-01-26': 'N',
      '2027-01-27': 'N'
    },
    'emp-tb': {
      '2027-01-11': 'F',
      '2027-01-12': 'S',
      '2027-01-13': 'S',
      '2027-01-14': 'F',
      '2027-01-15': 'F',
      '2027-01-16': 'F',
      '2027-01-17': 'F',
      '2027-01-19': 'F',
      '2027-01-20': 'S',
      '2027-01-21': 'S'
    },
    'emp-js': {
      '2027-01-11': 'N',
      '2027-01-12': 'N',
      '2027-01-13': 'N',
      '2027-01-16': 'F',
      '2027-01-17': 'S',
      '2027-01-18': 'S',
      '2027-01-19': 'S',
      '2027-01-21': 'F',
      '2027-01-22': 'F'
    },
    'emp-lw': {
      '2027-01-11': 'F',
      '2027-01-13': 'F',
      '2027-01-14': 'S',
      '2027-01-15': 'F',
      '2027-01-17': 'F',
      '2027-01-18': 'F',
      '2027-01-20': 'S',
      '2027-01-21': 'S'
    },
    'emp-sk': {
      '2027-01-12': 'KRANK',
      '2027-01-13': 'KRANK',
      '2027-01-14': 'N',
      '2027-01-15': 'N',
      '2027-01-16': 'N',
      '2027-01-19': 'F',
      '2027-01-20': 'F',
      '2027-01-21': 'S'
    }
  };

  // February 2027 Schedule Assignments (Draft / Published preview)
  const assignments_feb = {
    'emp-ab': {
      '2027-02-01': 'F',
      '2027-02-02': 'F',
      '2027-02-03': 'S',
      '2027-02-04': 'S',
      '2027-02-05': 'FB',
      '2027-02-08': 'F',
      '2027-02-09': 'F',
      '2027-02-10': 'F',
      '2027-02-13': 'S',
      '2027-02-14': 'S',
      '2027-02-17': 'N',
      '2027-02-18': 'N',
      '2027-02-19': 'N',
      '2027-02-22': 'U',
      '2027-02-23': 'U',
      '2027-02-24': 'U',
      '2027-02-25': 'U',
      '2027-02-26': 'U'
    },
    'emp-mk': {
      '2027-02-01': 'S',
      '2027-02-02': 'S',
      '2027-02-03': 'F',
      '2027-02-04': 'F',
      '2027-02-08': 'S',
      '2027-02-09': 'S',
      '2027-02-10': 'N',
      '2027-02-11': 'N'
    },
    'emp-tb': {
      '2027-02-01': 'F',
      '2027-02-02': 'S',
      '2027-02-04': 'F',
      '2027-02-05': 'F',
      '2027-02-08': 'S',
      '2027-02-09': 'S'
    },
    'emp-js': {
      '2027-02-01': 'N',
      '2027-02-02': 'N',
      '2027-02-03': 'N',
      '2027-02-06': 'F',
      '2027-02-07': 'F'
    },
    'emp-lw': {
      '2027-02-02': 'F',
      '2027-02-03': 'S',
      '2027-02-04': 'F',
      '2027-02-06': 'S',
      '2027-02-07': 'S'
    },
    'emp-sk': {
      '2027-02-01': 'F',
      '2027-02-03': 'F',
      '2027-02-04': 'S',
      '2027-02-05': 'S'
    }
  };

  // Wishes (M3)
  const wishes = [
    {
      id: 'wish-1',
      employeeId: 'emp-ab',
      date: '2027-01-13',
      type: 'Wunschfrei',
      priority: 'stark',
      note: 'Privater Termin',
      status: 'erfüllt',
      reason: 'Wunschfrei vollständig im Januar-Dienstplan berücksichtigt.'
    },
    {
      id: 'wish-2',
      employeeId: 'emp-ab',
      date: '2027-01-25',
      type: 'Wunschfrei',
      priority: 'stark',
      note: 'Erholung nach Nachtblock',
      status: 'erfüllt',
      reason: 'Ruhezeit nach Nachtdienstblock eingehalten (mind. 2 freie Tage).'
    },
    {
      id: 'wish-3',
      employeeId: 'emp-ab',
      date: '2027-01-30',
      type: 'Wunschfrei',
      priority: 'normal',
      note: 'Familiengeburtstag',
      status: 'nicht erfüllt',
      reason: 'Wochenend-Mindestbesetzung (2 Pflegefachpersonen im Spätdienst) erforderlich.'
    },
    {
      id: 'wish-4',
      employeeId: 'emp-ab',
      date: '2027-02-06',
      type: 'Wunschfrei',
      priority: 'stark',
      note: 'Wochenende frei',
      status: 'eingereicht',
      reason: 'In Prüfung für Planungsperiode Februar 2027'
    },
    {
      id: 'wish-5',
      employeeId: 'emp-ab',
      date: '2027-02-12',
      type: 'Wunsch Frühdienst',
      priority: 'stark',
      note: 'Abendveranstaltung',
      status: 'eingereicht',
      reason: 'In Prüfung für Planungsperiode Februar 2027'
    }
  ];

  // Shift Preferences (M3)
  const preferences = {
    'emp-ab': {
      earlyRating: 'gern',
      lateRating: 'neutral',
      nightRating: 'ungern',
      preferredWeekdays: ['Mo', 'Di', 'Mi', 'Do'],
      maxConsecutiveShifts: 5,
      minDaysOffAfterNight: 2,
      earlyBeforeFreeWeekend: true
    },
    'emp-mk': {
      earlyRating: 'neutral',
      lateRating: 'gern',
      nightRating: 'neutral',
      preferredWeekdays: ['Mi', 'Do', 'Fr', 'Sa'],
      maxConsecutiveShifts: 5,
      minDaysOffAfterNight: 2,
      earlyBeforeFreeWeekend: false
    }
  };

  // Replacement Cases (M6 - Open Shifts)
  const replacement_cases = [
    {
      id: 'rep-101',
      date: '2027-01-16',
      dayLabel: 'Sa 16.01.',
      shiftCode: 'S',
      shiftLabel: 'Spätdienst',
      time: '13:45–22:15',
      station: 'Station 4B',
      requiredQual: 'Pflegefachkraft',
      urgency: 'normal',
      wave: 1,
      status: 'open', // open | accepted_pending_lead | confirmed
      acceptedBy: null,
      declinedBy: [],
      reasonWhySelected: 'Lange Ruhezeit (15,5 h davor / 31,8 h danach) · seltener eingesprungen als im Team üblich',
      complianceByEmployee: {
        'emp-ab': {
          eligible: true,
          restBefore: '15,5 h',
          restAfter: '31,8 h',
          consecutiveOk: true,
          hoursWarning: '+14,5 h (über Zielkorridor ±8 h)'
        },
        'emp-mk': {
          eligible: true,
          restBefore: '23,3 h',
          restAfter: '31,8 h',
          consecutiveOk: true,
          hoursWarning: null
        },
        'emp-tb': {
          eligible: false,
          reasonNotEligible: 'Ruhezeit nach Fr-Frühdienst / bereits im Frühdienst eingeplant'
        },
        'emp-js': {
          eligible: false,
          reasonNotEligible: 'Bereits am Sa 16.01. im Frühdienst (06:00–14:30) eingeteilt'
        },
        'emp-lw': {
          eligible: false,
          reasonNotEligible: 'Qualifikation Pflegefachkraft für diesen Dienst erforderlich'
        }
      }
    },
    {
      id: 'rep-102',
      date: '2027-01-17',
      dayLabel: 'So 17.01.',
      shiftCode: 'N',
      shiftLabel: 'Nachtdienst',
      time: '21:45–06:15',
      station: 'Station 4B',
      requiredQual: 'Pflegefachkraft',
      urgency: 'eilig',
      wave: 2,
      status: 'open',
      acceptedBy: null,
      declinedBy: [],
      reasonWhySelected: 'Freies Wochenende · ausgeglichene Nachtdienst-Bilanz im Team',
      complianceByEmployee: {
        'emp-ab': {
          eligible: false,
          reasonNotEligible: 'Ruhezeit vor Mo-Frühdienst (06:00) nicht eingehalten (0 h Abstand)'
        },
        'emp-mk': {
          eligible: true,
          restBefore: '55,3 h',
          restAfter: '31,5 h',
          consecutiveOk: true,
          hoursWarning: null
        },
        'emp-tb': {
          eligible: false,
          reasonNotEligible: 'Vereinbarung: Keine Nachtdienste'
        }
      }
    }
  ];

  // Shift Swaps (M9)
  const swaps = [
    {
      id: 'swap-201',
      requesterId: 'emp-mk',
      requesterName: 'Mira Krüger',
      requesterShiftDate: '2027-01-15',
      requesterShiftCode: 'F',
      targetId: 'emp-ab',
      targetName: 'Anna Becker',
      targetShiftDate: '2027-01-15',
      targetShiftCode: 'S',
      status: 'pending_partner', // pending_partner | pending_lead | approved | declined
      createdAt: '13.01.2027 · 07:15',
      note: 'Tausch Früh gegen Spät am Freitag (15.01.) – beide Ruhezeiten bleiben > 15 h.'
    }
  ];

  // Vacation Requests (M7)
  const vacation_requests = [
    {
      id: 'vac-301',
      employeeId: 'emp-ab',
      startDate: '2027-02-22',
      endDate: '2027-02-26',
      workingDays: 5,
      status: 'genehmigt',
      submittedAt: '10.12.2026',
      decisionNote: 'Genehmigt – Mindestbesetzung und Praxisanleitung vollständig abgedeckt.',
      timeline: [
        { step: 'Eingereicht', date: '10.12.2026', done: true },
        { step: 'Besetzung automatisch geprüft', date: '10.12.2026', done: true },
        { step: 'Entscheidung Stationsleitung', date: '12.12.2026', done: true },
        { step: 'Ergebnis: Genehmigt', date: '12.12.2026', done: true }
      ]
    }
  ];

  // Absences (M5)
  const absences = [
    {
      id: 'abs-401',
      employeeId: 'emp-sk',
      startDate: '2027-01-12',
      endDate: '2027-01-13',
      unclearDuration: false,
      workedToday: false,
      submittedAt: '12.01.2027 · 05:45',
      affectedShifts: ['2027-01-12 (F)', '2027-01-13 (F)'],
      status: 'gemeldet'
    }
  ];

  // Notifications (M8)
  const notifications = [
    {
      id: 'notif-1',
      recipientId: 'emp-ab',
      category: 'Anfragen',
      urgent: true,
      title: 'Offener Spätdienst am Sa 16.01.',
      body: 'Für Station 4B wird am Sa 16.01. (13:45–22:15) ein Spätdienst gesucht. Für dich regelkonform geprüft.',
      time: 'Heute · 07:30',
      read: false,
      requiresReadReceipt: false,
      readReceiptConfirmedAt: null,
      targetTab: 'swap'
    },
    {
      id: 'notif-2',
      recipientId: 'emp-ab',
      category: 'Anfragen',
      urgent: false,
      title: 'Neue Tauschanfrage eingegangen',
      body: 'Eine Kollegin hat einen Diensttausch für Fr 15.01. (Früh ↔ Spät) angefragt.',
      time: 'Heute · 07:15',
      read: false,
      requiresReadReceipt: false,
      readReceiptConfirmedAt: null,
      targetTab: 'swap'
    },
    {
      id: 'notif-3',
      recipientId: 'emp-ab',
      category: 'Dienstplan',
      urgent: false,
      title: 'Dienstplan-Entwurf Februar 2027 bereit',
      body: 'Der vorläufige Dienstplan für Februar 2027 ist einsehbar. Wunschfrist endet in 9 Tagen.',
      time: 'Gestern · 16:10',
      read: false,
      requiresReadReceipt: true,
      readReceiptConfirmedAt: null,
      targetTab: 'schedule'
    },
    {
      id: 'notif-4',
      recipientId: 'emp-ab',
      category: 'Urlaub',
      urgent: false,
      title: 'Urlaubsantrag genehmigt (22.–26.02.2027)',
      body: 'Dein Urlaubsantrag über 5 Arbeitstage wurde von der Stationsleitung genehmigt.',
      time: '12.12.2026',
      read: true,
      requiresReadReceipt: false,
      readReceiptConfirmedAt: null,
      targetTab: 'vacation'
    }
  ];

  const audit_log = [
    {
      id: 'aud-1',
      timestamp: '2027-01-13T07:30:00Z',
      actor: 'System (M6)',
      action: 'Ersatzsuche Welle 1 gestartet für Sa 16.01. Spätdienst Station 4B'
    }
  ];

  return {
    version: '4.2',
    stationName: 'Station 4B Kardiologie',
    hospitalName: 'Klinikum Musterstadt (fiktiv)',
    simulatedDate: '2027-01-13',
    simulatedTime: '07:42',
    planStatusFeb: 'Vorschau · Wunschfrist aktiv',
    employees,
    assignments_jan,
    assignments_feb,
    wishes,
    preferences,
    absences,
    replacement_cases,
    vacation_requests,
    swaps,
    notifications,
    audit_log,
    lastUpdated: new Date().toISOString()
  };
}

// ============================================================================
// DATE & CALENDAR UTILITIES
// ============================================================================
const WEEKDAYS_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MONTHS_DE = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember'
];

function formatDateDE(isoStr) {
  if (!isoStr) return '';
  const [y, m, d] = isoStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const wd = WEEKDAYS_SHORT[dt.getDay()];
  return `${wd} ${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}.`;
}

function formatFullDateDE(isoStr) {
  if (!isoStr) return '';
  const [y, m, d] = isoStr.split('-').map(Number);
  return `${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}.${y}`;
}

function getMonthDaysGrid(year, monthIndex0) {
  const firstDay = new Date(year, monthIndex0, 1);
  const lastDay = new Date(year, monthIndex0 + 1, 0);
  // Monday = 0 ... Sunday = 6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= lastDay.getDate(); d++) {
    const iso = `${year}-${String(monthIndex0 + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, iso, dateObj: new Date(year, monthIndex0, d) });
  }
  return cells;
}

function countWorkingDaysBetween(startIso, endIso) {
  if (!startIso || !endIso) return 0;
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  let cur = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  if (end < cur) return 0;
  let count = 0;
  while (cur <= end) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  // Language & Session State
  const [lang, setLang] = useState('DE');
  const t = I18N[lang] || I18N.DE;

  const [isLoggedIn, setIsLoggedIn] = useState(true);
  const [currentUserId, setCurrentUserId] = useState('emp-ab');
  const [showBiometricModal, setShowBiometricModal] = useState(false);

  // Shared Firestore State
  const [sharedState, setSharedState] = useState(() => {
    try {
      const saved = localStorage.getItem(LOCAL_FALLBACK_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      // ignore
    }
    return createInitialSharedState();
  });
  const [isFirestoreConnected, setIsFirestoreConnected] = useState(false);
  const [syncPulse, setSyncPulse] = useState(false);

  // Navigation State
  // Primary tabs: 'home' | 'schedule' | 'swap' | 'notifications' | 'profile'
  // Sub-views (overlay or dedicated sub-screens):
  // 'shift_detail' | 'wishes' | 'vacation' | 'sick_leave' | 'replacement_detail' | 'hours' | 'balance' | 'profile_details' | 'privacy'
  const [activeTab, setActiveTab] = useState('home');
  const [subView, setSubView] = useState(null);
  const [selectedShiftDate, setSelectedShiftDate] = useState('2027-01-14');
  const [selectedReplacementId, setSelectedReplacementId] = useState('rep-101');
  const [swapInitialSubTab, setSwapInitialSubTab] = useState('replacements'); // 'replacements' | 'swaps'

  // Global Toast Feedback
  const [toast, setToast] = useState(null);
  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 2800 ? null : prev));
    }, 3200);
  }, []);

  // ==========================================================================
  // REAL-TIME FIRESTORE LISTENER & AUTO-SEEDING
  // ==========================================================================
  useEffect(() => {
    if (!db) return;
    const docRef = doc(db, ...SHARED_DOC_PATH);

    const unsubscribe = onSnapshot(
      docRef,
      async (snapshot) => {
        setIsFirestoreConnected(true);
        setSyncPulse(true);
        setTimeout(() => setSyncPulse(false), 700);

        if (!snapshot.exists()) {
          const initial = createInitialSharedState();
          try {
            await setDoc(docRef, initial);
            setSharedState(initial);
            localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(initial));
          } catch (err) {
            console.warn('Firestore seed error:', err);
          }
        } else {
          const data = snapshot.data();
          setSharedState(data);
          try {
            localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(data));
          } catch (e) {
            // ignore storage quota
          }
        }
      },
      (error) => {
        console.warn('Firestore listener warning, using local state:', error);
        setIsFirestoreConnected(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // Helper to commit state mutations atomically to Firestore + LocalStorage
  const mutateSharedState = useCallback(
    async (updaterFn) => {
      let nextStateToSave = null;
      setSharedState((prev) => {
        const cloned = JSON.parse(JSON.stringify(prev));
        const updated = updaterFn(cloned) || cloned;
        updated.lastUpdated = new Date().toISOString();
        nextStateToSave = updated;
        try {
          localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(updated));
        } catch (e) {
          // ignore
        }
        return updated;
      });

      if (db && nextStateToSave) {
        try {
          const docRef = doc(db, ...SHARED_DOC_PATH);
          await setDoc(docRef, nextStateToSave, { merge: true });
        } catch (err) {
          console.warn('Firestore write fallback:', err);
        }
      }
    },
    []
  );

  const handleResetDemoData = useCallback(async () => {
    const fresh = createInitialSharedState();
    setSharedState(fresh);
    localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(fresh));
    if (db) {
      try {
        await setDoc(doc(db, ...SHARED_DOC_PATH), fresh);
      } catch (e) {
        // ignore
      }
    }
    showToast('Demo-Daten wurden auf Ausgangszustand zurückgesetzt.');
  }, [showToast]);

  // Derived Current Nurse & Schedule Helpers
  const currentUser = useMemo(
    () =>
      sharedState.employees.find((e) => e.id === currentUserId) ||
      sharedState.employees[0],
    [sharedState.employees, currentUserId]
  );

  const getShiftForDate = useCallback(
    (empId, isoDate) => {
      if (!isoDate) return null;
      if (isoDate.startsWith('2027-01')) {
        return sharedState.assignments_jan?.[empId]?.[isoDate] || null;
      }
      if (isoDate.startsWith('2027-02')) {
        return sharedState.assignments_feb?.[empId]?.[isoDate] || null;
      }
      return null;
    },
    [sharedState.assignments_jan, sharedState.assignments_feb]
  );

  const userNotifications = useMemo(
    () =>
      (sharedState.notifications || []).filter(
        (n) => n.recipientId === currentUser.id || n.recipientId === 'all'
      ),
    [sharedState.notifications, currentUser.id]
  );

  const unreadCount = useMemo(
    () => userNotifications.filter((n) => !n.read).length,
    [userNotifications]
  );

  const openReplacementsForUser = useMemo(() => {
    return (sharedState.replacement_cases || []).filter(
      (rc) =>
        rc.status === 'open' &&
        !(rc.declinedBy || []).includes(currentUser.id)
    );
  }, [sharedState.replacement_cases, currentUser.id]);

  const incomingSwapsForUser = useMemo(() => {
    return (sharedState.swaps || []).filter(
      (sw) => sw.targetId === currentUser.id && sw.status === 'pending_partner'
    );
  }, [sharedState.swaps, currentUser.id]);

  // ==========================================================================
  // SCREEN 01–05: LOGIN / NURSE SWITCHER & ONBOARDING
  // ==========================================================================
  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-0 sm:p-4 font-sans">
        <div className="w-full sm:max-w-[412px] min-h-screen sm:min-h-[820px] sm:max-h-[880px] bg-[#F4F6F9] sm:rounded-[36px] sm:shadow-2xl sm:border-[6px] sm:border-slate-800 overflow-hidden flex flex-col justify-between relative">
          {/* Top Navy Branding Hero */}
          <div className="bg-gradient-to-br from-[#0B2239] via-[#0F2942] to-[#13385B] text-white px-6 pt-10 pb-8 rounded-b-[32px] shadow-lg">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#0D9488] flex items-center justify-center font-bold text-lg shadow-md">
                  SW
                </div>
                <div>
                  <div className="font-bold text-lg tracking-tight leading-none">
                    Schichtwerk
                  </div>
                  <div className="text-[11px] text-teal-300 font-medium mt-0.5">
                    Mobile · Pflegefachpersonen
                  </div>
                </div>
              </div>

              {/* Language Switcher */}
              <div className="flex bg-white/10 rounded-xl p-0.5 border border-white/15">
                {['DE', 'EN', 'FR'].map((code) => (
                  <button
                    key={code}
                    onClick={() => setLang(code)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition ${
                      lang === code
                        ? 'bg-[#0D9488] text-white shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>

            <h1 className="text-2xl font-bold leading-snug">
              Dienstplan, Wünsche & Tausch – fair und mobil.
            </h1>
            <p className="text-slate-300 text-xs mt-2 leading-relaxed">
              Klinikum Musterstadt (fiktiv) · Station 4B Kardiologie. Direkt verbunden mit Schichtwerk Web.
            </p>
          </div>

          {/* Account Picker & Onboarding Summary */}
          <div className="px-5 py-5 flex-1 overflow-y-auto space-y-4">
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  1-Tap Demo-Login wählen
                </span>
                <span className="text-[11px] font-medium text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">
                  Station 4B
                </span>
              </div>

              <div className="space-y-2">
                {sharedState.employees.slice(0, 5).map((emp) => {
                  const selected = emp.id === currentUserId;
                  return (
                    <button
                      key={emp.id}
                      onClick={() => setCurrentUserId(emp.id)}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition ${
                        selected
                          ? 'border-[#0D9488] bg-teal-50/60 ring-1 ring-[#0D9488]'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${
                            selected
                              ? 'bg-[#0B2239] text-white'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {emp.initials}
                        </div>
                        <div>
                          <div className="font-semibold text-sm text-slate-900">
                            {emp.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {emp.role} · {emp.fte} %
                          </div>
                        </div>
                      </div>
                      {selected && (
                        <CheckCircle2 className="w-5 h-5 text-[#0D9488] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => {
                  setIsLoggedIn(true);
                  setActiveTab('home');
                  setSubView(null);
                  showToast(`Angemeldet als ${currentUser.name}`);
                }}
                className="w-full mt-4 bg-[#0D9488] hover:bg-teal-700 active:scale-[0.99] text-white font-semibold py-3.5 rounded-xl shadow-md transition flex items-center justify-center gap-2"
              >
                <span>Als {currentUser.name.split(' ')[0]} anmelden</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => setShowBiometricModal(true)}
                className="w-full mt-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium py-2.5 rounded-xl text-xs transition flex items-center justify-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5 text-[#0B2239]" />
                <span>Klinik-SSO / Face ID Simulation</span>
              </button>
            </div>

            {/* Onboarding Quick Settings Preview */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
                  <Moon className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-800">
                    Ruhezeit-Modus aktiv
                  </div>
                  <div className="text-[11px] text-slate-500">
                    22:00–07:00 Uhr · Schutz vor Störungen
                  </div>
                </div>
              </div>
              <span className="text-xs font-semibold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg">
                Aktiv
              </span>
            </div>
          </div>

          {/* Mandatory Footer Disclaimer */}
          <div className="px-5 py-3 bg-slate-100 border-t border-slate-200 text-[10px] text-slate-500 text-center leading-snug">
            {t.disclaimer}
          </div>

          {/* Biometric Modal */}
          {showBiometricModal && (
            <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-6 z-50">
              <div className="bg-white rounded-3xl p-6 w-full max-w-xs text-center shadow-2xl">
                <div className="w-14 h-14 rounded-2xl bg-teal-50 text-[#0D9488] flex items-center justify-center mx-auto mb-3">
                  <Shield className="w-7 h-7" />
                </div>
                <h3 className="font-bold text-slate-900 text-base">
                  Klinik-SSO & Biometrie
                </h3>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Authentifizierung für{' '}
                  <span className="font-semibold text-slate-700">
                    {currentUser.email}
                  </span>{' '}
                  erfolgreich simuliert.
                </p>
                <button
                  onClick={() => {
                    setShowBiometricModal(false);
                    setIsLoggedIn(true);
                    showToast('Biometrische Anmeldung erfolgreich');
                  }}
                  className="w-full mt-5 bg-[#0D9488] text-white font-semibold py-3 rounded-xl text-sm"
                >
                  Weiter zur Startseite
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==========================================================================
  // MAIN LOGGED-IN MOBILE SHELL
  // ==========================================================================
  const openShiftDetail = (isoDate) => {
    setSelectedShiftDate(isoDate);
    setSubView('shift_detail');
  };

  const openReplacementDetail = (repId) => {
    setSelectedReplacementId(repId);
    setSubView('replacement_detail');
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-0 sm:p-4 font-sans text-slate-900">
      {/* Smartphone Viewport Container (390px - 430px centered on desktop) */}
      <div className="w-full sm:max-w-[412px] h-screen sm:h-[852px] bg-[#F4F6F9] sm:rounded-[38px] sm:shadow-2xl sm:border-[6px] sm:border-slate-800 flex flex-col overflow-hidden relative">
        {/* Top Status & Real-Time Sync Bar */}
        <div className="bg-[#0B2239] text-white px-4 pt-2.5 pb-2 flex items-center justify-between text-[11px] shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold tracking-tight">07:42</span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-300 truncate max-w-[130px]">
              Station 4B Kardiologie
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Live Sync Indicator */}
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium transition ${
                isFirestoreConnected
                  ? 'bg-teal-500/20 text-teal-300 border border-teal-400/30'
                  : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isFirestoreConnected ? 'bg-teal-400' : 'bg-amber-400'
                } ${syncPulse ? 'scale-150' : ''} transition-transform`}
              />
              {isFirestoreConnected ? t.syncLive : t.syncLocal}
            </span>

            {/* Quick Nurse Switcher Button */}
            <button
              onClick={() => setIsLoggedIn(false)}
              title="Pflegeperson wechseln"
              className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center font-bold text-[10px] text-white transition"
            >
              {currentUser.initials}
            </button>
          </div>
        </div>

        {/* Toast Notification Banner */}
        {toast && (
          <div className="absolute top-12 left-4 right-4 z-50 animate-fade-in">
            <div
              className={`px-4 py-3 rounded-2xl shadow-xl border flex items-center gap-2.5 text-xs font-medium ${
                toast.type === 'warning'
                  ? 'bg-amber-900 text-amber-50 border-amber-700'
                  : 'bg-[#0B2239] text-white border-teal-500/40'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
              <span className="flex-1">{toast.message}</span>
            </div>
          </div>
        )}

        {/* Main Scrollable Screen Body */}
        <div className="flex-1 overflow-y-auto pb-24">
          {subView === 'shift_detail' ? (
            <ShiftDetailScreen
              isoDate={selectedShiftDate}
              currentUser={currentUser}
              sharedState={sharedState}
              getShiftForDate={getShiftForDate}
              onBack={() => setSubView(null)}
              onRequestSwap={() => {
                setSubView(null);
                setSwapInitialSubTab('swaps');
                setActiveTab('swap');
              }}
              onReportSick={() => setSubView('sick_leave')}
            />
          ) : subView === 'wishes' ? (
            <WishesAndPreferencesScreen
              currentUser={currentUser}
              sharedState={sharedState}
              mutateSharedState={mutateSharedState}
              onBack={() => setSubView(null)}
              showToast={showToast}
            />
          ) : subView === 'vacation' ? (
            <VacationScreen
              currentUser={currentUser}
              sharedState={sharedState}
              mutateSharedState={mutateSharedState}
              onBack={() => setSubView(null)}
              showToast={showToast}
            />
          ) : subView === 'sick_leave' ? (
            <SickLeaveScreen
              currentUser={currentUser}
              sharedState={sharedState}
              getShiftForDate={getShiftForDate}
              mutateSharedState={mutateSharedState}
              onBack={() => setSubView(null)}
              showToast={showToast}
            />
          ) : subView === 'replacement_detail' ? (
            <ReplacementDetailScreen
              replacementId={selectedReplacementId}
              currentUser={currentUser}
              sharedState={sharedState}
              mutateSharedState={mutateSharedState}
              onBack={() => setSubView(null)}
              showToast={showToast}
            />
          ) : subView === 'hours' ? (
            <MyHoursScreen
              currentUser={currentUser}
              onBack={() => setSubView(null)}
            />
          ) : subView === 'balance' ? (
            <MyBalanceScreen
              currentUser={currentUser}
              mutateSharedState={mutateSharedState}
              onBack={() => setSubView(null)}
            />
          ) : subView === 'profile_details' ? (
            <PersonalProfileScreen
              currentUser={currentUser}
              onBack={() => setSubView(null)}
            />
          ) : subView === 'privacy' ? (
            <PrivacySettingsScreen
              currentUser={currentUser}
              sharedState={sharedState}
              lang={lang}
              setLang={setLang}
              mutateSharedState={mutateSharedState}
              onResetDemo={handleResetDemoData}
              onSwitchUser={() => setIsLoggedIn(false)}
              onBack={() => setSubView(null)}
              showToast={showToast}
            />
          ) : activeTab === 'home' ? (
            <HomeScreen
              t={t}
              currentUser={currentUser}
              sharedState={sharedState}
              getShiftForDate={getShiftForDate}
              openReplacements={openReplacementsForUser}
              incomingSwaps={incomingSwapsForUser}
              onOpenShiftDetail={openShiftDetail}
              onOpenSubView={setSubView}
              onOpenReplacement={openReplacementDetail}
              onNavigateTab={(tab, swapSub) => {
                if (swapSub) setSwapInitialSubTab(swapSub);
                setActiveTab(tab);
              }}
            />
          ) : activeTab === 'schedule' ? (
            <ScheduleScreen
              currentUser={currentUser}
              sharedState={sharedState}
              getShiftForDate={getShiftForDate}
              onOpenShiftDetail={openShiftDetail}
              showToast={showToast}
            />
          ) : activeTab === 'swap' ? (
            <SwapAndOpenShiftsScreen
              initialSubTab={swapInitialSubTab}
              currentUser={currentUser}
              sharedState={sharedState}
              getShiftForDate={getShiftForDate}
              mutateSharedState={mutateSharedState}
              onOpenReplacement={openReplacementDetail}
              showToast={showToast}
            />
          ) : activeTab === 'notifications' ? (
            <NotificationsScreen
              currentUser={currentUser}
              notifications={userNotifications}
              mutateSharedState={mutateSharedState}
              onNavigate={(target) => {
                if (target === 'vacation') setSubView('vacation');
                else setActiveTab(target);
              }}
              showToast={showToast}
            />
          ) : (
            <ProfileHubScreen
              t={t}
              currentUser={currentUser}
              lang={lang}
              setLang={setLang}
              onOpenSubView={setSubView}
              onSwitchUser={() => setIsLoggedIn(false)}
            />
          )}
        </div>

        {/* Fixed Bottom Navigation Bar (5 Tabs, touch targets >= 44pt) */}
        <nav className="bg-white border-t border-slate-200 px-2 py-1.5 flex items-center justify-around shrink-0 z-30 shadow-[0_-4px_12px_rgba(15,23,42,0.04)]">
          {[
            { id: 'home', label: t.tabs.home, icon: Home },
            { id: 'schedule', label: t.tabs.schedule, icon: Calendar },
            {
              id: 'swap',
              label: t.tabs.swap,
              icon: ArrowLeftRight,
              badge: openReplacementsForUser.length + incomingSwapsForUser.length
            },
            {
              id: 'notifications',
              label: t.tabs.notifications,
              icon: Bell,
              badge: unreadCount
            },
            { id: 'profile', label: t.tabs.profile, icon: User }
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !subView;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setSubView(null);
                  setActiveTab(item.id);
                }}
                className={`min-w-[60px] min-h-[48px] flex flex-col items-center justify-center rounded-xl px-2 py-1 transition relative ${
                  active
                    ? 'text-[#0D9488] font-bold'
                    : 'text-slate-500 hover:text-slate-800 font-medium'
                }`}
              >
                <div className="relative">
                  <Icon
                    className={`w-5 h-5 ${
                      active ? 'stroke-[2.4px]' : 'stroke-[1.9px]'
                    }`}
                  />
                  {item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] mt-1 tracking-tight">
                  {item.label}
                </span>
                {active && (
                  <span className="w-5 h-0.5 rounded-full bg-[#0D9488] mt-0.5" />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

// ============================================================================
// TAB 1: START / HOME SCREEN (SCREEN 06)
// ============================================================================
function HomeScreen({
  t,
  currentUser,
  sharedState,
  getShiftForDate,
  openReplacements,
  incomingSwaps,
  onOpenShiftDetail,
  onOpenSubView,
  onOpenReplacement,
  onNavigateTab
}) {
  const firstName = currentUser.name.split(' ')[0];

  // Find next upcoming shift starting from Thursday 2027-01-14 (or today if working)
  const weekDays = [
    { iso: '2027-01-11', wd: 'Mo', day: '11' },
    { iso: '2027-01-12', wd: 'Di', day: '12' },
    { iso: '2027-01-13', wd: 'Mi', day: '13', isToday: true },
    { iso: '2027-01-14', wd: 'Do', day: '14' },
    { iso: '2027-01-15', wd: 'Fr', day: '15' },
    { iso: '2027-01-16', wd: 'Sa', day: '16' },
    { iso: '2027-01-17', wd: 'So', day: '17' }
  ];

  // Determine next shift card target
  const nextShiftDate = useMemo(() => {
    const candidates = ['2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16', '2027-01-18'];
    for (const d of candidates) {
      const code = getShiftForDate(currentUser.id, d);
      if (code && ['F', 'S', 'N', 'FB'].includes(code)) return d;
    }
    return '2027-01-14';
  }, [currentUser.id, getShiftForDate]);

  const nextShiftCode = getShiftForDate(currentUser.id, nextShiftDate) || 'S';
  const nextShiftMeta = SHIFT_META[nextShiftCode] || SHIFT_META.S;

  const availableVacation =
    currentUser.vacationEntitlement -
    currentUser.vacationTaken -
    currentUser.vacationPlanned;

  const topOpenReplacement = openReplacements[0] || null;

  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      {/* Greeting Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-medium text-slate-500">
            {t.todayLabel}
          </div>
          <h1 className="text-xl font-bold text-[#0B2239] tracking-tight">
            {t.goodMorning}, {firstName}
          </h1>
        </div>
        <button
          onClick={() => onNavigateTab('profile')}
          className="w-11 h-11 rounded-2xl bg-[#0B2239] text-white font-bold text-sm flex items-center justify-center shadow-sm border border-slate-700"
        >
          {currentUser.initials}
        </button>
      </div>

      {/* Hero Dark Navy Card: NÄCHSTER DIENST */}
      <button
        onClick={() => onOpenShiftDetail(nextShiftDate)}
        className="w-full text-left bg-gradient-to-br from-[#0B2239] via-[#0F2942] to-[#163A5F] text-white rounded-2xl p-4 shadow-lg border border-slate-800 active:scale-[0.99] transition"
      >
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-[10px] font-bold tracking-widest uppercase text-teal-300">
            {nextShiftDate === '2027-01-13'
              ? 'HEUTIGER DIENST'
              : t.nextShift}
          </span>
          <span className="text-xs text-slate-300 flex items-center gap-1">
            Details <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </div>

        <div className="flex items-center gap-3.5">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center font-extrabold text-lg shadow-inner ${nextShiftMeta.solidBg}`}
          >
            {nextShiftMeta.code}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-lg font-bold leading-tight">
              {t.shiftNames[nextShiftMeta.code] || nextShiftMeta.label}
            </div>
            <div className="text-xs text-slate-300 mt-0.5">
              {formatDateDE(nextShiftDate)} · {nextShiftMeta.time} · Station 4B
            </div>
          </div>
        </div>

        {/* Team Avatars Row */}
        <div className="mt-3.5 pt-3 border-t border-white/10 flex items-center justify-between">
          <div className="flex items-center -space-x-2">
            {['MK', 'TB', 'LW'].map((ini, idx) => (
              <div
                key={idx}
                className="w-7 h-7 rounded-full bg-slate-700 border-2 border-[#0F2942] text-[10px] font-bold flex items-center justify-center text-teal-200"
              >
                {ini}
              </div>
            ))}
            <span className="pl-3.5 text-[11px] text-slate-300">
              +3 im Team auf Station 4B
            </span>
          </div>
          <span className="text-[11px] font-medium text-teal-300 bg-teal-500/15 px-2 py-0.5 rounded-lg">
            8,0 h
          </span>
        </div>
      </button>

      {/* Interactive 7-Day Week Strip */}
      <div className="bg-white rounded-2xl p-3 border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-xs font-bold text-slate-700">
            KW 2 · 11.–17. Jan
          </span>
          <button
            onClick={() => onNavigateTab('schedule')}
            className="text-xs font-semibold text-[#0D9488]"
          >
            Dienstplan →
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {weekDays.map((d) => {
            const code = getShiftForDate(currentUser.id, d.iso);
            const meta = code ? SHIFT_META[code] : null;
            return (
              <button
                key={d.iso}
                onClick={() => onOpenShiftDetail(d.iso)}
                className={`flex flex-col items-center py-2 rounded-xl transition ${
                  d.isToday
                    ? 'bg-[#0B2239] text-white shadow-xs'
                    : 'hover:bg-slate-100 text-slate-700'
                }`}
              >
                <span
                  className={`text-[10px] font-medium ${
                    d.isToday ? 'text-teal-300' : 'text-slate-400'
                  }`}
                >
                  {d.wd}
                </span>
                <span className="text-xs font-bold mt-0.5">{d.day}</span>
                <div className="mt-1.5 h-5 flex items-center justify-center">
                  {meta ? (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                        d.isToday ? meta.solidBg : meta.badgeBg
                      }`}
                    >
                      {meta.code === 'KRANK' ? 'Abw' : meta.code}
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400">–</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5 Quick Action Tiles */}
      <div className="grid grid-cols-5 gap-1.5">
        {[
          {
            id: 'wishes',
            label: t.quickActions.wishes,
            icon: Heart,
            color: 'bg-rose-50 text-rose-600'
          },
          {
            id: 'vacation',
            label: t.quickActions.vacation,
            icon: Palmtree,
            color: 'bg-emerald-50 text-emerald-600'
          },
          {
            id: 'swap',
            label: t.quickActions.swap,
            icon: ArrowLeftRight,
            color: 'bg-purple-50 text-purple-600'
          },
          {
            id: 'hours',
            label: t.quickActions.hours,
            icon: Clock,
            color: 'bg-teal-50 text-[#0D9488]'
          },
          {
            id: 'sick_leave',
            label: t.quickActions.sick,
            icon: Stethoscope,
            color: 'bg-amber-50 text-amber-700'
          }
        ].map((qa) => {
          const Icon = qa.icon;
          return (
            <button
              key={qa.id}
              onClick={() => {
                if (qa.id === 'swap') {
                  onNavigateTab('swap', 'swaps');
                } else {
                  onOpenSubView(qa.id);
                }
              }}
              className="bg-white rounded-2xl py-2.5 px-1 border border-slate-200 shadow-xs flex flex-col items-center justify-center hover:border-teal-300 active:scale-95 transition"
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center mb-1.5 ${qa.color}`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-semibold text-slate-700 text-center leading-tight">
                {qa.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Replacement Request Card (Ersatzanfrage) */}
      {topOpenReplacement && (
        <button
          onClick={() => onOpenReplacement(topOpenReplacement.id)}
          className="w-full text-left bg-white rounded-2xl p-4 border-2 border-teal-500/40 shadow-sm hover:border-[#0D9488] transition"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0D9488] bg-teal-50 px-2.5 py-0.5 rounded-full">
              <Sparkles className="w-3 h-3" />
              Ersatzanfrage · freiwillig
            </span>
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
              für dich geprüft
            </span>
          </div>
          <div className="font-bold text-sm text-slate-900">
            {topOpenReplacement.dayLabel} · {topOpenReplacement.shiftLabel} (
            {topOpenReplacement.time})
          </div>
          <div className="text-xs text-slate-500 mt-1 flex items-center justify-between">
            <span>{topOpenReplacement.station} · Ruhezeit eingehalten</span>
            <span className="font-semibold text-[#0D9488]">Prüfen →</span>
          </div>
        </button>
      )}

      {/* Active Shift Swap Card (Tauschanfrage) */}
      {incomingSwaps.length > 0 && (
        <button
          onClick={() => onNavigateTab('swap', 'swaps')}
          className="w-full text-left bg-white rounded-2xl p-4 border border-purple-200 shadow-xs hover:border-purple-400 transition"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full">
              Tauschanfrage ({incomingSwaps.length})
            </span>
            <span className="text-xs font-semibold text-purple-700">
              Antworten →
            </span>
          </div>
          <div className="text-xs font-semibold text-slate-800 mt-1">
            {incomingSwaps[0].requesterName}:{' '}
            {formatDateDE(incomingSwaps[0].requesterShiftDate)} (
            {incomingSwaps[0].requesterShiftCode} ↔{' '}
            {incomingSwaps[0].targetShiftCode})
          </div>
        </button>
      )}

      {/* Hours, Vacation & Balance Summary Cards */}
      <div className="grid grid-cols-2 gap-3">
        {/* Hours Account */}
        <button
          onClick={() => onOpenSubView('hours')}
          className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs text-left hover:border-teal-300 transition"
        >
          <div className="text-[11px] font-semibold text-slate-500">
            Stundenkonto
          </div>
          <div className="text-lg font-extrabold text-[#0B2239] mt-0.5">
            {currentUser.hoursBalance >= 0
              ? `+${currentUser.hoursBalance.toFixed(1).replace('.', ',')} h`
              : `${currentUser.hoursBalance.toFixed(1).replace('.', ',')} h`}
          </div>
          {/* Mini SVG Sparkline */}
          <svg className="w-full h-6 mt-1.5" viewBox="0 0 100 24">
            <polyline
              fill="none"
              stroke="#0D9488"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points="4,18 28,15 52,16 76,10 96,7"
            />
          </svg>
          <div className="text-[10px] text-teal-700 font-medium">
            Zielkorridor ±8 h
          </div>
        </button>

        {/* Vacation Account */}
        <button
          onClick={() => onOpenSubView('vacation')}
          className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs text-left hover:border-teal-300 transition"
        >
          <div className="text-[11px] font-semibold text-slate-500">
            Urlaubskonto
          </div>
          <div className="text-lg font-extrabold text-emerald-700 mt-0.5">
            {availableVacation} T. frei
          </div>
          <div className="mt-2 w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div
              className="bg-emerald-500 h-full rounded-full"
              style={{
                width: `${Math.min(
                  100,
                  ((currentUser.vacationTaken + currentUser.vacationPlanned) /
                    currentUser.vacationEntitlement) *
                    100
                )}%`
              }}
            />
          </div>
          <div className="text-[10px] text-slate-500 mt-2">
            {currentUser.vacationPlanned} T. geplant ·{' '}
            {currentUser.vacationEntitlement} Anspruch
          </div>
        </button>
      </div>

      {/* Meine Balance Preview Card */}
      <button
        onClick={() => onOpenSubView('balance')}
        className="w-full bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs flex items-center justify-between hover:border-teal-300 transition"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#0D9488] font-extrabold text-sm flex items-center justify-center">
            {currentUser.hideFatigueScore ? '–' : currentUser.fatigueScore}
          </div>
          <div className="text-left">
            <div className="text-xs font-bold text-slate-800">
              Meine Balance · {currentUser.fatigueStatus}
            </div>
            <div className="text-[11px] text-slate-500">
              Kein Rückwärtswechsel seit {currentUser.weeksSinceBackwardRotation}{' '}
              Wochen
            </div>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-slate-400" />
      </button>

      {/* Subtle Prototype Disclaimer */}
      <p className="text-[10px] text-slate-400 text-center px-2 leading-snug">
        {t.disclaimer}
      </p>
    </div>
  );
}

// ============================================================================
// TAB 2: DIENSTPLAN (WOCHE, MONAT, TEAM + .ICS EXPORT — SCREENS 07, 08, 10)
// ============================================================================
function ScheduleScreen({
  currentUser,
  sharedState,
  getShiftForDate,
  onOpenShiftDetail,
  showToast
}) {
  const [segment, setSegment] = useState('woche'); // 'woche' | 'monat' | 'team'
  const [weekIndex, setWeekIndex] = useState(1); // 0..7 across Jan & Feb 2027
  const [monthIndex, setMonthIndex] = useState(0); // 0 = Jan 2027, 1 = Feb 2027
  const [teamDate, setTeamDate] = useState('2027-01-13');

  const weeksList = [
    {
      label: 'KW 1 · 04.–10. Jan 2027',
      days: [
        '2027-01-04',
        '2027-01-05',
        '2027-01-06',
        '2027-01-07',
        '2027-01-08',
        '2027-01-09',
        '2027-01-10'
      ]
    },
    {
      label: 'KW 2 · 11.–17. Jan 2027',
      days: [
        '2027-01-11',
        '2027-01-12',
        '2027-01-13',
        '2027-01-14',
        '2027-01-15',
        '2027-01-16',
        '2027-01-17'
      ]
    },
    {
      label: 'KW 3 · 18.–24. Jan 2027',
      days: [
        '2027-01-18',
        '2027-01-19',
        '2027-01-20',
        '2027-01-21',
        '2027-01-22',
        '2027-01-23',
        '2027-01-24'
      ]
    },
    {
      label: 'KW 4 · 25.–31. Jan 2027',
      days: [
        '2027-01-25',
        '2027-01-26',
        '2027-01-27',
        '2027-01-28',
        '2027-01-29',
        '2027-01-30',
        '2027-01-31'
      ]
    },
    {
      label: 'KW 5 · 01.–07. Feb 2027',
      days: [
        '2027-02-01',
        '2027-02-02',
        '2027-02-03',
        '2027-02-04',
        '2027-02-05',
        '2027-02-06',
        '2027-02-07'
      ]
    },
    {
      label: 'KW 6 · 08.–14. Feb 2027',
      days: [
        '2027-02-08',
        '2027-02-09',
        '2027-02-10',
        '2027-02-11',
        '2027-02-12',
        '2027-02-13',
        '2027-02-14'
      ]
    }
  ];

  const activeWeek = weeksList[weekIndex];

  const plannedWeekHours = useMemo(() => {
    return activeWeek.days.reduce((sum, iso) => {
      const code = getShiftForDate(currentUser.id, iso);
      return sum + (code && SHIFT_META[code] ? SHIFT_META[code].hours : 0);
    }, 0);
  }, [activeWeek, currentUser.id, getShiftForDate]);

  // Real .ics Calendar Export
  const handleExportICS = () => {
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Schichtwerk Mobile//Station 4B//DE'
    ];
    const allDates = {
      ...(sharedState.assignments_jan?.[currentUser.id] || {}),
      ...(sharedState.assignments_feb?.[currentUser.id] || {})
    };
    Object.entries(allDates).forEach(([iso, code]) => {
      const meta = SHIFT_META[code];
      if (!meta || code === 'KRANK') return;
      const cleanDate = iso.replace(/-/g, '');
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${currentUser.id}-${cleanDate}@schichtwerk.test`);
      lines.push(`DTSTAMP:20270113T074200Z`);
      lines.push(`DTSTART;VALUE=DATE:${cleanDate}`);
      lines.push(`SUMMARY:${meta.label} (${code}) - Station 4B`);
      lines.push(`DESCRIPTION:Arbeitszeit ${meta.time}`);
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');

    const blob = new Blob([lines.join('\r\n')], {
      type: 'text/calendar;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Schichtwerk_${currentUser.initials}_2027.ics`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Kalenderdatei (.ics) heruntergeladen');
  };

  // Month Grid Data
  const monthCells = useMemo(
    () => getMonthDaysGrid(2027, monthIndex),
    [monthIndex]
  );

  const monthStats = useMemo(() => {
    const prefix = monthIndex === 0 ? '2027-01' : '2027-02';
    const map =
      monthIndex === 0
        ? sharedState.assignments_jan?.[currentUser.id] || {}
        : sharedState.assignments_feb?.[currentUser.id] || {};
    let shifts = 0;
    let weekends = 0;
    let vacationDays = 0;
    Object.entries(map).forEach(([iso, code]) => {
      if (!iso.startsWith(prefix)) return;
      if (['F', 'S', 'N', 'FB'].includes(code)) {
        shifts++;
        const [y, m, d] = iso.split('-').map(Number);
        const wd = new Date(y, m - 1, d).getDay();
        if (wd === 0 || wd === 6) weekends++;
      }
      if (code === 'U') vacationDays++;
    });
    return { shifts, weekends, vacationDays };
  }, [monthIndex, sharedState, currentUser.id]);

  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      {/* Header + ICS Download */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#0B2239]">Mein Dienstplan</h1>
          <p className="text-xs text-slate-500">Station 4B Kardiologie</p>
        </div>
        <button
          onClick={handleExportICS}
          className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:border-teal-400 text-slate-700 px-3 py-2 rounded-xl text-xs font-semibold shadow-xs transition"
        >
          <Download className="w-3.5 h-3.5 text-[#0D9488]" />
          <span>.ics</span>
        </button>
      </div>

      {/* Segmented Control */}
      <div className="bg-slate-200/80 p-1 rounded-2xl grid grid-cols-3 gap-1">
        {[
          { id: 'woche', label: 'Woche' },
          { id: 'monat', label: 'Monat' },
          { id: 'team', label: 'Team' }
        ].map((seg) => (
          <button
            key={seg.id}
            onClick={() => setSegment(seg.id)}
            className={`py-2 rounded-xl text-xs font-bold transition ${
              segment === seg.id
                ? 'bg-white text-[#0B2239] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {seg.label}
          </button>
        ))}
      </div>

      {/* VIEW 1: WOCHE (Screen 07) */}
      {segment === 'woche' && (
        <div className="space-y-3">
          {/* Week Switcher */}
          <div className="bg-white rounded-2xl px-3 py-2.5 border border-slate-200 flex items-center justify-between">
            <button
              disabled={weekIndex === 0}
              onClick={() => setWeekIndex((i) => Math.max(0, i - 1))}
              className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-30"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold text-slate-800">
              {activeWeek.label}
            </span>
            <button
              disabled={weekIndex === weeksList.length - 1}
              onClick={() =>
                setWeekIndex((i) => Math.min(weeksList.length - 1, i + 1))
              }
              className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-30"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Day Cards */}
          <div className="space-y-2">
            {activeWeek.days.map((iso) => {
              const code = getShiftForDate(currentUser.id, iso);
              const meta = code ? SHIFT_META[code] : null;
              const isToday = iso === '2027-01-13';
              const fulfilledWish = (sharedState.wishes || []).find(
                (w) =>
                  w.employeeId === currentUser.id &&
                  w.date === iso &&
                  w.status === 'erfüllt'
              );

              return (
                <button
                  key={iso}
                  onClick={() => onOpenShiftDetail(iso)}
                  className={`w-full text-left rounded-2xl p-3.5 border transition flex items-center justify-between ${
                    isToday
                      ? 'bg-teal-50/50 border-[#0D9488] shadow-xs'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {meta ? (
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center font-extrabold text-sm ${meta.badgeBg} border`}
                      >
                        {meta.code === 'KRANK' ? 'Abw' : meta.code}
                      </div>
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center font-bold text-xs">
                        Frei
                      </div>
                    )}

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">
                          {formatDateDE(iso)}
                        </span>
                        {isToday && (
                          <span className="text-[10px] font-bold bg-[#0B2239] text-white px-2 py-0.5 rounded-full">
                            Heute
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {meta
                          ? `${meta.label} · ${meta.time} · 4B`
                          : fulfilledWish
                          ? 'Frei · Wunsch erfüllt'
                          : 'Dienstfrei · Ruhezeit'}
                      </div>
                    </div>
                  </div>

                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>
              );
            })}
          </div>

          {/* Weekly Summary Footer */}
          <div className="bg-[#0B2239] text-white rounded-2xl p-3.5 flex items-center justify-between text-xs">
            <div>
              <span className="text-slate-300">Geplant: </span>
              <span className="font-bold">
                {plannedWeekHours.toFixed(1).replace('.', ',')} h
              </span>
              <span className="text-slate-400">
                {' '}
                · Soll: {currentUser.weeklyHours.toFixed(1).replace('.', ',')} h
              </span>
            </div>
            <span className="text-teal-300 font-semibold flex items-center gap-1">
              <Check className="w-3.5 h-3.5" /> synchronisiert
            </span>
          </div>
        </div>
      )}

      {/* VIEW 2: MONAT (Screen 08) */}
      {segment === 'monat' && (
        <div className="space-y-3">
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <button
                onClick={() => setMonthIndex(0)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  monthIndex === 0
                    ? 'bg-[#0B2239] text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                Januar 2027
              </button>
              <button
                onClick={() => setMonthIndex(1)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  monthIndex === 1
                    ? 'bg-[#0B2239] text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                Februar 2027 (Vorschau)
              </button>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 text-center text-[10px] font-bold text-slate-400 mb-1.5">
              {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((w) => (
                <div key={w}>{w}</div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1">
              {monthCells.map((cell, idx) => {
                if (!cell) return <div key={`empty-${idx}`} className="h-12" />;
                const code = getShiftForDate(currentUser.id, cell.iso);
                const meta = code ? SHIFT_META[code] : null;
                const isHoliday = cell.iso === '2027-01-01';
                const isToday = cell.iso === '2027-01-13';

                return (
                  <button
                    key={cell.iso}
                    onClick={() => onOpenShiftDetail(cell.iso)}
                    className={`h-12 rounded-xl border flex flex-col items-center justify-center p-0.5 transition ${
                      isToday
                        ? 'border-[#0D9488] bg-teal-50/70'
                        : 'border-slate-100 hover:border-slate-300 bg-slate-50/40'
                    }`}
                  >
                    <span className="text-[10px] font-semibold text-slate-600">
                      {cell.day}
                      {isHoliday ? '*' : ''}
                    </span>
                    {meta ? (
                      <span
                        className={`mt-0.5 px-1.5 py-0.2 rounded text-[9px] font-extrabold ${meta.badgeBg}`}
                      >
                        {meta.code === 'KRANK' ? 'Abw' : meta.code}
                      </span>
                    ) : (
                      <span className="mt-0.5 text-[9px] text-slate-300">·</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 text-[10px] text-slate-400 flex items-center justify-between">
              <span>* 01.01. Feiertag (Neujahr)</span>
              <span>Tippen für Dienstdetails & Begründung</span>
            </div>
          </div>

          {/* Monthly Balance Card */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 grid grid-cols-4 gap-2 text-center">
            <div>
              <div className="text-base font-extrabold text-[#0B2239]">
                {monthStats.shifts}
              </div>
              <div className="text-[10px] text-slate-500">Dienste</div>
            </div>
            <div>
              <div className="text-base font-extrabold text-purple-700">
                {monthStats.weekends}
              </div>
              <div className="text-[10px] text-slate-500">Wochenenden</div>
            </div>
            <div>
              <div className="text-base font-extrabold text-teal-700">4/5</div>
              <div className="text-[10px] text-slate-500">Wünsche</div>
            </div>
            <div>
              <div className="text-base font-extrabold text-emerald-700">
                {monthStats.vacationDays} T.
              </div>
              <div className="text-[10px] text-slate-500">Urlaub</div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: TEAM ROSTER (Strict Privacy M5-R02: Sick = neutral "abwesend") */}
      {segment === 'team' && (
        <div className="space-y-3">
          <div className="bg-white rounded-2xl p-3 border border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">
              Besetzung Station 4B
            </span>
            <select
              value={teamDate}
              onChange={(e) => setTeamDate(e.target.value)}
              className="text-xs font-semibold bg-slate-100 px-2.5 py-1.5 rounded-xl border border-slate-200"
            >
              {[
                '2027-01-13',
                '2027-01-14',
                '2027-01-15',
                '2027-01-16',
                '2027-01-17'
              ].map((d) => (
                <option key={d} value={d}>
                  {formatDateDE(d)}2027
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white rounded-2xl divide-y divide-slate-100 border border-slate-200 overflow-hidden">
            {sharedState.employees.map((emp) => {
              const code = getShiftForDate(emp.id, teamDate);
              const isSick = code === 'KRANK';
              const meta = code && !isSick ? SHIFT_META[code] : null;
              return (
                <div
                  key={emp.id}
                  className="p-3.5 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center">
                      {emp.initials}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {emp.name}{' '}
                        {emp.id === currentUser.id && (
                          <span className="text-teal-600">(Du)</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {emp.qualification}
                      </div>
                    </div>
                  </div>

                  {isSick ? (
                    <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-600">
                      abwesend
                    </span>
                  ) : meta ? (
                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${meta.badgeBg}`}
                    >
                      {meta.code} · {meta.label}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">Frei</span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="bg-slate-100 rounded-xl p-3 text-[11px] text-slate-600 flex items-start gap-2">
            <Shield className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
            <span>
              Datenschutz (M5-R02): Abwesenheiten von Kolleginnen und Kollegen werden ausschließlich neutral als „abwesend“ angezeigt.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SCREEN 09: DIENSTDETAILS (SHIFT DETAIL MODAL/VIEW)
// ============================================================================
function ShiftDetailScreen({
  isoDate,
  currentUser,
  sharedState,
  getShiftForDate,
  onBack,
  onRequestSwap,
  onReportSick
}) {
  const code = getShiftForDate(currentUser.id, isoDate);
  const meta = code ? SHIFT_META[code] : null;

  const wishOnDay = (sharedState.wishes || []).find(
    (w) => w.employeeId === currentUser.id && w.date === isoDate
  );

  // Colleagues working same day
  const colleaguesOnDay = sharedState.employees.filter(
    (e) =>
      e.id !== currentUser.id &&
      ['F', 'S', 'N', 'FB'].includes(getShiftForDate(e.id, isoDate))
  );

  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D9488]"
      >
        <ChevronLeft className="w-4 h-4" /> Zurück
      </button>

      {/* Hero Shift Banner */}
      <div className="bg-[#0B2239] text-white rounded-2xl p-5 shadow-md">
        <div className="text-xs text-teal-300 font-semibold">
          {formatFullDateDE(isoDate)} · Station 4B Kardiologie
        </div>
        <div className="flex items-center gap-3.5 mt-3">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center font-extrabold text-xl ${
              meta ? meta.solidBg : 'bg-slate-700 text-slate-200'
            }`}
          >
            {meta ? (meta.code === 'KRANK' ? 'Abw' : meta.code) : 'Frei'}
          </div>
          <div>
            <h1 className="text-xl font-bold">
              {meta ? meta.label : 'Dienstfrei'}
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              {meta
                ? `${meta.time} · Netto ${meta.hours
                    .toFixed(1)
                    .replace('.', ',')} h (${meta.breakMin} Min. Pause)`
                : 'Geplanter freier Tag'}
            </p>
          </div>
        </div>
      </div>

      {/* Wish fulfillment status if applicable (M3-R01) */}
      {wishOnDay && (
        <div
          className={`rounded-2xl p-3.5 border text-xs ${
            wishOnDay.status === 'erfüllt'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="font-bold">
            Wunschstatus: {wishOnDay.type} ({wishOnDay.status})
          </div>
          <div className="mt-1 opacity-90">{wishOnDay.reason}</div>
        </div>
      )}

      {/* Shift Details Card */}
      {meta && code !== 'KRANK' && (
        <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">Übergabe & Bereich</span>
            <span className="font-semibold text-slate-800">
              Stützpunkt 4B · Zimmer 401–418
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Ruhezeit davor / danach</span>
            <span className="font-semibold text-emerald-700">
              ✓ 15,5 h davor · 15,5 h danach
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Team im Dienst</span>
            <span className="font-semibold text-slate-800">
              {colleaguesOnDay.map((c) => c.name.split(' ')[0]).join(', ') ||
                'Besetzung komplett'}
            </span>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      {meta && ['F', 'S', 'N'].includes(code) && (
        <div className="space-y-2.5 pt-2">
          <button
            onClick={onRequestSwap}
            className="w-full bg-[#0D9488] hover:bg-teal-700 text-white font-semibold py-3.5 rounded-xl text-sm shadow-sm transition flex items-center justify-center gap-2"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>Tausch anfragen</span>
          </button>
          <button
            onClick={onReportSick}
            className="w-full bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-semibold py-3 rounded-xl text-sm transition flex items-center justify-center gap-2"
          >
            <Stethoscope className="w-4 h-4" />
            <span>Abwesenheit / Krankmeldung melden</span>
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SUB-FLOW A: PRÄFERENZEN & WUNSCHFREI (SCREENS 11, 12, 13, 14, 15)
// ============================================================================
function WishesAndPreferencesScreen({
  currentUser,
  sharedState,
  mutateSharedState,
  onBack,
  showToast
}) {
  const [subTab, setSubTab] = useState('monthly'); // 'monthly' | 'shifts' | 'availability'

  // Monthly wishes state
  const [selectedWishDate, setSelectedWishDate] = useState('2027-02-15');
  const [wishType, setWishType] = useState('Wunschfrei');
  const [wishPriority, setWishPriority] = useState('normal');
  const [wishNote, setWishNote] = useState('');

  const userWishes = useMemo(
    () =>
      (sharedState.wishes || []).filter((w) => w.employeeId === currentUser.id),
    [sharedState.wishes, currentUser.id]
  );

  const febStrongWishesCount = useMemo(
    () =>
      userWishes.filter(
        (w) => w.date.startsWith('2027-02') && w.priority === 'stark'
      ).length,
    [userWishes]
  );

  const handleAddWish = async () => {
    if (wishPriority === 'stark' && febStrongWishesCount >= 3) {
      showToast('Maximal 3 starke Wünsche pro Monat möglich.', 'warning');
      return;
    }

    const newWish = {
      id: `wish-${Date.now()}`,
      employeeId: currentUser.id,
      date: selectedWishDate,
      type: wishType,
      priority: wishPriority,
      note: wishNote.trim() || 'Persönlicher Wunsch',
      status: 'eingereicht',
      reason: 'Synchronisiert mit Stationsleitung (M3)'
    };

    await mutateSharedState((state) => {
      state.wishes = [newWish, ...(state.wishes || [])];
      state.audit_log = [
        {
          id: `aud-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor: currentUser.name,
          action: `Dienstwunsch (${wishType}, ${wishPriority}) für ${formatFullDateDE(
            selectedWishDate
          )} eingereicht`
        },
        ...(state.audit_log || [])
      ];
      return state;
    });

    setWishNote('');
    showToast('Wunsch gespeichert & an Dienstplanung übermittelt');
  };

  // General Shift Preferences State
  const existingPref = sharedState.preferences?.[currentUser.id] || {
    earlyRating: 'gern',
    lateRating: 'neutral',
    nightRating: 'ungern',
    preferredWeekdays: ['Mo', 'Di', 'Mi', 'Do'],
    maxConsecutiveShifts: 5,
    minDaysOffAfterNight: 2,
    earlyBeforeFreeWeekend: true
  };

  const [prefForm, setPrefForm] = useState(existingPref);
  const [shiftFocus, setShiftFocus] = useState('Früh');
  const [standby, setStandby] = useState(currentUser.standbyEnabled);
  const [collabPref, setCollabPref] = useState(
    currentUser.confidentialColleaguePref || ''
  );

  const handleSavePreferences = async () => {
    await mutateSharedState((state) => {
      state.preferences = {
        ...(state.preferences || {}),
        [currentUser.id]: prefForm
      };
      const emp = state.employees.find((e) => e.id === currentUser.id);
      if (emp) {
        emp.standbyEnabled = standby;
        emp.confidentialColleaguePref = collabPref;
      }
      return state;
    });
    showToast('Präferenzen gespeichert');
  };

  const febCells = useMemo(() => getMonthDaysGrid(2027, 1), []);

  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D9488]"
      >
        <ChevronLeft className="w-4 h-4" /> Zurück
      </button>

      <div>
        <h1 className="text-xl font-bold text-[#0B2239]">
          Präferenzen & Wunschfrei
        </h1>
        <p className="text-xs text-slate-500">
          Fließt direkt in den Planungsvorschlag (M2/M3) ein
        </p>
      </div>

      {/* 3 Sub-Tabs */}
      <div className="bg-slate-200/80 p-1 rounded-2xl grid grid-cols-3 gap-1">
        {[
          { id: 'monthly', label: 'Wünsche Feb' },
          { id: 'shifts', label: 'Schichtwünsche' },
          { id: 'availability', label: 'Verfügbarkeit' }
        ].map((tb) => (
          <button
            key={tb.id}
            onClick={() => setSubTab(tb.id)}
            className={`py-2 rounded-xl text-[11px] font-bold transition ${
              subTab === tb.id
                ? 'bg-white text-[#0B2239] shadow-xs'
                : 'text-slate-600'
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {/* TAB 1: WÜNSCHE FEBRUAR / MÄRZ (Screen 15) */}
      {subTab === 'monthly' && (
        <div className="space-y-3.5">
          {/* Deadline & Strong Wishes Counter Banner */}
          <div className="bg-[#0B2239] text-white rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-teal-300 font-semibold">
                Wunschfrist endet in 9 Tagen
              </span>
              <span className="text-slate-300">22.01.2027</span>
            </div>
            <div className="mt-2.5 flex items-center justify-between">
              <span className="text-xs font-medium">
                Starke Wünsche: {febStrongWishesCount} von 3 genutzt
              </span>
              <div className="flex gap-1.5">
                {[1, 2, 3].map((n) => (
                  <span
                    key={n}
                    className={`w-6 h-2 rounded-full ${
                      n <= febStrongWishesCount
                        ? 'bg-[#0D9488]'
                        : 'bg-white/20'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Interactive February Calendar Picker */}
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200">
            <div className="text-xs font-bold text-slate-800 mb-2">
              Februar 2027 · Datum antippen
            </div>
            <div className="grid grid-cols-7 text-center text-[10px] font-bold text-slate-400 mb-1">
              {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {febCells.map((cell, idx) => {
                if (!cell) return <div key={`e-${idx}`} className="h-9" />;
                const hasWish = userWishes.find((w) => w.date === cell.iso);
                const selected = selectedWishDate === cell.iso;
                return (
                  <button
                    key={cell.iso}
                    onClick={() => setSelectedWishDate(cell.iso)}
                    className={`h-9 rounded-xl text-xs font-bold flex flex-col items-center justify-center relative transition ${
                      selected
                        ? 'bg-[#0D9488] text-white shadow-xs'
                        : hasWish
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{cell.day}</span>
                    {hasWish && !selected && (
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Add Wish Form */}
            <div className="mt-4 pt-3 border-t border-slate-100 space-y-2.5">
              <div className="text-xs font-bold text-slate-800">
                Wunsch für {formatFullDateDE(selectedWishDate)}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {[
                  'Wunschfrei',
                  'Wunsch Frühdienst',
                  'Wunsch Spätdienst',
                  'Keine Nacht'
                ].map((wt) => (
                  <button
                    key={wt}
                    onClick={() => setWishType(wt)}
                    className={`py-2 px-2.5 rounded-xl text-[11px] font-semibold border text-left transition ${
                      wishType === wt
                        ? 'border-[#0D9488] bg-teal-50 text-teal-900'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {wt}
                  </button>
                ))}
              </div>

              {/* Priority Toggle */}
              <div className="flex items-center justify-between bg-slate-50 p-2 rounded-xl">
                <span className="text-xs font-medium text-slate-700">
                  Priorität
                </span>
                <div className="flex gap-1.5">
                  {['normal', 'stark'].map((prio) => (
                    <button
                      key={prio}
                      onClick={() => setWishPriority(prio)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold capitalize transition ${
                        wishPriority === prio
                          ? 'bg-[#0B2239] text-white'
                          : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      {prio}
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                value={wishNote}
                onChange={(e) => setWishNote(e.target.value)}
                placeholder="Optionaler Hinweis (z. B. Familienfeier – keine Gesundheitsdaten)"
                className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-hidden focus:border-[#0D9488]"
              />

              <button
                onClick={handleAddWish}
                className="w-full bg-[#0D9488] hover:bg-teal-700 text-white font-semibold py-3 rounded-xl text-xs shadow-xs transition"
              >
                Wunsch speichern
              </button>
            </div>
          </div>

          {/* Existing Wishes & Transparent Feedback (M3-R01) */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-700 px-1">
              Meine eingereichten & ausgewerteten Wünsche
            </div>
            {userWishes.map((w) => (
              <div
                key={w.id}
                className="bg-white rounded-2xl p-3.5 border border-slate-200 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">
                    {formatDateDE(w.date)}2027 · {w.type}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      w.status === 'erfüllt'
                        ? 'bg-emerald-100 text-emerald-800'
                        : w.status === 'nicht erfüllt'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-teal-100 text-teal-800'
                    }`}
                  >
                    {w.status} · {w.priority}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">{w.reason}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: SCHICHTWÜNSCHE (Screens 11–13) */}
      {subTab === 'shifts' && (
        <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-4">
          {/* Shift Sub-Tabs */}
          <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl">
            {['Früh', 'Spät', 'Nacht'].map((s) => (
              <button
                key={s}
                onClick={() => setShiftFocus(s)}
                className={`py-1.5 rounded-lg text-xs font-bold ${
                  shiftFocus === s
                    ? 'bg-white text-[#0B2239] shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <div>
            <div className="text-xs font-bold text-slate-800 mb-2">
              Bewertung für {shiftFocus}dienst
            </div>
            <div className="grid grid-cols-3 gap-2">
              {['gern', 'neutral', 'ungern'].map((rating) => {
                const key =
                  shiftFocus === 'Früh'
                    ? 'earlyRating'
                    : shiftFocus === 'Spät'
                    ? 'lateRating'
                    : 'nightRating';
                const active = prefForm[key] === rating;
                return (
                  <button
                    key={rating}
                    onClick={() =>
                      setPrefForm((p) => ({ ...p, [key]: rating }))
                    }
                    className={`py-2.5 rounded-xl text-xs font-bold capitalize border transition ${
                      active
                        ? 'bg-[#0D9488] text-white border-[#0D9488]'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {rating}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preferred Weekdays */}
          <div>
            <div className="text-xs font-bold text-slate-800 mb-2">
              Bevorzugte Wochentage
            </div>
            <div className="grid grid-cols-7 gap-1">
              {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((wd) => {
                const active = prefForm.preferredWeekdays.includes(wd);
                return (
                  <button
                    key={wd}
                    onClick={() =>
                      setPrefForm((p) => ({
                        ...p,
                        preferredWeekdays: active
                          ? p.preferredWeekdays.filter((x) => x !== wd)
                          : [...p.preferredWeekdays, wd]
                      }))
                    }
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      active
                        ? 'bg-[#0B2239] text-white border-[#0B2239]'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {wd}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Consecutive Shifts Slider */}
          <div>
            <div className="flex justify-between text-xs font-bold text-slate-800 mb-1">
              <span>Max. Dienste in Folge</span>
              <span className="text-[#0D9488]">
                {prefForm.maxConsecutiveShifts} Tage
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={6}
              value={prefForm.maxConsecutiveShifts}
              onChange={(e) =>
                setPrefForm((p) => ({
                  ...p,
                  maxConsecutiveShifts: Number(e.target.value)
                }))
              }
              className="w-full accent-[#0D9488]"
            />
          </div>

          {/* Toggles */}
          <div className="space-y-2.5 pt-1">
            <label className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>Mind. 2 freie Tage nach Nachtblock</span>
              <input
                type="checkbox"
                checked={prefForm.minDaysOffAfterNight >= 2}
                onChange={(e) =>
                  setPrefForm((p) => ({
                    ...p,
                    minDaysOffAfterNight: e.target.checked ? 2 : 1
                  }))
                }
                className="w-4 h-4 accent-[#0D9488]"
              />
            </label>
            <label className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>Frühdienst vor freiem Wochenende</span>
              <input
                type="checkbox"
                checked={prefForm.earlyBeforeFreeWeekend}
                onChange={(e) =>
                  setPrefForm((p) => ({
                    ...p,
                    earlyBeforeFreeWeekend: e.target.checked
                  }))
                }
                className="w-4 h-4 accent-[#0D9488]"
              />
            </label>
          </div>

          <button
            onClick={handleSavePreferences}
            className="w-full bg-[#0D9488] hover:bg-teal-700 text-white font-semibold py-3 rounded-xl text-xs shadow-sm transition"
          >
            Speichern
          </button>
        </div>
      )}

      {/* TAB 3: VERFÜGBARKEITEN & VERTRAULICHE ZUSAMMENARBEIT (Screen 14) */}
      {subTab === 'availability' && (
        <div className="space-y-3">
          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-900">
                  Einspringbereitschaft
                </div>
                <div className="text-[11px] text-slate-500">
                  Bei Deaktivierung werden Anfragen pausiert (ohne Nachteil)
                </div>
              </div>
              <button
                onClick={() => setStandby(!standby)}
                className={`w-12 h-7 rounded-full p-1 transition ${
                  standby ? 'bg-[#0D9488]' : 'bg-slate-300'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    standby ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Lock className="w-3.5 h-3.5 text-[#0D9488]" />
              <span>Zusammenarbeit (vertraulich)</span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Nur für Sie sichtbar. Keine Rolle sieht Namen (M3-R07). Fließt ausschließlich anonymisiert als Optimierungsgewicht ein.
            </p>
            <input
              type="text"
              value={collabPref}
              onChange={(e) => setCollabPref(e.target.value)}
              placeholder="Optionaler Hinweis zur Zusammenarbeit"
              className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2.5"
            />
            <button
              onClick={handleSavePreferences}
              className="w-full bg-[#0D9488] text-white font-semibold py-3 rounded-xl text-xs"
            >
              Speichern
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SUB-FLOW B: URLAUBSANTRAG (SCREENS 16, 17, 18, 19)
// ============================================================================
function VacationScreen({
  currentUser,
  sharedState,
  mutateSharedState,
  onBack,
  showToast
}) {
  const [subTab, setSubTab] = useState('new'); // 'new' | 'station' | 'status'
  const [startDate, setStartDate] = useState('2027-07-19');
  const [endDate, setEndDate] = useState('2027-07-30');
  const [note, setNote] = useState('');

  const availableDays =
    currentUser.vacationEntitlement -
    currentUser.vacationTaken -
    currentUser.vacationPlanned;

  const workingDays = useMemo(
    () => countWorkingDaysBetween(startDate, endDate),
    [startDate, endDate]
  );

  const isHighDemandPeriod =
    startDate >= '2027-07-29' || endDate >= '2027-08-01';

  const handleSubmitVacation = async () => {
    if (workingDays <= 0) {
      showToast('Bitte gültigen Zeitraum wählen.', 'warning');
      return;
    }
    if (workingDays > availableDays) {
      showToast('Nicht genügend Resturlaub verfügbar.', 'warning');
      return;
    }

    const newReq = {
      id: `vac-${Date.now()}`,
      employeeId: currentUser.id,
      startDate,
      endDate,
      workingDays,
      note: note.trim(),
      status: 'eingereicht',
      submittedAt: '13.01.2027 · 07:42',
      decisionNote: 'Wartet auf Prüfung durch Stationsleitung (M7).',
      timeline: [
        { step: 'Eingereicht', date: '13.01.2027', done: true },
        { step: 'Besetzung automatisch geprüft', date: '13.01.2027', done: true },
        { step: 'Entscheidung Stationsleitung', date: 'offen', done: false },
        { step: 'Ergebnis', date: 'offen', done: false }
      ]
    };

    await mutateSharedState((state) => {
      state.vacation_requests = [newReq, ...(state.vacation_requests || [])];
      const emp = state.employees.find((e) => e.id === currentUser.id);
      if (emp) {
        emp.vacationPlanned += workingDays;
      }
      state.audit_log = [
        {
          id: `aud-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor: currentUser.name,
          action: `Urlaubsantrag (${formatFullDateDE(
            startDate
          )}–${formatFullDateDE(endDate)}, ${workingDays} T.) eingereicht`
        },
        ...(state.audit_log || [])
      ];
      return state;
    });

    showToast('Urlaubsantrag an Stationsleitung gesendet');
    setSubTab('status');
  };

  const handleWithdrawVacation = async (reqId, days) => {
    await mutateSharedState((state) => {
      const req = (state.vacation_requests || []).find((r) => r.id === reqId);
      if (req) req.status = 'zurückgezogen';
      const emp = state.employees.find((e) => e.id === currentUser.id);
      if (emp) emp.vacationPlanned = Math.max(0, emp.vacationPlanned - days);
      return state;
    });
    showToast('Urlaubsantrag zurückgezogen');
  };

  const userVacations = useMemo(
    () =>
      (sharedState.vacation_requests || []).filter(
        (v) => v.employeeId === currentUser.id
      ),
    [sharedState.vacation_requests, currentUser.id]
  );

  // July 2027 Calendar Cells
  const julyCells = useMemo(() => getMonthDaysGrid(2027, 6), []);

  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D9488]"
      >
        <ChevronLeft className="w-4 h-4" /> Zurück
      </button>

      <div>
        <h1 className="text-xl font-bold text-[#0B2239]">Urlaubsantrag</h1>
        <p className="text-xs text-slate-500">Station 4B Kardiologie</p>
      </div>

      {/* Top Account Card */}
      <div className="bg-[#0B2239] text-white rounded-2xl p-4 grid grid-cols-4 gap-2 text-center shadow-sm">
        <div>
          <div className="text-base font-extrabold">
            {currentUser.vacationEntitlement}
          </div>
          <div className="text-[10px] text-slate-300">Anspruch</div>
        </div>
        <div>
          <div className="text-base font-extrabold">
            {currentUser.vacationTaken}
          </div>
          <div className="text-[10px] text-slate-300">genommen</div>
        </div>
        <div>
          <div className="text-base font-extrabold text-amber-300">
            {currentUser.vacationPlanned}
          </div>
          <div className="text-[10px] text-slate-300">geplant</div>
        </div>
        <div>
          <div className="text-base font-extrabold text-teal-300">
            {availableDays}
          </div>
          <div className="text-[10px] text-slate-300">verfügbar</div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="bg-slate-200/80 p-1 rounded-2xl grid grid-cols-3 gap-1">
        {[
          { id: 'new', label: 'Neuer Antrag' },
          { id: 'station', label: 'Station (anonym)' },
          { id: 'status', label: `Anträge (${userVacations.length})` }
        ].map((tb) => (
          <button
            key={tb.id}
            onClick={() => setSubTab(tb.id)}
            className={`py-2 rounded-xl text-[11px] font-bold transition ${
              subTab === tb.id
                ? 'bg-white text-[#0B2239] shadow-xs'
                : 'text-slate-600'
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: NEUER ANTRAG (Screen 16) */}
      {subTab === 'new' && (
        <div className="space-y-3.5">
          {/* Interactive July 2027 Demand Calendar */}
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-800">
                Juli 2027 · Auslastungsvorschau
              </span>
              <div className="flex items-center gap-2 text-[10px]">
                <span className="flex items-center gap-1 text-emerald-700">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" /> gute Chancen
                </span>
                <span className="flex items-center gap-1 text-amber-700">
                  <span className="w-2 h-2 rounded-full bg-amber-500" /> hohe Nachfrage
                </span>
              </div>
            </div>

            <div className="grid grid-cols-7 text-center text-[10px] font-bold text-slate-400 mb-1">
              {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {julyCells.map((cell, idx) => {
                if (!cell) return <div key={`j-${idx}`} className="h-9" />;
                const inRange =
                  cell.iso >= startDate && cell.iso <= endDate;
                const highDemand = cell.day >= 29;
                return (
                  <button
                    key={cell.iso}
                    onClick={() => {
                      if (cell.iso < startDate || startDate !== endDate) {
                        setStartDate(cell.iso);
                        setEndDate(cell.iso);
                      } else {
                        setEndDate(cell.iso);
                      }
                    }}
                    className={`h-9 rounded-xl text-xs font-bold flex flex-col items-center justify-center transition ${
                      inRange
                        ? 'bg-[#0D9488] text-white'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{cell.day}</span>
                    {!inRange && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          highDemand ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Date Inputs */}
            <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-100">
              <div>
                <label className="text-[10px] font-bold text-slate-500">
                  Von
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full mt-0.5 text-xs font-semibold border border-slate-200 rounded-xl px-2.5 py-2"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500">
                  Bis
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full mt-0.5 text-xs font-semibold border border-slate-200 rounded-xl px-2.5 py-2"
                />
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-xs bg-slate-50 px-3 py-2 rounded-xl">
              <span className="text-slate-600">Berechnete Urlaubstage:</span>
              <span className="font-extrabold text-[#0B2239]">
                {workingDays} Arbeitstage
              </span>
            </div>
          </div>

          {/* Smart Recommendation Box */}
          <div className="bg-teal-50 border border-teal-200 rounded-2xl p-3.5 text-xs text-teal-950 space-y-2">
            <div className="font-bold flex items-center gap-1.5 text-teal-900">
              <Sparkles className="w-4 h-4 text-[#0D9488]" />
              <span>Empfehlung zur Besetzung</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              Ab 29.07. ist die Nachfrage hoch (Ferienbeginn). Der Zeitraum{' '}
              <strong>19.–30.07.2027</strong> hat derzeit bessere Chancen und wahrt die Praxisanleitungs-Quote.
            </p>
            {isHighDemandPeriod && (
              <button
                onClick={() => {
                  setStartDate('2027-07-19');
                  setEndDate('2027-07-30');
                }}
                className="text-[11px] font-bold text-[#0D9488] underline"
              >
                Empfohlenen Zeitraum 19.–30.07. übernehmen
              </button>
            )}
          </div>

          <button
            onClick={handleSubmitVacation}
            className="w-full bg-[#0D9488] hover:bg-teal-700 text-white font-semibold py-3.5 rounded-xl text-sm shadow-sm transition"
          >
            Antrag senden
          </button>
        </div>
      )}

      {/* SUB-TAB 2: STATION (ANONYM) (Screen 17) */}
      {subTab === 'station' && (
        <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
          <div className="text-xs font-bold text-slate-900">
            Urlaubsauslastung Sommer 2027 (anonym)
          </div>

          <div className="space-y-2.5">
            {[
              { kw: 'KW 27', absent: 1, max: 4 },
              { kw: 'KW 28', absent: 2, max: 4 },
              { kw: 'KW 29', absent: 2, max: 4 },
              { kw: 'KW 30', absent: 3, max: 4 },
              { kw: 'KW 31', absent: 4, max: 4 },
              { kw: 'KW 32', absent: 4, max: 4 },
              { kw: 'KW 33', absent: 3, max: 4 },
              { kw: 'KW 34', absent: 2, max: 4 }
            ].map((row) => {
              const full = row.absent >= row.max;
              return (
                <div key={row.kw} className="flex items-center gap-3 text-xs">
                  <span className="w-12 font-bold text-slate-700">
                    {row.kw}
                  </span>
                  <div className="flex-1 bg-slate-100 h-3 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        full
                          ? 'bg-rose-500'
                          : row.absent === 3
                          ? 'bg-amber-500'
                          : 'bg-[#0D9488]'
                      }`}
                      style={{ width: `${(row.absent / row.max) * 100}%` }}
                    />
                  </div>
                  <span className="w-16 text-right font-semibold text-slate-600">
                    {row.absent}/{row.max} abw.
                  </span>
                </div>
              );
            })}
          </div>

          <div className="bg-slate-50 rounded-xl p-3 text-[11px] text-slate-600 flex items-start gap-2 mt-2">
            <Shield className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
            <span>
              Du siehst nur die Auslastung – keine Namen und keine Abwesenheitsgründe deiner Kolleginnen und Kollegen.
            </span>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: MEINE ANTRÄGE / STATUS (Screens 18–19) */}
      {subTab === 'status' && (
        <div className="space-y-3">
          {userVacations.map((req) => (
            <div
              key={req.id}
              className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    {formatFullDateDE(req.startDate)} –{' '}
                    {formatFullDateDE(req.endDate)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {req.workingDays} Arbeitstage · Eingereicht {req.submittedAt}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                    req.status === 'genehmigt'
                      ? 'bg-emerald-100 text-emerald-800'
                      : req.status === 'zurückgezogen'
                      ? 'bg-slate-200 text-slate-600'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {req.status}
                </span>
              </div>

              {/* Timeline */}
              <div className="space-y-1.5 border-l-2 border-teal-200 pl-3 ml-1">
                {(req.timeline || []).map((tStep, i) => (
                  <div key={i} className="text-[11px] flex justify-between">
                    <span
                      className={
                        tStep.done
                          ? 'font-semibold text-slate-800'
                          : 'text-slate-400'
                      }
                    >
                      {tStep.done ? '✓ ' : '○ '}
                      {tStep.step}
                    </span>
                    <span className="text-slate-400">{tStep.date}</span>
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-xl">
                {req.decisionNote}
              </p>

              {req.status === 'eingereicht' && (
                <button
                  onClick={() =>
                    handleWithdrawVacation(req.id, req.workingDays)
                  }
                  className="w-full py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50"
                >
                  Antrag zurückziehen
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SUB-FLOW C: DIGITALE KRANKMELDUNG (SCREENS 31, 33, 34, 35)
// ============================================================================
function SickLeaveScreen({
  currentUser,
  sharedState,
  getShiftForDate,
  mutateSharedState,
  onBack,
  showToast
}) {
  const [step, setStep] = useState(1); // 1 = Form, 2 = Confirm Summary, 3 = Done
  const [startDate, setStartDate] = useState('2027-01-14');
  const [endDate, setEndDate] = useState('2027-01-15');
  const [unclearDuration, setUnclearDuration] = useState(false);
  const [workedToday, setWorkedToday] = useState(false);

  // Automatically determine affected shifts from nurse's schedule
  const affectedShifts = useMemo(() => {
    const res = [];
    const effectiveEnd = unclearDuration ? '2027-01-16' : endDate;
    const [sy, sm, sd] = startDate.split('-').map(Number);
    const [ey, em, ed] = effectiveEnd.split('-').map(Number);
    let cur = new Date(sy, sm - 1, sd);
    const end = new Date(ey, em - 1, ed);
    while (cur <= end) {
      const iso = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(cur.getDate()).padStart(2, '0')}`;
      const code = getShiftForDate(currentUser.id, iso);
      if (code && ['F', 'S', 'N', 'FB'].includes(code)) {
        res.push({ iso, code, meta: SHIFT_META[code] });
      }
      cur.setDate(cur.getDate() + 1);
    }
    return res;
  }, [startDate, endDate, unclearDuration, currentUser.id, getShiftForDate]);

  const handleConfirmSend = async () => {
    await mutateSharedState((state) => {
      // 1. Add absence record (zero medical details!)
      const newAbsence = {
        id: `abs-${Date.now()}`,
        employeeId: currentUser.id,
        startDate,
        endDate: unclearDuration ? 'offen (Dauer unklar)' : endDate,
        unclearDuration,
        workedToday,
        submittedAt: '13.01.2027 · 07:42',
        affectedShifts: affectedShifts.map((s) => `${s.iso} (${s.code})`),
        status: 'gemeldet'
      };
      state.absences = [newAbsence, ...(state.absences || [])];

      // 2. Mark affected shifts as 'KRANK' (neutral "abwesend") & create M6 replacement cases
      affectedShifts.forEach((s) => {
        if (s.iso.startsWith('2027-01')) {
          state.assignments_jan[currentUser.id][s.iso] = 'KRANK';
        } else if (s.iso.startsWith('2027-02')) {
          state.assignments_feb[currentUser.id][s.iso] = 'KRANK';
        }

        // Create replacement case in M6
        const repId = `rep-${Date.now()}-${s.code}`;
        state.replacement_cases = [
          {
            id: repId,
            date: s.iso,
            dayLabel: formatDateDE(s.iso),
            shiftCode: s.code,
            shiftLabel: s.meta.label,
            time: s.meta.time,
            station: 'Station 4B',
            requiredQual: currentUser.qualification,
            urgency: 'eilig',
            wave: 1,
            status: 'open',
            acceptedBy: null,
            declinedBy: [currentUser.id],
            reasonWhySelected:
              'Kurzfristige Ausfallkompensation · regelkonform für dich geprüft',
            complianceByEmployee: {
              'emp-mk': {
                eligible: true,
                restBefore: '16,0 h',
                restAfter: '16,0 h',
                consecutiveOk: true,
                hoursWarning: null
              },
              'emp-tb': {
                eligible: true,
                restBefore: '15,5 h',
                restAfter: '16,0 h',
                consecutiveOk: true,
                hoursWarning: null
              },
              'emp-ab': {
                eligible: false,
                reasonNotEligible: 'Eigene Abwesenheit gemeldet'
              }
            }
          },
          ...(state.replacement_cases || [])
        ];
      });

      // 3. Critical Notification for Stationsleitung (M8)
      state.notifications = [
        {
          id: `notif-${Date.now()}`,
          recipientId: 'stationsleitung',
          category: 'Anfragen',
          urgent: true,
          title: `Abwesenheitsmeldung Station 4B (${currentUser.name})`,
          body: `${affectedShifts.length} betroffene Dienste ab ${formatFullDateDE(
            startDate
          )} wurden automatisch in die Ersatzsuche (M6) übergeben.`,
          time: 'Gerade eben',
          read: false,
          requiresReadReceipt: true,
          readReceiptConfirmedAt: null,
          targetTab: 'swap'
        },
        ...(state.notifications || [])
      ];

      // 4. Audit log
      state.audit_log = [
        {
          id: `aud-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor: currentUser.name,
          action: `Digitale Krankmeldung ab ${formatFullDateDE(
            startDate
          )} gesendet (${affectedShifts.length} Dienste in M6 übergeben)`
        },
        ...(state.audit_log || [])
      ];

      return state;
    });

    setStep(3);
    showToast('Krankmeldung übermittelt & Ersatzsuche gestartet');
  };

  const myAbsences = useMemo(
    () =>
      (sharedState.absences || []).filter(
        (a) => a.employeeId === currentUser.id
      ),
    [sharedState.absences, currentUser.id]
  );

  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      {step < 3 && (
        <button
          onClick={step === 2 ? () => setStep(1) : onBack}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D9488]"
        >
          <ChevronLeft className="w-4 h-4" /> Zurück
        </button>
      )}

      {/* STEP 1: FORM (Screen 31) */}
      {step === 1 && (
        <div className="space-y-4">
          <div>
            <h1 className="text-xl font-bold text-[#0B2239]">
              Krankmeldung melden
            </h1>
            <p className="text-xs text-slate-500">
              Schnell, digital und ohne medizinische Angaben
            </p>
          </div>

          {/* Station Phone Notice Banner */}
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
            <Phone className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              Meldeweg Station 4B: zusätzlich bis 06:00 telefonisch melden (Beispiel). Nachweis nach Vorgaben der Einrichtung.
            </span>
          </div>

          {/* Date Selection Card */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
            <div>
              <label className="text-xs font-bold text-slate-700">
                Abwesend ab
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full mt-1 text-xs font-semibold border border-slate-200 rounded-xl px-3 py-2.5"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 bg-slate-50 p-2.5 rounded-xl">
              <input
                type="checkbox"
                checked={workedToday}
                onChange={(e) => setWorkedToday(e.target.checked)}
                className="w-4 h-4 accent-[#0D9488]"
              />
              <span>Ich war heute bereits im Dienst (M5-R03)</span>
            </label>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">
                  Voraussichtlich bis
                </label>
                <button
                  onClick={() => setUnclearDuration(!unclearDuration)}
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition ${
                    unclearDuration
                      ? 'bg-[#0B2239] text-white border-[#0B2239]'
                      : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  Dauer noch unklar
                </button>
              </div>
              {!unclearDuration && (
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full text-xs font-semibold border border-slate-200 rounded-xl px-3 py-2.5"
                />
              )}
            </div>
          </div>

          {/* Affected Shifts */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2">
            <div className="text-xs font-bold text-slate-800">
              Betroffene Dienste ({affectedShifts.length})
            </div>
            {affectedShifts.length === 0 ? (
              <p className="text-xs text-slate-500">
                Keine geplanten Dienste im gewählten Zeitraum.
              </p>
            ) : (
              affectedShifts.map((s) => (
                <div
                  key={s.iso}
                  className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-xl text-xs"
                >
                  <span className="font-semibold text-slate-800">
                    {formatDateDE(s.iso)} · {s.meta.label}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded font-bold text-[10px] ${s.meta.badgeBg}`}
                  >
                    {s.code}
                  </span>
                </div>
              ))
            )}
          </div>

          {/* Strict Privacy Assurance (M5-R01) */}
          <div className="bg-teal-50 border border-teal-200 rounded-2xl p-3.5 text-[11px] text-teal-950 flex items-start gap-2.5">
            <Shield className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
            <span>
              <strong>Keine Diagnose, keine Symptome, kein medizinisches Detail.</strong>{' '}
              Kolleginnen und Kollegen sehen im Teamplan nur neutral „abwesend“.
            </span>
          </div>

          <button
            onClick={() => setStep(2)}
            className="w-full bg-[#0D9488] hover:bg-teal-700 text-white font-semibold py-3.5 rounded-xl text-sm shadow-sm transition"
          >
            Weiter zur Übersicht
          </button>

          {/* Past Sick Reports (M5-R04: cannot be deleted by nurse) */}
          {myAbsences.length > 0 && (
            <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2">
              <div className="text-xs font-bold text-slate-700">
                Eigene Meldungen (revisionssicher)
              </div>
              {myAbsences.map((ab) => (
                <div
                  key={ab.id}
                  className="text-xs bg-slate-50 p-2.5 rounded-xl flex justify-between"
                >
                  <span>
                    Ab {formatFullDateDE(ab.startDate)} · {ab.status}
                  </span>
                  <span className="text-slate-400">{ab.submittedAt}</span>
                </div>
              ))}
              <p className="text-[10px] text-slate-400">
                Hinweis (M5-R04): Gemeldete Abwesenheiten können nur durch die Stationsleitung korrigiert werden.
              </p>
            </div>
          )}
        </div>
      )}

      {/* STEP 2: CONFIRMATION SUMMARY (Screen 33) */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3">
            <h2 className="text-lg font-bold text-[#0B2239]">
              Krankmeldung senden?
            </h2>
            <div className="space-y-2 text-xs border-t border-b border-slate-100 py-3">
              <div className="flex justify-between">
                <span className="text-slate-500">Mitarbeitende</span>
                <span className="font-bold text-slate-800">
                  {currentUser.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Zeitraum</span>
                <span className="font-bold text-slate-800">
                  {formatFullDateDE(startDate)} –{' '}
                  {unclearDuration
                    ? 'Dauer noch unklar'
                    : formatFullDateDE(endDate)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Betroffene Dienste</span>
                <span className="font-bold text-slate-800">
                  {affectedShifts.length} Dienste
                </span>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Mit dem Absenden wird die Stationsleitung sofort benachrichtigt und die automatische Ersatzsuche (M6) für betroffene Dienste gestartet.
            </p>
          </div>

          <button
            onClick={handleConfirmSend}
            className="w-full bg-[#0D9488] hover:bg-teal-700 text-white font-semibold py-3.5 rounded-xl text-sm shadow-md transition"
          >
            Krankmeldung senden
          </button>
        </div>
      )}

      {/* STEP 3: DONE / GUTE BESSERUNG (Screen 34) */}
      {step === 3 && (
        <div className="space-y-4 pt-2">
          <div className="bg-[#0B2239] text-white rounded-3xl p-6 text-center shadow-lg">
            <div className="w-14 h-14 rounded-2xl bg-[#0D9488] flex items-center justify-center mx-auto mb-3">
              <Check className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-xl font-bold">
              Gute Besserung, {currentUser.name.split(' ')[0]}.
            </h2>
            <p className="text-xs text-slate-300 mt-1.5">
              Deine Abwesenheit wurde sicher verarbeitet.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2.5 text-xs">
            {[
              'Stationsleitung informiert (sofort)',
              'Betroffene Dienste als offen markiert',
              'Ersatzsuche (M6) automatisch gestartet',
              'Dein Status im Team: abwesend'
            ].map((item, idx) => (
              <div key={idx} className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
                <span className="font-semibold text-slate-800">{item}</span>
              </div>
            ))}
          </div>

          <button
            onClick={onBack}
            className="w-full bg-[#0D9488] text-white font-semibold py-3.5 rounded-xl text-sm shadow-sm"
          >
            Zur Startseite
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// TAB 3: TAUSCH — ERSATZANFRAGEN & DIENSTTAUSCH (SCREENS 20–25)
// ============================================================================
function SwapAndOpenShiftsScreen({
  initialSubTab,
  currentUser,
  sharedState,
  getShiftForDate,
  mutateSharedState,
  onOpenReplacement,
  showToast
}) {
  const [section, setSection] = useState(initialSubTab || 'replacements'); // 'replacements' | 'swaps'
  const [repFilter, setRepFilter] = useState('for_me'); // 'for_me' | 'all'

  // New Swap Form State
  const [mySwapDate, setMySwapDate] = useState('2027-01-14');
  const [partnerId, setPartnerId] = useState('');
  const [partnerDate, setPartnerDate] = useState('');
  const [swapNote, setSwapNote] = useState('');

  // Replacement cases
  const allOpenCases = useMemo(
    () =>
      (sharedState.replacement_cases || []).filter(
        (rc) => !(rc.declinedBy || []).includes(currentUser.id)
      ),
    [sharedState.replacement_cases, currentUser.id]
  );

  const displayedCases = useMemo(() => {
    if (repFilter === 'all') return allOpenCases;
    return allOpenCases.filter(
      (rc) => rc.complianceByEmployee?.[currentUser.id]?.eligible
    );
  }, [allOpenCases, repFilter, currentUser.id]);

  // Own upcoming shifts for swap
  const myUpcomingShifts = useMemo(() => {
    const dates = [
      '2027-01-14',
      '2027-01-15',
      '2027-01-18',
      '2027-01-19',
      '2027-01-20',
      '2027-01-22'
    ];
    return dates
      .map((d) => ({ iso: d, code: getShiftForDate(currentUser.id, d) }))
      .filter((x) => x.code && ['F', 'S', 'N'].includes(x.code));
  }, [currentUser.id, getShiftForDate]);

  // Rule-Compliant Swap Partners ONLY (M9-R01)
  const compliantPartners = useMemo(() => {
    const myShiftCode = getShiftForDate(currentUser.id, mySwapDate);
    if (!myShiftCode) return [];
    return sharedState.employees.filter((emp) => {
      if (emp.id === currentUser.id) return false;
      // Same qualification required
      if (emp.qualification !== currentUser.qualification) return false;
      const theirShiftOnSameDay = getShiftForDate(emp.id, mySwapDate);
      // Cannot swap identical shift or if sick
      if (theirShiftOnSameDay === 'KRANK') return false;
      if (theirShiftOnSameDay === myShiftCode) return false;
      // Check night restriction
      if (
        myShiftCode === 'N' &&
        (emp.restrictions || []).some((r) => r.includes('Keine Nacht'))
      ) {
        return false;
      }
      return true;
    });
  }, [currentUser, mySwapDate, getShiftForDate, sharedState.employees]);

  const handleSendSwapRequest = async () => {
    const partner = sharedState.employees.find((e) => e.id === partnerId);
    if (!partner) {
      showToast('Bitte Tauschpartner auswählen.', 'warning');
      return;
    }
    const myCode = getShiftForDate(currentUser.id, mySwapDate);
    const theirCode =
      getShiftForDate(partner.id, partnerDate || mySwapDate) || 'Frei';

    const newSwap = {
      id: `swap-${Date.now()}`,
      requesterId: currentUser.id,
      requesterName: currentUser.name,
      requesterShiftDate: mySwapDate,
      requesterShiftCode: myCode,
      targetId: partner.id,
      targetName: partner.name,
      targetShiftDate: partnerDate || mySwapDate,
      targetShiftCode: theirCode,
      status: 'pending_partner',
      createdAt: '13.01.2027 · 07:42',
      note:
        swapNote.trim() ||
        'Regelkonformer Tauschvorschlag (Ruhezeiten & Qualifikation geprüft).'
    };

    await mutateSharedState((state) => {
      state.swaps = [newSwap, ...(state.swaps || [])];
      state.notifications = [
        {
          id: `notif-${Date.now()}`,
          recipientId: partner.id,
          category: 'Anfragen',
          urgent: false,
          title: 'Neue Tauschanfrage eingegangen',
          body: `${currentUser.name} möchte am ${formatDateDE(
            mySwapDate
          )} (${myCode} ↔ ${theirCode}) tauschen.`,
          time: 'Gerade eben',
          read: false,
          requiresReadReceipt: false,
          readReceiptConfirmedAt: null,
          targetTab: 'swap'
        },
        ...(state.notifications || [])
      ];
      return state;
    });

    setSwapNote('');
    showToast(`Tauschanfrage an ${partner.name} gesendet`);
  };

  const handleRespondSwap = async (swapObj, accept) => {
    await mutateSharedState((state) => {
      const targetSwap = (state.swaps || []).find((s) => s.id === swapObj.id);
      if (!targetSwap) return state;

      if (!accept) {
        targetSwap.status = 'declined';
        return state;
      }

      // Partner accepted -> send to Stationsleitung (or auto-approve if Station 4B self-org is active)
      targetSwap.status = 'pending_lead';

      // Notify requester & Stationsleitung
      state.notifications = [
        {
          id: `notif-${Date.now()}`,
          recipientId: swapObj.requesterId,
          category: 'Anfragen',
          urgent: false,
          title: 'Tauschpartner hat zugestimmt',
          body: `${currentUser.name} hat deinem Tausch für ${formatDateDE(
            swapObj.requesterShiftDate
          )} zugestimmt. Wartet auf Freigabe der Stationsleitung.`,
          time: 'Gerade eben',
          read: false,
          requiresReadReceipt: false,
          readReceiptConfirmedAt: null,
          targetTab: 'swap'
        },
        ...(state.notifications || [])
      ];
      return state;
    });

    showToast(
      accept
        ? 'Tausch angenommen · Zur Freigabe an Stationsleitung gesendet'
        : 'Tauschanfrage abgelehnt'
    );
  };

  const myRelatedSwaps = useMemo(
    () =>
      (sharedState.swaps || []).filter(
        (s) => s.targetId === currentUser.id || s.requesterId === currentUser.id
      ),
    [sharedState.swaps, currentUser.id]
  );

  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      <div>
        <h1 className="text-xl font-bold text-[#0B2239]">
          Tausch & Offene Dienste
        </h1>
        <p className="text-xs text-slate-500">
          Regelgeprüft · Freiwillig · Transparent
        </p>
      </div>

      {/* Segmented Control */}
      <div className="bg-slate-200/80 p-1 rounded-2xl grid grid-cols-2 gap-1">
        <button
          onClick={() => setSection('replacements')}
          className={`py-2 rounded-xl text-xs font-bold transition ${
            section === 'replacements'
              ? 'bg-white text-[#0B2239] shadow-xs'
              : 'text-slate-600'
          }`}
        >
          Ersatzanfragen ({allOpenCases.length})
        </button>
        <button
          onClick={() => setSection('swaps')}
          className={`py-2 rounded-xl text-xs font-bold transition ${
            section === 'swaps'
              ? 'bg-white text-[#0B2239] shadow-xs'
              : 'text-slate-600'
          }`}
        >
          Diensttausch ({myRelatedSwaps.length})
        </button>
      </div>

      {/* SECTION 1: ERSATZANFRAGEN (Screens 20–23) */}
      {section === 'replacements' && (
        <div className="space-y-3">
          <div className="flex gap-2">
            {[
              { id: 'for_me', label: 'Für mich' },
              { id: 'all', label: 'Alle offenen' }
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setRepFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  repFilter === f.id
                    ? 'bg-[#0B2239] text-white border-[#0B2239]'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {displayedCases.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 border border-slate-200 text-center text-xs text-slate-500">
              Aktuell keine weiteren passenden Ersatzanfragen.
            </div>
          ) : (
            displayedCases.map((rc) => {
              const comp = rc.complianceByEmployee?.[currentUser.id];
              const eligible = comp?.eligible;
              const isAcceptedByMe = rc.acceptedBy === currentUser.id;
              const meta = SHIFT_META[rc.shiftCode] || SHIFT_META.S;

              return (
                <button
                  key={rc.id}
                  onClick={() => onOpenReplacement(rc.id)}
                  className="w-full text-left bg-white rounded-2xl p-4 border border-slate-200 hover:border-[#0D9488] shadow-xs space-y-2.5 transition"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border ${meta.badgeBg}`}
                    >
                      {rc.shiftCode} · {rc.shiftLabel}
                    </span>

                    {isAcceptedByMe ? (
                      <span className="text-[11px] font-bold bg-teal-100 text-teal-800 px-2.5 py-0.5 rounded-full">
                        ✓ Zusage gesendet
                      </span>
                    ) : eligible ? (
                      <span className="text-[11px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                        ✓ für dich geprüft
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold bg-slate-100 text-slate-500 px-2.5 py-0.5 rounded-full">
                        nicht möglich
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="font-bold text-sm text-slate-900">
                      {rc.dayLabel} · {rc.time} · {rc.station}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {eligible
                        ? 'Alle gesetzlichen & tariflichen Ruhezeiten eingehalten'
                        : comp?.reasonNotEligible ||
                          'Ruhezeit oder Qualifikation nicht erfüllt'}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}

      {/* SECTION 2: DIENSTTAUSCH (Screens 24–25) */}
      {section === 'swaps' && (
        <div className="space-y-4">
          {/* Incoming / Active Swap Requests */}
          {myRelatedSwaps.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-slate-700 px-1">
                Laufende Tauschanfragen
              </div>
              {myRelatedSwaps.map((sw) => {
                const isIncoming =
                  sw.targetId === currentUser.id &&
                  sw.status === 'pending_partner';
                return (
                  <div
                    key={sw.id}
                    className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">
                        {sw.requesterName} ↔ {sw.targetName}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          sw.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : sw.status === 'declined'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-purple-100 text-purple-800'
                        }`}
                      >
                        {sw.status === 'pending_partner'
                          ? 'Offen'
                          : sw.status === 'pending_lead'
                          ? 'Bei Stationsleitung'
                          : sw.status}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-2.5 rounded-xl text-xs flex items-center justify-between">
                      <div>
                        <div className="text-[10px] text-slate-400">
                          {sw.requesterName.split(' ')[0]}
                        </div>
                        <div className="font-bold">
                          {formatDateDE(sw.requesterShiftDate)} (
                          {sw.requesterShiftCode})
                        </div>
                      </div>
                      <ArrowLeftRight className="w-4 h-4 text-purple-600" />
                      <div className="text-right">
                        <div className="text-[10px] text-slate-400">
                          {sw.targetName.split(' ')[0]}
                        </div>
                        <div className="font-bold">
                          {formatDateDE(sw.targetShiftDate)} (
                          {sw.targetShiftCode})
                        </div>
                      </div>
                    </div>

                    <div className="text-[11px] text-emerald-700 font-medium">
                      ✓ Ruhezeiten & Qualifikationsmix für beide eingehalten
                    </div>

                    {isIncoming && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          onClick={() => handleRespondSwap(sw, false)}
                          className="py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50"
                        >
                          Ablehnen
                        </button>
                        <button
                          onClick={() => handleRespondSwap(sw, true)}
                          className="py-2.5 rounded-xl bg-[#0D9488] text-white text-xs font-bold hover:bg-teal-700"
                        >
                          Annehmen
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Create New Swap Request (M9-R01: Rule-Compliant Partners ONLY) */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
            <div className="text-xs font-bold text-slate-900">
              Neuen Tausch anfragen
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600">
                1. Eigenen Dienst wählen
              </label>
              <select
                value={mySwapDate}
                onChange={(e) => {
                  setMySwapDate(e.target.value);
                  setPartnerId('');
                }}
                className="w-full mt-1 text-xs font-semibold border border-slate-200 rounded-xl px-3 py-2.5 bg-slate-50"
              >
                {myUpcomingShifts.map((s) => (
                  <option key={s.iso} value={s.iso}>
                    {formatDateDE(s.iso)}2027 · {SHIFT_META[s.code].label} (
                    {s.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-slate-600">
                  2. Regelkonformen Partner wählen
                </label>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                  nur regelkonforme Partner
                </span>
              </div>
              <select
                value={partnerId}
                onChange={(e) => {
                  setPartnerId(e.target.value);
                  setPartnerDate(mySwapDate);
                }}
                className="w-full mt-1 text-xs font-semibold border border-slate-200 rounded-xl px-3 py-2.5 bg-slate-50"
              >
                <option value="">Bitte Kollegin / Kollegen wählen…</option>
                {compliantPartners.map((p) => {
                  const pShift = getShiftForDate(p.id, mySwapDate);
                  return (
                    <option key={p.id} value={p.id}>
                      {p.name} (am {formatDateDE(mySwapDate)}:{' '}
                      {pShift ? `${pShift} · ${SHIFT_META[pShift].label}` : 'Frei'})
                    </option>
                  );
                })}
              </select>
            </div>

            <input
              type="text"
              value={swapNote}
              onChange={(e) => setSwapNote(e.target.value)}
              placeholder="Kurze Nachricht (optional)"
              className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2.5"
            />

            <button
              onClick={handleSendSwapRequest}
              className="w-full bg-[#0D9488] hover:bg-teal-700 text-white font-semibold py-3 rounded-xl text-xs shadow-sm transition"
            >
              Tauschanfrage senden
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SCREENS 21, 22, 23: ERSATZANFRAGE IM DETAIL, ZUSAGE & ABLEHNUNG
// ============================================================================
function ReplacementDetailScreen({
  replacementId,
  currentUser,
  sharedState,
  mutateSharedState,
  onBack,
  showToast
}) {
  const [viewMode, setViewMode] = useState('detail'); // 'detail' | 'accepted' | 'declined'
  const [pauseFuture, setPauseFuture] = useState(false);

  const repCase = useMemo(
    () =>
      (sharedState.replacement_cases || []).find(
        (rc) => rc.id === replacementId
      ) || sharedState.replacement_cases?.[0],
    [sharedState.replacement_cases, replacementId]
  );

  if (!repCase) {
    return (
      <div className="p-4">
        <button onClick={onBack} className="text-xs font-bold text-[#0D9488]">
          ← Zurück
        </button>
        <p className="text-xs text-slate-500 mt-4">
          Anfrage nicht mehr verfügbar.
        </p>
      </div>
    );
  }

  const comp = repCase.complianceByEmployee?.[currentUser.id] || {
    eligible: true,
    restBefore: '15,5 h',
    restAfter: '31,8 h',
    consecutiveOk: true,
    hoursWarning: null
  };

  const handleAccept = async () => {
    await mutateSharedState((state) => {
      const target = (state.replacement_cases || []).find(
        (r) => r.id === repCase.id
      );
      if (target) {
        target.status = 'accepted_pending_lead';
        target.acceptedBy = currentUser.id;
        target.acceptedByName = currentUser.name;
      }

      // Notify Stationsleitung in Web M6
      state.notifications = [
        {
          id: `notif-${Date.now()}`,
          recipientId: 'stationsleitung',
          category: 'Anfragen',
          urgent: true,
          title: `Ersatzzusage eingegangen (${repCase.dayLabel} ${repCase.shiftCode})`,
          body: `${currentUser.name} hat sich freiwillig für ${repCase.dayLabel} (${repCase.shiftLabel}) gemeldet. Bitte verbindlich bestätigen.`,
          time: 'Gerade eben',
          read: false,
          requiresReadReceipt: false,
          readReceiptConfirmedAt: null,
          targetTab: 'swap'
        },
        ...(state.notifications || [])
      ];

      state.audit_log = [
        {
          id: `aud-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor: currentUser.name,
          action: `Freiwillige Zusage für Ersatzanfrage ${repCase.dayLabel} (${repCase.shiftCode}) gesendet`
        },
        ...(state.audit_log || [])
      ];
      return state;
    });

    setViewMode('accepted');
    showToast('Zusage an Stationsleitung gesendet');
  };

  const handleDecline = async () => {
    await mutateSharedState((state) => {
      const target = (state.replacement_cases || []).find(
        (r) => r.id === repCase.id
      );
      if (target) {
        target.declinedBy = [...(target.declinedBy || []), currentUser.id];
      }
      if (pauseFuture) {
        const emp = state.employees.find((e) => e.id === currentUser.id);
        if (emp) emp.standbyEnabled = false;
      }
      return state;
    });
    setViewMode('declined');
    showToast('Anfrage abgelehnt – ohne Nachteil');
  };

  // SCREEN 22: ZUSAGE BESTÄTIGT ("Danke, Anna!")
  if (viewMode === 'accepted') {
    return (
      <div className="px-4 pt-6 pb-6 space-y-4">
        <div className="bg-[#0B2239] text-white rounded-3xl p-6 text-center shadow-lg">
          <div className="w-14 h-14 rounded-2xl bg-[#0D9488] flex items-center justify-center mx-auto mb-3">
            <Check className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-xl font-bold">
            Danke, {currentUser.name.split(' ')[0]}!
          </h2>
          <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
            Deine Bereitschaft für{' '}
            <strong>
              {repCase.dayLabel} · {repCase.shiftLabel}
            </strong>{' '}
            wurde an die Stationsleitung übermittelt.
          </p>
        </div>

        <div className="bg-teal-50 border border-teal-200 rounded-2xl p-4 text-xs text-teal-950 leading-relaxed">
          Sobald die Stationsleitung den Dienst verbindlich bestätigt, erscheint er automatisch in deinem Dienstplan.
        </div>

        <button
          onClick={onBack}
          className="w-full bg-[#0D9488] text-white font-semibold py-3.5 rounded-xl text-sm shadow-sm"
        >
          Zurück zur Übersicht
        </button>
      </div>
    );
  }

  // SCREEN 23: ABLEHNUNG OHNE BEGRÜNDUNG
  if (viewMode === 'declined') {
    return (
      <div className="px-4 pt-6 pb-6 space-y-4">
        <div className="bg-white rounded-3xl p-6 text-center border border-slate-200 space-y-2">
          <h2 className="text-lg font-bold text-[#0B2239]">
            Anfrage abgelehnt
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            Kein Problem – die Ablehnung erfolgt ohne Begründung und hat keinerlei Einfluss auf deine Fairness-Bewertung.
          </p>
        </div>
        <button
          onClick={onBack}
          className="w-full bg-[#0D9488] text-white font-semibold py-3.5 rounded-xl text-sm"
        >
          Zurück zur Übersicht
        </button>
      </div>
    );
  }

  // SCREEN 21: ERSATZANFRAGE IM DETAIL
  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D9488]"
      >
        <ChevronLeft className="w-4 h-4" /> Zurück
      </button>

      {/* Dark Navy Shift Header */}
      <div className="bg-[#0B2239] text-white rounded-2xl p-4 shadow-md">
        <span className="text-[10px] font-bold uppercase tracking-wider text-teal-300">
          Ersatzanfrage · Welle {repCase.wave}
        </span>
        <h1 className="text-lg font-bold mt-1">
          {repCase.shiftLabel} · {repCase.dayLabel}
        </h1>
        <p className="text-xs text-slate-300 mt-0.5">
          {repCase.time} · {repCase.station} · {repCase.requiredQual}
        </p>
      </div>

      {/* FÜR DICH GEPRÜFT Checklist */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2.5">
        <div className="text-[11px] font-extrabold tracking-wider uppercase text-[#0D9488]">
          FÜR DICH GEPRÜFT
        </div>

        {comp.eligible ? (
          <div className="space-y-2 text-xs">
            <div className="flex items-center gap-2 text-emerald-800 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Ruhezeit davor: {comp.restBefore}</span>
            </div>
            <div className="flex items-center gap-2 text-emerald-800 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Ruhezeit danach: {comp.restAfter}</span>
            </div>
            <div className="flex items-center gap-2 text-emerald-800 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Arbeitstage in Folge eingehalten</span>
            </div>
            {comp.hoursWarning && (
              <div className="flex items-start gap-2 text-amber-800 bg-amber-50 p-2.5 rounded-xl font-medium">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>Stundenkonto danach: {comp.hoursWarning}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="text-xs text-rose-700 bg-rose-50 p-3 rounded-xl font-medium">
            Nicht übernehmbar: {comp.reasonNotEligible}
          </div>
        )}
      </div>

      {/* Warum du? */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-1.5">
        <div className="text-xs font-bold text-slate-900">Warum du?</div>
        <p className="text-xs text-slate-600 leading-relaxed">
          {repCase.reasonWhySelected}
        </p>
      </div>

      {/* Voluntary Reassurance Note */}
      <div className="bg-slate-100 rounded-2xl p-3.5 text-[11px] text-slate-600 leading-relaxed">
        <strong>Freiwillig.</strong> Eine Zusage ist eine Bereitschaft – verbindlich wird der Dienst erst nach Bestätigung durch die Stationsleitung.
      </div>

      {/* Optional pause toggle before decline */}
      <label className="flex items-center justify-between bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-700">
        <span>Künftige Anfragen vorübergehend pausieren</span>
        <input
          type="checkbox"
          checked={pauseFuture}
          onChange={(e) => setPauseFuture(e.target.checked)}
          className="w-4 h-4 accent-[#0D9488]"
        />
      </label>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          onClick={handleDecline}
          className="py-3.5 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold text-sm hover:bg-slate-50 transition"
        >
          Ablehnen
        </button>
        <button
          disabled={!comp.eligible}
          onClick={handleAccept}
          className="py-3.5 rounded-xl bg-[#0D9488] hover:bg-teal-700 disabled:opacity-40 text-white font-bold text-sm shadow-md transition"
        >
          Annehmen
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// TAB 4: MITTEILUNGEN (SCREENS 26, 27)
// ============================================================================
function NotificationsScreen({
  currentUser,
  notifications,
  mutateSharedState,
  onNavigate,
  showToast
}) {
  const [filter, setFilter] = useState('Alle'); // 'Alle' | 'Dienstplan' | 'Anfragen' | 'Urlaub'
  const [quietMode, setQuietMode] = useState(currentUser.quietHoursEnabled);

  const filtered = useMemo(() => {
    if (filter === 'Alle') return notifications;
    return notifications.filter((n) => n.category === filter);
  }, [notifications, filter]);

  const handleMarkAllRead = async () => {
    await mutateSharedState((state) => {
      (state.notifications || []).forEach((n) => {
        if (n.recipientId === currentUser.id || n.recipientId === 'all') {
          n.read = true;
        }
      });
      return state;
    });
    showToast('Alle Mitteilungen als gelesen markiert');
  };

  const handleConfirmReadReceipt = async (notifId) => {
    await mutateSharedState((state) => {
      const target = (state.notifications || []).find((n) => n.id === notifId);
      if (target) {
        target.read = true;
        target.readReceiptConfirmedAt = '13.01.2027 · 07:42';
      }
      state.audit_log = [
        {
          id: `aud-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor: currentUser.name,
          action: `Lesebestätigung (M8-R04) für Mitteilung ${notifId} gesendet`
        },
        ...(state.audit_log || [])
      ];
      return state;
    });
    showToast('Lesebestätigung dokumentiert (M8-R04)');
  };

  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-[#0B2239]">Mitteilungen</h1>
        <button
          onClick={handleMarkAllRead}
          className="text-xs font-semibold text-[#0D9488]"
        >
          Alle als gelesen
        </button>
      </div>

      {/* Ruhezeit-Modus Banner */}
      <div className="bg-[#0B2239] text-white rounded-2xl p-3.5 flex items-center justify-between">
        <div className="flex items-center gap-2.5 pr-2">
          <Moon className="w-4 h-4 text-teal-300 shrink-0" />
          <span className="text-[11px] leading-snug">
            Ruhezeit-Modus (22:00–07:00) {quietMode ? 'aktiv' : 'pausiert'} – nur Eilanfragen werden zugestellt
          </span>
        </div>
        <button
          onClick={() => setQuietMode(!quietMode)}
          className={`w-11 h-6 rounded-full p-0.5 shrink-0 transition ${
            quietMode ? 'bg-[#0D9488]' : 'bg-slate-600'
          }`}
        >
          <div
            className={`w-5 h-5 rounded-full bg-white transition-transform ${
              quietMode ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {['Alle', 'Dienstplan', 'Anfragen', 'Urlaub'].map((cat) => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition ${
              filter === cat
                ? 'bg-[#0D9488] text-white border-[#0D9488]'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Notification Cards */}
      <div className="space-y-2.5">
        {filtered.map((n) => (
          <div
            key={n.id}
            className={`bg-white rounded-2xl p-4 border transition space-y-2 ${
              !n.read
                ? 'border-l-4 border-l-[#0D9488] border-slate-200 shadow-xs'
                : 'border-slate-200 opacity-85'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {n.category}
                </span>
                {n.urgent && (
                  <span className="text-[10px] font-bold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full">
                    eilig
                  </span>
                )}
              </div>
              <span className="text-[10px] text-slate-400">{n.time}</span>
            </div>

            <div className="font-bold text-xs text-slate-900">{n.title}</div>
            <p className="text-xs text-slate-600 leading-relaxed">{n.body}</p>

            <div className="flex items-center justify-between pt-1">
              {n.requiresReadReceipt ? (
                n.readReceiptConfirmedAt ? (
                  <span className="text-[11px] font-semibold text-emerald-700">
                    ✓ Lesebestätigung gesendet ({n.readReceiptConfirmedAt})
                  </span>
                ) : (
                  <button
                    onClick={() => handleConfirmReadReceipt(n.id)}
                    className="bg-[#0D9488] text-white text-[11px] font-bold px-3 py-1.5 rounded-xl"
                  >
                    Lesebestätigung senden
                  </button>
                )
              ) : (
                <span />
              )}

              {n.targetTab && (
                <button
                  onClick={() => onNavigate(n.targetTab)}
                  className="text-xs font-bold text-[#0D9488]"
                >
                  Öffnen →
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// TAB 5: PROFIL HUB & SUB-SCREENS (SCREENS 28, 29, 30, 32)
// ============================================================================
function ProfileHubScreen({
  t,
  currentUser,
  lang,
  setLang,
  onOpenSubView,
  onSwitchUser
}) {
  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      {/* Profile Header Card */}
      <div className="bg-[#0B2239] text-white rounded-2xl p-4 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-3.5">
          <div className="w-13 h-13 rounded-2xl bg-[#0D9488] text-white font-extrabold text-lg flex items-center justify-center">
            {currentUser.initials}
          </div>
          <div>
            <h1 className="text-base font-bold">{currentUser.name}</h1>
            <div className="text-xs text-teal-300">{currentUser.role}</div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              Station 4B · {currentUser.fte} % ({currentUser.weeklyHours} h/Wo)
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Cards */}
      <div className="space-y-2.5">
        {[
          {
            id: 'hours',
            title: 'Meine Stunden',
            subtitle: `Stundenkonto: ${
              currentUser.hoursBalance >= 0 ? '+' : ''
            }${currentUser.hoursBalance.toFixed(1).replace('.', ',')} h · Zielkorridor ±8 h`,
            icon: Clock,
            accent: 'bg-teal-50 text-[#0D9488]'
          },
          {
            id: 'balance',
            title: 'Meine Balance',
            subtitle: `Erholung: ${currentUser.fatigueStatus} · Faire Team-Verteilung`,
            icon: Activity,
            accent: 'bg-indigo-50 text-indigo-700'
          },
          {
            id: 'wishes',
            title: 'Präferenzen & Wunschfrei',
            subtitle: 'Schichtwünsche, Wunschtage & Verfügbarkeit',
            icon: Heart,
            accent: 'bg-rose-50 text-rose-600'
          },
          {
            id: 'vacation',
            title: 'Urlaubskonto & Anträge',
            subtitle: `${
              currentUser.vacationEntitlement -
              currentUser.vacationTaken -
              currentUser.vacationPlanned
            } Tage verfügbar`,
            icon: Palmtree,
            accent: 'bg-emerald-50 text-emerald-700'
          },
          {
            id: 'profile_details',
            title: 'Persönliches Profil & Qualifikationen',
            subtitle: 'Stammdaten, Nachweise & Ablaufwarnungen',
            icon: Award,
            accent: 'bg-amber-50 text-amber-700'
          },
          {
            id: 'privacy',
            title: 'Einstellungen & Datenschutz (DSGVO)',
            subtitle: 'Sprache, Ruhezeit, Datenexport & Demo-Reset',
            icon: Shield,
            accent: 'bg-slate-100 text-slate-700'
          }
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              onClick={() => onOpenSubView(card.id)}
              className="w-full bg-white rounded-2xl p-3.5 border border-slate-200 hover:border-teal-300 flex items-center justify-between text-left shadow-xs transition"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.accent}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    {card.title}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {card.subtitle}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          );
        })}
      </div>

      {/* Switch Nurse / Logout Button */}
      <button
        onClick={onSwitchUser}
        className="w-full bg-white border border-slate-200 text-slate-700 font-semibold py-3 rounded-2xl text-xs flex items-center justify-center gap-2 hover:bg-slate-50"
      >
        <LogOut className="w-4 h-4 text-slate-500" />
        <span>Pflegeperson wechseln / Abmelden</span>
      </button>

      <p className="text-[10px] text-slate-400 text-center px-2 leading-snug">
        {t.disclaimer}
      </p>
    </div>
  );
}

// ============================================================================
// SCREEN 28: MEINE STUNDEN
// ============================================================================
function MyHoursScreen({ currentUser, onBack }) {
  const weeklyBars = [
    { kw: 'KW 1', soll: 38.5, ist: 40.0 },
    { kw: 'KW 2', soll: 38.5, ist: 38.5 },
    { kw: 'KW 3', soll: 38.5, ist: 41.5 },
    { kw: 'KW 4', soll: 38.5, ist: 40.5 }
  ];

  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D9488]"
      >
        <ChevronLeft className="w-4 h-4" /> Zurück
      </button>

      {/* Hero Navy Card */}
      <div className="bg-[#0B2239] text-white rounded-2xl p-5 shadow-md">
        <div className="text-[11px] font-bold uppercase tracking-wider text-teal-300">
          STUNDENKONTO
        </div>
        <div className="text-3xl font-extrabold mt-1">
          {currentUser.hoursBalance >= 0 ? '+' : ''}
          {currentUser.hoursBalance.toFixed(1).replace('.', ',')} h
        </div>
        <div className="text-xs text-slate-300 mt-1">
          Zielkorridor ±8,0 h · Ausgeglichener Verlauf
        </div>

        {/* SVG Trend Chart */}
        <svg className="w-full h-16 mt-3" viewBox="0 0 240 60">
          <line
            x1="0"
            y1="30"
            x2="240"
            y2="30"
            stroke="rgba(255,255,255,0.15)"
            strokeDasharray="4 4"
          />
          <polyline
            fill="none"
            stroke="#2DD4BF"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            points="10,45 65,38 125,34 185,22 230,16"
          />
          {[
            [10, 45],
            [65, 38],
            [125, 34],
            [185, 22],
            [230, 16]
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="4" fill="#0D9488" />
          ))}
        </svg>
      </div>

      {/* Soll / Ist je Woche */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
        <div className="text-xs font-bold text-slate-900">
          Soll / Ist je Woche (Januar 2027)
        </div>
        <div className="space-y-2.5">
          {weeklyBars.map((w) => (
            <div key={w.kw} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-bold text-slate-700">{w.kw}</span>
                <span className="text-slate-600">
                  Ist: <strong>{w.ist.toFixed(1).replace('.', ',')} h</strong> /
                  Soll: {w.soll.toFixed(1).replace('.', ',')} h
                </span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#0D9488] h-full rounded-full"
                  style={{ width: `${Math.min(100, (w.ist / 44) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Breakdown */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2.5 text-xs">
        <div className="flex justify-between">
          <span className="text-slate-500">Mehrarbeit (freiwillig)</span>
          <span className="font-bold text-slate-800">+6,5 h</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Nachtstunden (Januar)</span>
          <span className="font-bold text-slate-800">24,0 h</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Sonn- / Feiertagsstunden</span>
          <span className="font-bold text-slate-800">16,0 h</span>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SCREEN 32: MEINE BALANCE (FATIGUE & FAIRNESS)
// ============================================================================
function MyBalanceScreen({ currentUser, mutateSharedState, onBack }) {
  const f = currentUser.fairness;

  const toggleHideScore = async () => {
    await mutateSharedState((state) => {
      const emp = state.employees.find((e) => e.id === currentUser.id);
      if (emp) emp.hideFatigueScore = !emp.hideFatigueScore;
      return state;
    });
  };

  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D9488]"
      >
        <ChevronLeft className="w-4 h-4" /> Zurück
      </button>

      {/* Hero Navy Gauge Card */}
      <div className="bg-[#0B2239] text-white rounded-2xl p-5 shadow-md flex items-center gap-4">
        <div className="w-20 h-20 rounded-full border-4 border-[#0D9488] flex flex-col items-center justify-center shrink-0 bg-white/5">
          <span className="text-2xl font-extrabold">
            {currentUser.hideFatigueScore ? '–' : currentUser.fatigueScore}
          </span>
          <span className="text-[9px] uppercase tracking-wider text-teal-300">
            Index
          </span>
        </div>
        <div>
          <div className="text-xs font-bold text-teal-300 uppercase">
            ERHOLUNG: {currentUser.fatigueStatus}
          </div>
          <p className="text-xs text-slate-200 mt-1 leading-relaxed">
            Kein Rückwärtswechsel seit{' '}
            <strong>{currentUser.weeksSinceBackwardRotation} Wochen</strong>.
          </p>
        </div>
      </div>

      {/* FAIRE VERTEILUNG Horizontal Comparison Bars */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
            FAIRE VERTEILUNG
          </span>
          <span className="text-[10px] text-slate-500">
            <span className="text-[#0D9488] font-bold">■ Ich</span> ·{' '}
            <span className="text-slate-400 font-bold">■ Team Ø</span>
          </span>
        </div>

        {[
          { label: 'Nachtdienste', data: f.nights, max: 6 },
          { label: 'Wochenenden', data: f.weekends, max: 4 },
          { label: 'Feiertage', data: f.holidays, max: 3 },
          { label: 'Einspringen', data: f.jumpIns, max: 4 }
        ].map((row) => (
          <div key={row.label} className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="font-semibold text-slate-700">{row.label}</span>
              <span className="text-slate-500">
                Ich: <strong>{row.data.me}</strong> · Team Ø:{' '}
                {row.data.teamAvg.toFixed(1).replace('.', ',')}
              </span>
            </div>
            <div className="space-y-1">
              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-[#0D9488] h-full rounded-full"
                  style={{ width: `${(row.data.me / row.max) * 100}%` }}
                />
              </div>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-slate-400 h-full rounded-full"
                  style={{ width: `${(row.data.teamAvg / row.max) * 100}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="bg-white rounded-2xl p-3 border border-slate-200">
          <div className="text-sm font-extrabold text-[#0B2239]">
            {f.wishesFulfilledPct} %
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            Wünsche erfüllt
          </div>
        </div>
        <div className="bg-white rounded-2xl p-3 border border-slate-200">
          <div className="text-sm font-extrabold text-[#0B2239]">
            {f.planChanges}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            Planänderungen
          </div>
        </div>
        <div className="bg-white rounded-2xl p-3 border border-slate-200">
          <div className="text-sm font-extrabold text-teal-700">
            +{currentUser.hoursBalance.toFixed(1).replace('.', ',')} h
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Stundenkonto</div>
        </div>
      </div>

      {/* Mandatory Medical Disclaimer (M4) */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-[11px] text-amber-950 leading-relaxed">
        <strong>Kein medizinischer Wert.</strong> Die Anzeige beschreibt nur deinen Dienstplan – nicht deine Gesundheit.
      </div>

      {/* Toggle to hide/unhide personal score (M4-R06) */}
      <button
        onClick={toggleHideScore}
        className="w-full bg-white border border-slate-200 text-slate-700 font-semibold py-2.5 rounded-xl text-xs flex items-center justify-center gap-2"
      >
        {currentUser.hideFatigueScore ? (
          <>
            <Eye className="w-4 h-4" />
            <span>Kennzahl wieder einblenden (M4-R06)</span>
          </>
        ) : (
          <>
            <EyeOff className="w-4 h-4" />
            <span>Kennzahl persönlich ausblenden (M4-R06)</span>
          </>
        )}
      </button>
    </div>
  );
}

// ============================================================================
// SCREEN 29: PERSÖNLICHES PROFIL & QUALIFIKATIONEN
// ============================================================================
function PersonalProfileScreen({ currentUser, onBack }) {
  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D9488]"
      >
        <ChevronLeft className="w-4 h-4" /> Zurück
      </button>

      <h1 className="text-xl font-bold text-[#0B2239]">Persönliches Profil</h1>

      <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2.5 text-xs">
        <div className="flex justify-between">
          <span className="text-slate-500">Name</span>
          <span className="font-bold text-slate-900">{currentUser.name}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Station</span>
          <span className="font-bold text-slate-900">
            4B Kardiologie
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Funktion</span>
          <span className="font-bold text-slate-900">{currentUser.role}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Stellenanteil</span>
          <span className="font-bold text-slate-900">
            {currentUser.fte} % · {currentUser.weeklyHours} h/Woche
          </span>
        </div>
      </div>

      {/* Qualifications List */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2.5">
        <div className="text-xs font-bold text-slate-900">
          Qualifikationen & Nachweise
        </div>
        {(currentUser.qualificationsList || []).map((q, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between bg-slate-50 p-2.5 rounded-xl text-xs"
          >
            <div>
              <div className="font-semibold text-slate-800">{q.name}</div>
              <div className="text-[10px] text-slate-400">
                Gültig bis: {q.validUntil}
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                q.status === 'gültig'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {q.status}
            </span>
          </div>
        ))}
      </div>

      {/* Restrictions (M1-R03: no stored medical reason) */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-1.5 text-xs">
        <div className="font-bold text-slate-900">
          Einsatz-Vereinbarungen (ohne medizinischen Grund · M1-R03)
        </div>
        <p className="text-slate-600">
          {currentUser.restrictions?.length > 0
            ? currentUser.restrictions.join(', ')
            : 'Keine Einschränkungen aktiv'}
        </p>
      </div>
    </div>
  );
}

// ============================================================================
// SCREEN 30: EINSTELLUNGEN & DATENSCHUTZ (DSGVO)
// ============================================================================
function PrivacySettingsScreen({
  currentUser,
  sharedState,
  lang,
  setLang,
  mutateSharedState,
  onResetDemo,
  onSwitchUser,
  onBack,
  showToast
}) {
  const handleExportPersonalData = () => {
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      dsgvoArt15Export: true,
      profile: currentUser,
      schedules: {
        january2027: sharedState.assignments_jan?.[currentUser.id] || {},
        february2027: sharedState.assignments_feb?.[currentUser.id] || {}
      },
      wishes: (sharedState.wishes || []).filter(
        (w) => w.employeeId === currentUser.id
      ),
      vacationRequests: (sharedState.vacation_requests || []).filter(
        (v) => v.employeeId === currentUser.id
      ),
      absences: (sharedState.absences || []).filter(
        (a) => a.employeeId === currentUser.id
      )
    };

    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Schichtwerk_DSGVO_Datenexport_${currentUser.initials}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('DSGVO-Datenexport (JSON) heruntergeladen');
  };

  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D9488]"
      >
        <ChevronLeft className="w-4 h-4" /> Zurück
      </button>

      <h1 className="text-xl font-bold text-[#0B2239]">
        Einstellungen & Datenschutz
      </h1>

      {/* Language Switcher */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 flex items-center justify-between">
        <span className="text-xs font-bold text-slate-800">Sprache / Language</span>
        <div className="flex gap-1.5">
          {['DE', 'EN', 'FR'].map((code) => (
            <button
              key={code}
              onClick={() => setLang(code)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                lang === code
                  ? 'bg-[#0D9488] text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      {/* Ruhezeit-Modus Settings */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2.5 text-xs">
        <div className="font-bold text-slate-900">
          Ruhezeit-Modus (22:00–07:00)
        </div>
        <label className="flex items-center justify-between text-slate-700">
          <span>Eilanfragen (Notfall-Ersatz) trotzdem zulassen</span>
          <input
            type="checkbox"
            checked={currentUser.allowUrgentInQuietHours}
            onChange={async (e) => {
              await mutateSharedState((state) => {
                const emp = state.employees.find(
                  (x) => x.id === currentUser.id
                );
                if (emp) emp.allowUrgentInQuietHours = e.target.checked;
                return state;
              });
              showToast('Benachrichtigungseinstellung gespeichert');
            }}
            className="w-4 h-4 accent-[#0D9488]"
          />
        </label>
      </div>

      {/* DSGVO Betroffenenrechte */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
        <div className="text-xs font-bold text-slate-900">
          DSGVO-Betroffenenrechte (Art. 15 & Art. 7)
        </div>
        <button
          onClick={handleExportPersonalData}
          className="w-full bg-[#0B2239] text-white font-semibold py-3 rounded-xl text-xs flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4 text-teal-300" />
          <span>Meine Daten exportieren (JSON)</span>
        </button>
      </div>

      {/* Demo Controls */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2.5">
        <div className="text-xs font-bold text-slate-900">
          Prototyp-Steuerung
        </div>
        <button
          onClick={onSwitchUser}
          className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-2.5 rounded-xl text-xs"
        >
          Pflegeperson wechseln (Anna / Mira / Tobias / Jonas / Lea)
        </button>
        <button
          onClick={onResetDemo}
          className="w-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Demo-Daten zurücksetzen</span>
        </button>
      </div>
    </div>
  );
}