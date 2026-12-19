/**
 * A made-up demo semester so you can try SmartHelp before uploading your own files.
 * Dates are worked out from today, so the demo always looks "mid-semester".
 */
import { COURSE_COLORS } from './colors'
import { DEFAULT_SETUP, type Course, type DayIndex, type Lecture, type SetupAnswers, type StoredFile, type Topic } from './types'
import { addDays, mondayOf, todayISO } from '../lib/time'

interface SampleCourse {
  code: string
  name: string
  difficulty: Course['difficulty']
  lectures: [DayIndex, string, string, string][] // day, start, end, venue
  midsemOffset: number // days after midsem-week Monday
  examOffset: number // days after exam-period Monday
  topics: [string, boolean, string][] // title, hard, short note text
}

const COURSES: SampleCourse[] = [
  {
    code: 'EE 251',
    name: 'Electric Circuits II',
    difficulty: 'hard',
    lectures: [[0, '08:00', '09:55', 'PB 214'], [3, '10:30', '11:25', 'PB 214']],
    midsemOffset: 0,
    examOffset: 1,
    topics: [
      ['Sinusoids and Phasors', false, 'A sinusoid v(t) = Vm cos(ωt + φ) can be written as the phasor V = Vm∠φ. Phasors turn differential equations into algebra.'],
      ['Impedance and Admittance', false, 'Impedance Z = V/I. Resistor Z = R, inductor Z = jωL, capacitor Z = 1/(jωC). Admittance Y = 1/Z.'],
      ['Nodal and Mesh Analysis in AC', true, 'Apply KCL at nodes or KVL around meshes using phasors and impedances, then solve the complex linear equations.'],
      ['Thevenin and Norton Equivalents', true, 'Any linear two-terminal circuit equals a voltage source Vth in series with Zth, or a current source In in parallel with Zn.'],
      ['AC Power Analysis', true, 'Average power P = ½ Vm Im cos(θv − θi). Power factor = cos(θ). Complex power S = P + jQ.'],
      ['Three-Phase Circuits', true, 'Balanced Y and Δ connections. Line voltage = √3 × phase voltage in a Y connection.'],
      ['Magnetically Coupled Circuits', false, 'Mutual inductance M, dot convention, energy in coupled coils, ideal transformers.'],
    ],
  },
  {
    code: 'EE 253',
    name: 'Digital Electronics',
    difficulty: 'normal',
    lectures: [[1, '08:00', '09:55', 'ECB F1'], [4, '13:00', '13:55', 'ECB F1']],
    midsemOffset: 1,
    examOffset: 3,
    topics: [
      ['Number Systems and Codes', false, 'Binary, octal, hexadecimal, BCD and Gray code. Converting between bases.'],
      ['Boolean Algebra', false, 'Laws of Boolean algebra, De Morgan’s theorems, simplifying expressions.'],
      ['Karnaugh Maps', true, 'Group 1s in powers of two to find the minimal sum-of-products expression. Use don’t-care conditions.'],
      ['Combinational Logic Design', false, 'Adders, multiplexers, decoders and encoders built from logic gates.'],
      ['Latches and Flip-Flops', true, 'SR latch, D, JK and T flip-flops. Edge-triggering, setup and hold times.'],
      ['Counters and Registers', false, 'Asynchronous and synchronous counters, shift registers.'],
    ],
  },
  {
    code: 'EE 255',
    name: 'Electromagnetic Fields',
    difficulty: 'hard',
    lectures: [[2, '10:30', '12:25', 'PB 001']],
    midsemOffset: 2,
    examOffset: 7,
    topics: [
      ['Vector Analysis', false, 'Dot and cross products, coordinate systems: Cartesian, cylindrical and spherical.'],
      ['Coulomb’s Law and Electric Field', false, 'F = q1q2 / (4πε0 r²). Electric field intensity E = F/q.'],
      ['Gauss’s Law', true, 'The total electric flux leaving a closed surface equals the charge enclosed. Use symmetry to find E.'],
      ['Electric Potential', true, 'V = −∫E·dl. E = −∇V. Potential of point charges and charge distributions.'],
      ['Capacitance', false, 'C = Q/V. Parallel-plate, coaxial and spherical capacitors.'],
      ['Biot–Savart and Ampère’s Law', true, 'Magnetic field from a current element. Ampère’s circuital law for symmetric current distributions.'],
    ],
  },
  {
    code: 'MATH 251',
    name: 'Differential Equations',
    difficulty: 'normal',
    lectures: [[0, '13:00', '14:55', 'VSLA'], [2, '08:00', '08:55', 'VSLA']],
    midsemOffset: 3,
    examOffset: 8,
    topics: [
      ['First-Order ODEs', false, 'Separable, linear (integrating factor) and exact equations.'],
      ['Second-Order Linear ODEs', false, 'Characteristic equation; real, repeated and complex roots.'],
      ['Undetermined Coefficients', true, 'Guess the particular solution based on the form of the forcing function.'],
      ['Variation of Parameters', true, 'A general method for the particular solution using the Wronskian.'],
      ['Laplace Transforms', true, 'Transform ODEs into algebraic equations. Use tables and partial fractions to invert.'],
      ['Systems of ODEs', false, 'Write as x′ = Ax and use eigenvalues and eigenvectors.'],
    ],
  },
  {
    code: 'COE 251',
    name: 'Computer Programming',
    difficulty: 'easy',
    lectures: [[1, '13:00', '14:55', 'CCB Lab 2'], [3, '08:00', '08:55', 'CCB SF19']],
    midsemOffset: 4,
    examOffset: 10,
    topics: [
      ['Variables and Data Types', false, 'int, float, str and bool. Type conversion and input/output.'],
      ['Control Flow', false, 'if/elif/else, while and for loops, break and continue.'],
      ['Functions', false, 'Defining functions, parameters, return values and scope.'],
      ['Lists and Dictionaries', false, 'Indexing, slicing, list methods, looping over dictionaries.'],
      ['File Handling', false, 'Opening, reading and writing files. Using with-blocks.'],
      ['Object-Oriented Programming', true, 'Classes, objects, methods, inheritance.'],
    ],
  },
  {
    code: 'ME 259',
    name: 'Engineering Thermodynamics',
    difficulty: 'normal',
    lectures: [[4, '08:00', '09:55', 'PB 208']],
    midsemOffset: 7,
    examOffset: 14,
    topics: [
      ['Basic Concepts and Properties', false, 'System, surroundings, state, process, cycle. Pressure and temperature.'],
      ['Properties of Pure Substances', false, 'Phase diagrams, steam tables, quality of a mixture.'],
      ['First Law: Closed Systems', true, 'Q − W = ΔU. Boundary work for different processes.'],
      ['First Law: Control Volumes', true, 'Steady-flow energy equation for nozzles, turbines, compressors.'],
      ['Second Law and Entropy', true, 'Kelvin–Planck and Clausius statements. Carnot cycle efficiency.'],
    ],
  },
]

