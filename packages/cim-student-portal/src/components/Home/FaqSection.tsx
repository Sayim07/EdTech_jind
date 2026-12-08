import { ChevronDown } from 'lucide-react';

const faqs = [
  {
    q: 'How do I apply for a programme?',
    a: 'Choose a programme and fill in the online application. Our admissions team then contacts you about fees and the documents needed.',
  },
  {
    q: 'Can I study while working?',
    a: 'Yes. Lessons, notes and assignments are online, so you can study at the times that suit you. Live classes are listed in your timetable.',
  },
  {
    q: 'How can an employer check my certificate?',
    a: 'Every certificate has a code. Anyone can enter it on this website to confirm who it was issued to and for what.',
  },
  {
    q: 'How does a practice test work?',
    a: 'Choose a subject and chapter, then pick a difficulty, the number of questions and the time. The timer starts when the test opens, and you can mark questions for review before you submit.',
  },
  {
    q: 'When do I see the answers?',
    a: 'Straight after you submit. You get your score, the correct answer for each question and a hint explaining it.',
  },
  {
    q: 'Where are my results saved?',
    a: 'Results are saved to your account when you are logged in, so you can see your history and revise the questions you got wrong. Tests taken without logging in are not saved.',
  },
  {
    q: 'Which question types are there?',
    a: 'Single-answer and multiple-answer multiple choice, numerical answers, text answers and matching (table) questions.',
  },
  {
    q: 'What is a proctored test series?',
    a: 'A set of timed MCQ tests taken in exam conditions. Before a proctored test you take a selfie and a photo of your ID card. The test runs in full screen, switching tabs is recorded, and a teacher reviews each attempt. Marking, including negative marks, and the timer are handled on our server.',
  },
  {
    q: 'What do I get after a test?',
    a: 'Your score, rank and percentile among everyone who took it, a chapter-wise breakdown, and every question with the right answer and a hint.',
  },
  {
    q: 'Can I buy a course, a test series or a bundle?',
    a: 'Yes. Some courses and test series are free to join. Paid ones and bundles are bought at checkout, and everything you join or buy appears in My library.',
  },
  {
    q: 'How do I ask a doubt or contact the team?',
    a: 'Use the contact form at the bottom of this page or call the helpline. You can also report a problem with any question from the test screen.',
  },
];

export function FaqSection() {
  return (
    <section id="faq" className="py-8 sm:py-12 scroll-mt-20" aria-labelledby="faq-heading">
      <h2 id="faq-heading" className="text-xl sm:text-2xl font-bold tracking-tight mb-5">
        Frequently asked questions
      </h2>

      <div className="rounded-lg border border-border bg-card divide-y divide-border">
        {faqs.map(({ q, a }) => (
          <details key={q} className="group px-5">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
              {q}
              <ChevronDown className="w-5 h-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            <p className="pb-4 text-sm sm:text-base text-muted-foreground leading-relaxed">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
