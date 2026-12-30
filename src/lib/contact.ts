export function whatsappUrl(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const internationalDigits = digits.startsWith('00')
    ? digits.slice(2)
    : digits.startsWith('0')
      ? `20${digits.slice(1)}`
      : digits;
  return `https://wa.me/${internationalDigits}`;
}
