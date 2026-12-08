import {
  string as s,
  optional as o,
  object as ob,
  number as num,
  array as arr,
  any,
  email,
} from 'zod';

export const examSchema = ob({
  time: ob({ label: s(), value: num() }),
  difficulty: ob({ label: s(), value: s() }),
  questions: ob({ label: s(), value: s() }),
  chapter: ob({ label: s(), value: s() }),
});

export const loginSchema = ob({
  email: s(),
  password: s(),
});

export const topicSchema = ob({
  id: o(s()),
  name: s('Name is required'),
});

export const chapterSchema = topicSchema;

export const contactSchema = ob({
  name: s('Name is required'),
  email: email('Email is required'),
  contact: o(s()),
  message: s('Message is required'),
});

export const questionSchema = ob({
  id: o(s()),
  question: s('Name is required'),
  hint: o(s()),
  year: o(any()),
  exam: o(s()),
  options: arr(ob({ key: s(), value: s() })),
  correctAnswer: any(),
  tableOptions: arr(ob({ key: s(), left: s(), right: s() })),
  type: any(),
  difficulty: any(),
});

export const profileSchema = ob({
  name: s('Name is required').min(1, 'Name is required'),
  school: o(s()),
  dateOfBirth: o(s()),
  photoURL: o(s()),
  targetExams: arr(s()).min(1, 'Select at least one exam'),
});
