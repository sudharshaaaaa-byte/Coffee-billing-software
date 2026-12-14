import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { ok, readJsonBody, HttpError } from '../lib/http.js';
import { requireAuth, signToken, assertNotLimited, recordFailure, clearFailures, clientIp } from '../lib/auth.js';
import { requireObject, str } from '../lib/validate.js';

// Compared against when the email is unknown, so response time doesn't reveal which emails exist.
const WINDOW = 15 * 60_000;
let dummyHash;
const getDummyHash = async () => (dummyHash ??= await bcrypt.hash('not-a-real-password', 10));

export function registerAuthRoutes(router) {
  router.post('/auth/login', async (req, res) => {
    const body = requireObject(await readJsonBody(req));
    const email = str(body.email, 'Email', { required: true, max: 120 }).toLowerCase();
    const password = str(body.password, 'Password', { required: true, max: 200 });
    const ipKey = `login-ip:${clientIp(req)}`;
    const emailKey = `login-email:${email}`;
    assertNotLimited(ipKey, { limit: 30 });
    assertNotLimited(emailKey, { limit: 8 });

    const user = await User.findOne({ email }).select('+passwordHash');
    const valid = await bcrypt.compare(password, user?.passwordHash ?? (await getDummyHash()));
    if (!user || !valid || !user.active) {
      recordFailure(ipKey, { windowMs: WINDOW });
      recordFailure(emailKey, { windowMs: WINDOW });
      throw new HttpError(401, 'Incorrect email or password');
    }
    clearFailures(emailKey);
    ok(res, { token: signToken(user), user: user.toPublic() });
  });

  router.get('/auth/me', requireAuth(), async (req, res) => {
    const user = await User.findById(req.user.id);
    ok(res, user.toPublic());
  });

  // Update own name and/or password.
  router.patch('/auth/me', requireAuth(), async (req, res) => {
    const body = requireObject(await readJsonBody(req));
    const user = await User.findById(req.user.id).select('+passwordHash');
    const name = str(body.name, 'Name', { min: 1, max: 60 });
    if (name) user.name = name;
    if (body.newPassword !== undefined) {
      const current = str(body.currentPassword, 'Current password', { required: true, max: 200 });
      const next = str(body.newPassword, 'New password', { required: true, min: 8, max: 200 });
      const pwKey = `pwchange:${req.user.id}`;
      assertNotLimited(pwKey, { limit: 5 });
      if (!(await bcrypt.compare(current, user.passwordHash))) {
        recordFailure(pwKey, { windowMs: WINDOW });
        throw new HttpError(400, 'Current password is incorrect');
      }
      user.passwordHash = await bcrypt.hash(next, 10);
    }
    await user.save();
    ok(res, user.toPublic());
  });
}
