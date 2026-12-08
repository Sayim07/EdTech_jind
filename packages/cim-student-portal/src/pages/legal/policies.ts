// The wording of every policy. Each statement about data and tests describes what the code does,
// so change the page when the behaviour changes. The owner should have these checked before launch.
import type { PolicyPath } from '@/lib/policyList';

export interface Section {
  heading: string;
  body?: string[];
  list?: string[];
}

export interface PolicyText {
  intro: string;
  sections: Section[];
  /** Pages worth opening from this one */
  links?: { to: string; label: string }[];
}

export const POLICY_UPDATED = '3 December 2026';

export const POLICY_TEXT: Record<PolicyPath, PolicyText> = {
  '/terms': {
    intro:
      'These terms apply to the Central Institute of Management website and Android app, including admission applications, free practice, test series, courses, notes, live classes and chat. By using them or creating an account you agree to these terms and to the policies linked below.',
    sections: [
      {
        heading: 'Who may use CIM India',
        body: [
          'CIM India is meant for people studying our certificate, diploma and short courses. If you are under 18, use it only with the agreement of a parent or guardian, who accepts these terms for you.',
        ],
      },
      {
        heading: 'Your account',
        list: [
          'Give your real name and an email address you can read.',
          'Keep your password to yourself. You are responsible for what is done with your login.',
          'One account is for one person. It can be signed in on a limited number of devices; signing in on another signs out the oldest.',
          'We may switch an account off if it is shared, misused or used to break these terms.',
        ],
      },
      {
        heading: 'Courses, test series and bundles',
        body: [
          'The page of each product says what it includes, its price and, where there is one, how long you have access. Buying gives you a personal right to use it for your own study. It cannot be transferred or resold.',
          'We may correct, improve or reorganise lessons, questions, schedules and teachers. We may change prices for later purchases.',
        ],
      },
      {
        heading: 'Payments',
        body: [
          'Prices are in Indian rupees. Access starts once payment is confirmed. Coupons and referral discounts follow the conditions shown with them and cannot be exchanged for cash. Refunds follow the refund and cancellation policy.',
        ],
      },
      {
        heading: 'What you must not do',
        list: [
          'Copy, record, screenshot, download, share or sell our videos, notes, questions or reports, except where we give you a download button.',
          'Cheat in a test, take it for someone else, or interfere with proctoring.',
          'Try to get into other accounts or parts of the service you were not given, collect data with automated tools, or disturb the service for others.',
          'Post anything abusive, unlawful or unrelated advertising.',
        ],
      },
      {
        heading: 'Availability and responsibility',
        body: [
          'We try to keep the service running and correct, but it may be interrupted, and questions or answers can contain mistakes. Please report them. Your own internet connection, device and camera are your responsibility.',
          'To the extent the law allows, we are not responsible for indirect loss, and our total responsibility for a paid service is limited to what you paid for it. Nothing in these terms takes away rights you have under Indian consumer law.',
        ],
      },
      {
        heading: 'Ending your use',
        body: ['You can stop at any time and delete your account. Parts of these terms about our content and about payments already made continue to apply.'],
      },
      {
        heading: 'Law and changes',
        body: [
          'Indian law applies, and the courts in Ambala, Haryana, have jurisdiction. We may update these terms; the date at the top shows the latest version. Using CIM India after a change means you accept it.',
        ],
      },
    ],
    links: [
      { to: '/privacy', label: 'Privacy policy' },
      { to: '/refund-policy', label: 'Refund and cancellation policy' },
      { to: '/exam-policy', label: 'Tests and proctoring' },
    ],
  },

  '/privacy': {
    intro: 'This explains what Central Institute of Management collects through its website and Android app, why, who can see it and how long it is kept.',
    sections: [
      {
        heading: 'What we collect',
        list: [
          'Admission application: the name, contact details, qualification and message you send with it.',
          'Account: name, email address, and if you add them phone number, school, date of birth, target exams and profile picture.',
          'Password: it is scrambled on your device before it is sent. We store only a further scrambled form, never the password itself.',
          'Study: answers, scores, ranks, lesson progress, saved notes, assignments you upload, attendance, certificates, reviews.',
          'Messages: chats, doubts, questions you report and messages sent through the contact form.',
          'Purchases: what you ordered, amount, coupon, payment reference and invoice.',
          'Proctored tests: a selfie, a photo of your ID card when the test asks for it, still photos taken during the test and a record of events such as leaving full screen. No video or sound is recorded.',
          'Technical: the type of browser or device you signed in with, notification addresses if you turn notifications on, and short-lived records of network addresses used to stop abuse such as repeated password guessing.',
        ],
      },
      {
        heading: 'Why we use it',
        body: [
          'To run your account, deliver what you signed up for, mark tests and show progress, take payments and issue invoices, answer you, send service emails and notifications, keep tests fair and keep the service secure. We use it with your consent, which you can withdraw by deleting your account, or where the law requires us to keep it.',
          'We do not sell your data and we do not show third-party advertising.',
        ],
      },
      {
        heading: 'Who can see it',
        list: [
          'You.',
          'CIM India teachers and administrators, as far as their work needs. Proctoring photos are shown only to staff who review attempts. Course and batch chats are seen by their members and teaching staff; administrators can also open direct chats.',
          'Other students see your first name and the initial of your surname on the leaderboard, and your name on chat messages and reviews you write.',
          'Anyone who has a certificate code can check the name, course and date on that certificate.',
          'The law: we disclose data when a court or authority lawfully requires it.',
        ],
      },
      {
        heading: 'Services that process data for us',
        list: [
          'Cloudflare: hosts the website, app service, database and files, and runs the search that finds questions by meaning. Its servers may be outside India.',
          'Resend: sends account and service emails.',
          'Google, if you choose to sign in with Google: tells us your name and email address. We never see your Google password.',
          'Payment gateway (such as Razorpay), when you pay online: handles your card, UPI or bank details. We never see or store them.',
          'YouTube (Google): plays lesson videos, and Google Fonts supplies the website’s lettering. Google receives technical data such as your network address.',
          'Your browser or phone maker’s notification service, if you turn on browser notifications.',
        ],
      },
      {
        heading: 'How long we keep it',
        list: [
          'Proctoring photos, including the selfie and ID card photo: deleted automatically after 14 days.',
          'Sign-ins expire after 30 days. Notifications are removed after 90 days. Records of staff actions are removed after one year.',
          'Account and study records: until the account is deleted.',
          'Invoices and payment records: kept after deletion, as tax and accounting law require.',
          'Messages to us, question reports and the log of emails sent: kept while we need them for support and troubleshooting.',
        ],
      },
      {
        heading: 'Security',
        body: [
          'Connections are encrypted, private files need a signed-in person with the right to see them, and staff access is limited by role. No system is perfectly secure; tell us at once if you think your account has been misused.',
        ],
      },
      {
        heading: 'Your rights',
        body: [
          'You may ask what we hold about you, have it corrected or erased, withdraw consent, name someone to act for you if you cannot, and complain. You can edit your profile, sign out other devices and delete your account yourself. For anything else, contact us using the details below.',
        ],
      },
    ],
    links: [
      { to: '/delete-account', label: 'Delete your account' },
      { to: '/under-18', label: 'Students under 18' },
      { to: '/cookies', label: 'Cookies and device storage' },
      { to: '/grievance', label: 'Complaints and contact' },
    ],
  },

  '/refund-policy': {
    intro: 'How to cancel an order and when money is returned.',
    sections: [
      {
        heading: 'Before you pay',
        body: [
          'Check what the course, test series or bundle includes. Free practice, free lessons and free tests are there so you can try CIM India first. An unfinished payment can simply be closed; nothing is charged for an order you did not pay.',
        ],
      },
      {
        heading: 'Asking for a refund',
        body: [
          'Contact us using the details below with your name, account email, order or invoice number and the reason. Because digital content can be used as soon as it is bought, each request is decided on its own facts, including how much of it you have already used and when you asked.',
        ],
      },
      {
        heading: 'When we put it right',
        list: [
          'Money was taken but you did not get access: we give the access or return the money.',
          'You were charged twice for the same thing: the extra payment is returned.',
          'We cancel a paid course, series or class before you could use it: you are refunded for what was not provided.',
        ],
      },
      {
        heading: 'When a refund may be refused',
        list: [
          'Much of the content has already been watched, downloaded or attempted.',
          'The account was switched off for sharing content, cheating or other misuse.',
          'You missed classes or tests that were provided as described.',
        ],
      },
      {
        heading: 'How money is returned',
        body: [
          'An approved refund of an online payment goes back the way you paid. A payment made to us directly is returned directly. The time it takes to show depends on your bank or payment provider. Access linked to a refunded order is normally removed.',
          'Nothing here limits your rights under Indian consumer law.',
        ],
      },
    ],
  },

  '/delivery-policy': {
    intro: 'Everything sold on CIM India is a digital or teaching service. Nothing is posted or shipped, and there are no delivery charges.',
    sections: [
      {
        heading: 'When you get access',
        body: [
          'Access to a course, test series or bundle appears in My library once payment is confirmed, normally within a few minutes. Payments made to us directly are marked by our staff, after which access appears.',
        ],
      },
      {
        heading: 'Schedules',
        body: ['Some tests, lessons and live classes open on set dates shown with the product. Those dates may change, and we show the change on the website or app.'],
      },
      {
        heading: 'If access is missing',
        body: ['Refresh My library, check that you are signed in with the account used to pay, then contact us with the order details.'],
      },
    ],
    links: [{ to: '/refund-policy', label: 'Refund and cancellation policy' }],
  },

  '/exam-policy': {
    intro: 'How timed and proctored tests work, so that a rank means something.',
    sections: [
      {
        heading: 'Before a proctored test',
        body: [
          'You are asked to agree, to allow the camera and to take a selfie, plus a photo of your ID card when the test asks for it. If you do not agree, you cannot take that proctored test.',
        ],
      },
      {
        heading: 'During the test',
        list: [
          'Proctoring continues until you submit. The camera takes still photos from time to time. No video or sound is recorded.',
          'The test asks for full screen where the device supports it, and keeps you on the test until it is submitted.',
          'Leaving full screen, switching tabs or apps and similar events are recorded. After the number allowed for that test is reached, it is submitted automatically.',
          'The timer keeps running if you disconnect. When time ends, the test is submitted.',
        ],
      },
      {
        heading: 'Review and results',
        body: [
          'A teacher may look at the photos and record of an attempt. An attempt that appears dishonest may be marked invalid and left out of ranking. If you think a decision or a mark is wrong, report the question or contact us.',
          'Rank and percentile compare you with others who took the same test on CIM India.',
        ],
      },
      {
        heading: 'Photos',
        body: ['Selfies, ID card photos and test photos are private to reviewing staff and are deleted automatically after 14 days.'],
      },
      {
        heading: 'Technical problems',
        body: ['Use a charged device and a steady connection. Tell us promptly if a fault stopped your test; we decide whether another attempt is fair.'],
      },
    ],
    links: [{ to: '/privacy', label: 'Privacy policy' }],
  },

  '/under-18': {
    intro: 'Many of our students are under 18. This page is for them and for their parents or guardians.',
    sections: [
      {
        heading: 'Agreement of a parent or guardian',
        body: [
          'A student under 18 should create an account, buy anything or take a proctored test only after a parent or guardian has read these policies and agreed. We may ask for confirmation.',
        ],
      },
      {
        heading: 'What this involves',
        body: [
          'We keep study records and, for proctored tests, camera photos that are deleted after 14 days. We do not show third-party advertising to students and do not sell their data.',
        ],
      },
      {
        heading: 'What a parent can ask',
        body: [
          'A parent or guardian may ask to see, correct or delete their child’s data, withdraw agreement, or stop proctored tests and chat. We may need to confirm who is asking. Contact us using the details below.',
        ],
      },
      {
        heading: 'Staying safe',
        body: ['Do not post your phone number, address or passwords in chat. Tell a parent and us about any message that makes you uncomfortable.'],
      },
    ],
    links: [
      { to: '/privacy', label: 'Privacy policy' },
      { to: '/exam-policy', label: 'Tests and proctoring' },
    ],
  },

  '/community-rules': {
    intro: 'Chats, doubts, reviews and question reports are for learning.',
    sections: [
      {
        heading: 'Please do',
        list: ['Be polite to students and teachers.', 'Keep to studies and to CIM India.', 'Report a wrong or unclear question with the report button.'],
      },
      {
        heading: 'Not allowed',
        list: [
          'Abuse, bullying, harassment, hate or sexual content.',
          'Sharing answers to a running test, or leaked papers.',
          'Sharing other people’s personal details.',
          'Advertising, spam, links to harmful sites or pretending to be someone else.',
        ],
      },
      {
        heading: 'Moderation',
        body: [
          'Messages are saved and cannot be deleted from chat by the sender. Staff may review them. We may remove content or switch off an account, and report serious matters to a parent or to the authorities.',
        ],
      },
    ],
  },

  '/copyright': {
    intro: 'Our teaching material is protected.',
    sections: [
      {
        heading: 'Ownership',
        body: [
          'The CIM India name and logo, videos, notes, PDFs, questions, solutions, reports and software belong to Central Institute of Management, its teachers or those who licensed them to us. Names of examinations and bodies, and papers set by others, belong to their owners.',
        ],
      },
      {
        heading: 'Your use',
        body: [
          'Use material for your own study. Do not copy, record, share, publish or sell it. We use measures such as blocking screenshots in the app and marking files, and may close an account that leaks content and take legal action.',
        ],
      },
      {
        heading: 'What you submit',
        body: ['You keep ownership of your assignments, messages and reviews. You allow us to store and show them as needed to run the service.'],
      },
      {
        heading: 'Reporting a copyright problem',
        body: ['If you believe something here infringes your work, contact us with your details, what the work is, where it appears and why you own it. We will look into it and remove material where that is right.'],
      },
    ],
  },

  '/disclaimer': {
    intro: 'What CIM India can and cannot promise.',
    sections: [
      {
        heading: 'Results',
        body: [
          'We help you learn. We do not guarantee any marks, rank, job, promotion or admission elsewhere. Scores, ranks, percentiles and progress shown here describe your study with us only.',
        ],
      },
      {
        heading: 'No official link',
        body: ['A certificate from us shows that you completed a course with Central Institute of Management. Before relying on it for a job, further study or a licence, check that the employer or body concerned accepts it.'],
      },
      {
        heading: 'Accuracy and links',
        body: ['We take care with questions and solutions, but errors are possible. We are not responsible for the content of other websites we link to.'],
      },
    ],
  },

  '/cookies': {
    intro: 'We save only what the service needs. We use no advertising cookies and no third-party tracking tools of our own.',
    sections: [
      {
        heading: 'In your browser',
        list: [
          'Your sign-in token, so you stay logged in. Logging out removes it.',
          'Your language choice.',
          'A small offline page and icons, so something useful shows without internet.',
          'Short notes that last until the tab is closed, such as whether a page has already been reloaded after an update.',
        ],
      },
      {
        heading: 'In the Android app',
        body: ['The app keeps your sign-in and notification settings on your phone. It asks for the camera for proctored tests and for permission to show notifications. You can change these in your phone’s settings.'],
      },
      {
        heading: 'Others',
        body: ['Our host may set a security cookie to block attacks. Embedded YouTube videos use YouTube’s privacy-enhanced player, and Google may store data when you play them.'],
      },
      {
        heading: 'Your control',
        body: ['You can clear or block storage in your browser settings. You will then be signed out, and some features may not work.'],
      },
    ],
  },

  '/delete-account': {
    intro: 'Students can delete their Central Institute of Management account and its data themselves, on the website or in the CIM India Android app.',
    sections: [
      {
        heading: 'On the website',
        list: ['Log in.', 'Open the Account page.', 'Under “Delete my account”, enter your password and confirm.'],
      },
      {
        heading: 'In the Android app',
        list: ['Log in and open the Account screen.', 'Tap “Delete my account”.', 'Enter your password and confirm.'],
      },
      {
        heading: 'If you cannot log in',
        body: ['Use “Forgot password”, or contact us from your registered email or by phone using the details below. We may check that the account is yours. Staff accounts are removed by an administrator.'],
      },
      {
        heading: 'What is deleted',
        body: [
          'Your login and profile details, test attempts and results, progress, notes, assignment records, course and series access, certificates, reviews, proctoring photos, notifications, linked devices and notification addresses. Your chat messages are replaced with “(deleted)”. It cannot be undone, and purchased access is lost.',
        ],
      },
      {
        heading: 'What is kept',
        body: [
          'Orders and invoices, as accounting law requires; records of messages to us, question reports and emails sent, and class records such as attendance registers; files you uploaded, such as assignments and a profile picture, until we remove them; and staff action logs for up to one year. Backup copies kept by our host expire on their own. Ask us if you want something else removed.',
        ],
      },
    ],
    links: [{ to: '/student/account', label: 'Go to my account' }],
  },

  '/grievance': {
    intro: 'Tell us if something is wrong: an account, payment, privacy matter, test decision, content or another person’s behaviour.',
    sections: [
      {
        heading: 'How to complain',
        body: ['Call, write or visit using the details below. Give your name, account email, what happened and when, any order number or question ID, and what you would like us to do.'],
      },
      {
        heading: 'What happens next',
        body: ['We confirm that we have your complaint, look into it and tell you the outcome. If it concerns personal data and you are not satisfied, you may take it to the authority the law provides. Consumer complaints may also be taken to the National Consumer Helpline or a consumer commission.'],
      },
    ],
  },
};
