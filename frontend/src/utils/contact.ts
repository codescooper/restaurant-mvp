export const AWEMA_CONTACT = {
  whatsappPhone: '+2250707145959',
  whatsappNumber: '2250707145959',          // sans +, pour wa.me
  email: 'codescooper@gmail.com',
  orgaflowPhone: '+2250787202444',
  orgaflowNumber: '2250787202444',
  whatsappUrl: (message: string) =>
    `https://wa.me/2250707145959?text=${encodeURIComponent(message)}`,
  mailtoUrl: (subject: string) =>
    `mailto:codescooper@gmail.com?subject=${encodeURIComponent(subject)}`,
  orgaflowWhatsappUrl: (message: string) =>
    `https://wa.me/2250787202444?text=${encodeURIComponent(message)}`,
};
