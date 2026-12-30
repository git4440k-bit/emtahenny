import path from 'node:path';

export const PORT = Number(process.env.PORT ?? 3000);
export const DB_PATH = process.env.DB_PATH ?? path.resolve(process.cwd(), 'data', 'emtahenny.sqlite');
export const SESSION_SECRET = process.env.SESSION_SECRET ?? 'emtahenny-session-secret-change-in-prod';
export const SESSION_COOKIE_NAME = 'emtahenny_session';
export const SUPPORT_CONTACT = {
  name: process.env.SUPPORT_NAME ?? 'kareem mahmoud',
  phone: process.env.SUPPORT_PHONE ?? '01061704451',
  email: process.env.SUPPORT_EMAIL ?? 'kar4440k@gmail.com',
};
