require('dotenv').config();
const request = require('supertest');
const app = require('../src/index');
const { query, pool } = require('../src/config/db');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

let teacherToken, studentToken;
let teacherId, studentId, courseId, sessionId;
let activeToken;
const TS = Date.now();

beforeAll(async () => {
  const tHash = await bcrypt.hash('Test@1234', 10);
  const sHash = await bcrypt.hash('Test@1234', 10);

  const tRes = await query(
    `INSERT INTO users (name,email,password_hash,role) VALUES ('T','t_att_${TS}@test.com',$1,'teacher') RETURNING id`,
    [tHash]
  );
  teacherId = tRes.rows[0].id;

  const sRes = await query(
    `INSERT INTO users (name,email,password_hash,role) VALUES ('S','s_att_${TS}@test.com',$1,'student') RETURNING id`,
    [sHash]
  );
  studentId = sRes.rows[0].id;

  const [tLogin, sLogin] = await Promise.all([
    request(app).post('/api/auth/login').send({ email: `t_att_${TS}@test.com`, password: 'Test@1234' }),
    request(app).post('/api/auth/login').send({ email: `s_att_${TS}@test.com`, password: 'Test@1234' }),
  ]);
  teacherToken = tLogin.body.accessToken;
  studentToken = sLogin.body.accessToken;

  // Create course
  const cRes = await query(
    `INSERT INTO courses (name,code,teacher_id) VALUES ('Att Course','AC${TS}',$1) RETURNING id`,
    [teacherId]
  );
  courseId = cRes.rows[0].id;

  // Enroll student
  await query('INSERT INTO enrollments (student_id,course_id) VALUES ($1,$2)', [studentId, courseId]);

  // Create active session with fresh token
  activeToken = crypto.randomBytes(32).toString('hex');
  const tokenExpiry = new Date(Date.now() + 60000); // 60s ahead
  const sessionExpiry = new Date(Date.now() + 7200000);
  const sessRes = await query(
    `INSERT INTO attendance_sessions (course_id,qr_token,token_expires_at,session_expires_at,is_active)
     VALUES ($1,$2,$3,$4,TRUE) RETURNING id`,
    [courseId, activeToken, tokenExpiry.toISOString(), sessionExpiry.toISOString()]
  );
  sessionId = sessRes.rows[0].id;
});

afterAll(async () => {
  await query('DELETE FROM attendance_records WHERE session_id=$1', [sessionId]);
  await query('DELETE FROM attendance_sessions WHERE id=$1', [sessionId]);
  await query('DELETE FROM enrollments WHERE course_id=$1', [courseId]);
  await query('DELETE FROM courses WHERE id=$1', [courseId]);
  await query('DELETE FROM users WHERE id IN ($1,$2)', [teacherId, studentId]);
  await pool.end();
});

describe('POST /api/attendance/scan', () => {
  it('student marks attendance with valid token', async () => {
    const res = await request(app)
      .post('/api/attendance/scan')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ token: activeToken });

    expect(res.status).toBe(201);
    expect(res.body.code).toBe('SUCCESS');
    expect(['present', 'late']).toContain(res.body.status);
  });

  it('prevents duplicate scan (409)', async () => {
    const res = await request(app)
      .post('/api/attendance/scan')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ token: activeToken });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ALREADY_MARKED');
  });

  it('rejects expired token (410)', async () => {
    // Insert an expired session
    const expiredToken = crypto.randomBytes(32).toString('hex');
    const expired = new Date(Date.now() - 10000); // 10s in the past
    const expRes = await query(
      `INSERT INTO attendance_sessions (course_id,qr_token,token_expires_at,session_expires_at,is_active)
       VALUES ($1,$2,$3,$4,TRUE) RETURNING id`,
      [courseId, expiredToken, expired.toISOString(), new Date(Date.now() + 3600000).toISOString()]
    );
    const expSessionId = expRes.rows[0].id;

    // Use a different student (unenrolled) — but let's use the same student with a 2nd enrolled course
    // Actually just test token_expires_at: student is enrolled, token expired
    const res = await request(app)
      .post('/api/attendance/scan')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ token: expiredToken });

    // Student is enrolled, but token is expired → 410
    expect(res.status).toBe(410);
    expect(res.body.code).toBe('TOKEN_EXPIRED');

    await query('DELETE FROM attendance_sessions WHERE id=$1', [expSessionId]);
  });

  it('rejects token of non-enrolled course (403)', async () => {
    // Create another course without enrolling the student
    const c2 = await query(
      `INSERT INTO courses (name,code,teacher_id) VALUES ('C2','CC2_${TS}',$1) RETURNING id`,
      [teacherId]
    );
    const t2 = crypto.randomBytes(32).toString('hex');
    const expiry = new Date(Date.now() + 60000);
    const s2 = await query(
      `INSERT INTO attendance_sessions (course_id,qr_token,token_expires_at,session_expires_at,is_active)
       VALUES ($1,$2,$3,$4,TRUE) RETURNING id`,
      [c2.rows[0].id, t2, expiry.toISOString(), expiry.toISOString()]
    );

    const res = await request(app)
      .post('/api/attendance/scan')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ token: t2 });

    expect(res.status).toBe(403);

    await query('DELETE FROM attendance_sessions WHERE id=$1', [s2.rows[0].id]);
    await query('DELETE FROM courses WHERE id=$1', [c2.rows[0].id]);
  });

  it('blocks teacher from scanning (403 role guard)', async () => {
    const res = await request(app)
      .post('/api/attendance/scan')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ token: activeToken });
    expect(res.status).toBe(403);
  });

  it('rejects unauthenticated scan', async () => {
    const res = await request(app)
      .post('/api/attendance/scan')
      .send({ token: activeToken });
    expect(res.status).toBe(401);
  });
});
