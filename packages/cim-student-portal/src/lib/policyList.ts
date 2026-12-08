/** Every policy page of the site: its address, its name and one line about it. */
export const POLICIES = [
  { path: '/terms', title: 'Terms of service', summary: 'The rules for using CIM India and buying from us.' },
  { path: '/privacy', title: 'Privacy policy', summary: 'What we collect, why, who sees it and how long we keep it.' },
  { path: '/refund-policy', title: 'Refund and cancellation policy', summary: 'Cancelling an order and getting money back.' },
  { path: '/delivery-policy', title: 'Delivery of services', summary: 'How and when you get what you paid for. Nothing is shipped.' },
  { path: '/exam-policy', title: 'Tests and proctoring', summary: 'Camera photos, full screen, rank and fair play.' },
  { path: '/under-18', title: 'Students under 18', summary: 'For parents and guardians.' },
  { path: '/community-rules', title: 'Chat and community rules', summary: 'How to behave in chats, reviews and question reports.' },
  { path: '/copyright', title: 'Copyright and content', summary: 'Who owns the videos, notes and questions.' },
  { path: '/disclaimer', title: 'Disclaimer', summary: 'No promise of marks, rank or admission.' },
  { path: '/cookies', title: 'Cookies and device storage', summary: 'What is saved in your browser or phone.' },
  { path: '/delete-account', title: 'Delete your account', summary: 'How to remove your account, and what is kept.' },
  { path: '/grievance', title: 'Complaints and contact', summary: 'How to reach us about a problem.' },
] as const;

export type PolicyPath = (typeof POLICIES)[number]['path'];