export function buildSample() {
  const today = todayISO()
  // Pretend the semester started 5 weeks ago, midsems are in week 8, exams start in week 16.
  const start = addDays(mondayOf(today), -5 * 7)
  const midsemWeek = addDays(start, 7 * 7)
  const examWeek = addDays(start, 15 * 7)
  const end = addDays(start, 17 * 7 - 1)

  const courses: Course[] = COURSES.map((c, i) => ({
    code: c.code,
    name: c.name,
    color: COURSE_COLORS[i],
    difficulty: c.difficulty,
    midsemDate: addDays(midsemWeek, c.midsemOffset),
    examDate: addDays(examWeek, c.examOffset),
  }))

  const lectures: Omit<Lecture, 'id'>[] = COURSES.flatMap((c) =>
    c.lectures.map(([day, s, e, venue]) => ({ courseCode: c.code, day, start: s, end: e, venue })),
  )

  const files = COURSES.map((c) => ({
    file: {
      name: `${c.code.replace(' ', '')}_lecture_slides.pdf`,
      kind: 'notes',
      format: 'pdf',
      size: 0,
      addedAt: Date.now(),
      courseCode: c.code,
      pages: [`${c.code}: ${c.name.toUpperCase()}\nSample lecture notes`, ...c.topics.map(([t, , note]) => `${t}\n${note}`)],
    } satisfies Omit<StoredFile, 'id'>,
    topics: c.topics.map(([title, hard], order) => ({ courseCode: c.code, title, hard, order }) satisfies Omit<Topic, 'id' | 'fileId'>),
  }))

  const setup: SetupAnswers = {
    ...DEFAULT_SETUP,
    semesterStart: start,
    semesterEnd: end,
    blocked: [
      ...DEFAULT_SETUP.blocked,
      { id: 'church', label: 'Church', days: [6], start: '08:00', end: '11:30' },
      { id: 'fellowship', label: 'Fellowship', days: [2], start: '18:30', end: '20:00' },
    ],
    done: { timetable: true, notes: true, questions: true, generated: false },
    isSample: true,
  }
  return { courses, lectures, files, setup }
}
