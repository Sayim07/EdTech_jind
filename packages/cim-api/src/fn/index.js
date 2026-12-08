// Server functions the websites call by name: POST /api/fn/<name> { data }
import { HttpError } from '../http.js';
import { can, isAdmin } from '../roles.js';
import { setRole } from '../auth.js';
import { recount } from '../questions.js';
import { completeExam, startExam } from './exam.js';
import * as tests from './tests.js';
import * as commerce from './commerce.js';
import * as chat from './chat.js';
import * as school from './school.js';
import * as office from './office.js';
import { auditStatement } from '../access.js';
import { getConfig, saveConfig, testMail } from '../config.js';
import * as staff from './staff.js';
import * as accounts from './accounts.js';
import { sendMail, siteLink } from '../mail.js';
import { reportQuestion } from './report.js';

async function grantAdmin(app, { userId, role }) {
  if (!isAdmin(app.user)) throw new HttpError(403, 'Only an admin can change roles.');
  if (userId === app.user.id) throw new HttpError(400, 'You cannot change your own role.');
  await setRole(app.env, userId, role);
  await auditStatement(app.env, app.user, `role set to ${role}`, userId).run();
  const person = await app.env.DB.prepare('SELECT email, name, role FROM users WHERE id = ?').bind(userId).first();
  if (['faculty', 'admin', 'developer'].includes(person.role)) {
    sendMail(app, {
      to: person.email,
      name: person.name,
      subject: `You are now ${person.role} at CIM India`,
      message: 'Sign in with your usual password here:',
      link: siteLink(app.env, app.request, `/${person.role}/login`),
    });
  }
  return { message: 'Success' };
}

async function calculateQuestionCount(app) {
  if (!can(app.user, 'questions')) throw new HttpError(403, 'Only staff can recount questions.');
  await recount(app.env).run();
  return { message: 'Successful' };
}

export const functions = {
  startExam,
  completeExam,
  reportQuestion,
  grantAdmin,
  calculateQuestionCount,
  startTest: tests.startTest,
  saveAnswers: tests.saveAnswers,
  logViolation: tests.logViolation,
  registerSnapshot: tests.registerSnapshot,
  submitTest: tests.submitTest,
  testReport: tests.testReport,
  previewPrice: commerce.previewPrice,
  createOrder: commerce.createOrder,
  confirmTestPayment: commerce.confirmTestPayment,
  verifyRazorpayPayment: commerce.verifyRazorpayPayment,
  chatRooms: chat.chatRooms,
  chatMessages: chat.chatMessages,
  chatSend: chat.chatSend,
  feed: school.feed,
  schedule: school.schedule,
  overview: school.overview,
  leaderboard: school.leaderboard,
  claimCertificate: school.claimCertificate,
  certificateStatus: school.certificateStatus,
  certificatesDue: school.certificatesDue,
  issueCertificate: school.issueCertificate,
  verifyCertificate: school.verifyCertificate,
  parentCode: school.parentCode,
  linkChild: school.linkChild,
  children: school.children,
  myParents: school.myParents,
  addToBatch: school.addToBatch,
  addStudent: office.addStudent,
  passwordLink: office.passwordLink,
  markPaid: office.markPaid,
  refundOrder: office.refundOrder,
  invoice: office.invoice,
  auditLog: office.auditLog,
  referrals: office.referrals,
  addStaff: staff.addStaff,
  staffList: staff.staffList,
  staffAreas: staff.setAreas,
  staffLink: staff.staffLink,
  disabledAccounts: accounts.disabledAccounts,
  setAccountState: accounts.setAccountState,
  removeAccount: accounts.removeAccount,
  getConfig,
  saveConfig,
  testMail,
};
