# CIM India: feature list

Last updated 3 December 2026. Runs entirely on free Cloudflare Workers; Firebase has been removed.

**Status:** online at https://cimindia.co.in (CIM India's Cloudflare account), with the full question bank.

## What is there

### Public website
- Home page, explore pages for courses, test series and bundles, detail pages with ratings and reviews
- Practice by subject: five question types, maths formulas, difficulty filter
- Certificate check page (QR code), contact form, Terms, Privacy, Refund pages
- Phone, tablet and computer layouts; installs as a web app; offline page

### Student (`/student`)
- Sign up, log in, reset password, confirm email, profile, delete account, signed-in devices (limited number)
- My library with course expiry and renewal, orders, invoices, retry of unfinished payments
- Course player: unlisted YouTube lessons in a locked player with name watermark, locked PDFs, assignments,
  progress, bookmarks, notes, doubts under each lesson, certificates
- Timed tests: server clock, autosave and resume, negative marking, subject sections, time per question
- Proctoring: selfie, optional ID photo, full screen, up to 10 random photos an hour, tab-switch detection,
  auto-submit, "Proctoring on" tile
- Report: score, rank, percentile, chapter and section results, written and video solutions
- My progress: streak, badges, leaderboard, weak chapters, attendance, fees (pay online), certificates
- Live classes and recordings, previous-year papers, chat with teachers, course and batch group chats
- One search box on the staff site (pages, people, courses, test series, questions)
- Notification bell, browser notifications, English / Hindi / Bengali (menus and main headings)
- Checkout: free, paid, coupons, early-bird price, referral codes, instalment fees

### Faculty (`/faculty`)
- Own courses and test series (or ones an admin adds them to)
- Question bank with editor, solutions, bulk upload from CSV or pasted Excel cells, unmapped questions, review queue
- Assignment grading, proctoring review, chat, announcements, live classes, batches and attendance, papers
- No money pages, staff accounts or website messages

### Admin (`/admin`)
- Everything faculty can do, for every course
- Dashboard, students, student detail report
- **Add students by hand:** with no billing (offline coaching, no order or invoice), or with a manual payment
  and invoice. Gives a link for the student to choose a password. Students can still buy online.
- Fees and instalments, orders and revenue, mark paid, refunds, GST invoices, CSV export
- Bundles, coupons, early-bird prices, expiry, referrals
- Staff roles, settings, record of staff actions

### Developer (`/developer`)
- Everything admin can do, plus system status, email log and search index

### Server
- One Worker for both sites and the API; D1 database; access rules by role
- Own login; passwords never leave the browser as plain text; attempt limits
- Tests, grading and payments checked on the server
- Search by meaning (online only; on a computer it matches words)
- Emails through Resend; daily clean-up of old proctoring photos
- Question bank: 3,222 questions, 135 chapters, 191 topics

## Limits to know
| Item | Detail |
|---|---|
| YouTube links | Hard to copy, never impossible: a determined person can find an unlisted link in browser tools. Our controls cover YouTube's player, which may conflict with YouTube's player terms. |
| Proctoring | Still photos only. No video and nobody watching live. |
| Parent login | Left out on request. Parent sign-up is off; there are no parent screens. |
| Phone OTP | Needs a paid SMS service. Not built. |
| Google sign-in | Removed with Firebase. Email and password only. |
| Notifications | The website sends a general "something new" message. The Android app checks about every 15 minutes at best, without Firebase. |
| Chat | Checks for new messages every few seconds; not instant. |
| Bulk upload | CSV or pasted cells, not an .xlsx file directly. |
| iOS app | Needs a Mac and a paid Apple developer account. |
| Free plan | Daily limits on requests, database reads and writes, and uploads (1,000 file saves a day). |

## Checked and not checked
- Clicked through in a browser on this computer: student lessons, a proctored test and report, chat both ways,
  progress, fee payment and invoice, manual student adds, batches and attendance, fees, settings, papers,
  live classes, bulk upload, faculty and developer areas, a phone-sized dark screen.
- Covered by automated tests only: password reset, refunds, referrals, certificates, device limit, account deletion.
- **Not checked:** the camera and photo capture (blocked in the test browser), real emails, real Razorpay payments,
  browser notifications, search by meaning, and the Android app on a phone.

## Needs you
- Resend key and domain, Razorpay keys (test keys first)
- About 49 old questions without a chapter: Question bank > Unmapped questions
- Old students must be added again or sign up again (only questions were copied)
- Check the Terms, Privacy and Refund text
- Real unlisted YouTube links, PDFs, teacher photos and results
