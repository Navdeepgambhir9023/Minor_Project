require('dotenv').config();
const request = require('supertest');
const app = require('../src/index');
const { query, pool } = require('../src/config/db');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

let teacherToken, teacherId, courseId, sessionId;
const TS = Date.now();

beforeAll(async () => {
  const hash = await bcrypt.hash('Test@1234', 10);
  const t = await query(
    `INSERT INTO users (name,email,password_hash,role) VALUES ('T','teacher_s_${TS}@test.com',$1,'teacher') RETURNING id`,
    [hash]
  );
  teacherId = t.rows[0].id;

  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: `teacher_s_${TS}@test.com`, password: 'Test@1234' });
  teacherToken = loginRes.body.accessToken;

  const cRes = await query(
    `INSERT INTO courses (name,code,teacher_id) VALUES ('Test Course','TC${TS}',$1) RETURNING id`,
    [teacherId]
  );
  courseId = cRes.rows[0].id;
});

afterAll(async () => {
  if (sessionId) await query('DELETE FROM attendance_sessions WHERE id=$1', [sessionId]);
  await query('DELETE FROM courses WHERE id=$1', [courseId]);
  await query('DELETE FROM users WHERE id=$1', [teacherId]);
  await pool.end();
});

describe('POST /api/sessions', () => {
  it('teacher can create a session', async () => {
    const res = await request(app)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ courseId });

    expect(res.status).toBe(201);
    expect(res.body.session).toHaveProperty('qr_token');
    expect(res.body.session.is_active).toBe(true);
    sessionId = res.body.session.id;
  });

  it('rejects missing courseId', async () => {
    const res = await request(app)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({});
    expect(res.status).toBe(400);
  });

  it('rejects unauthenticated request', async () => {
    const res = await request(app).post('/api/sessions').send({ courseId });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/sessions/:id/token', () => {
  it('returns current QR token for teacher', async () => {
    const res = await request(app)
      .get(`/api/sessions/${sessionId}/token`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('qrToken');
    expect(res.body).toHaveProperty('msUntilRotation');
  });
});

describe('PATCH /api/sessions/:id/close', () => {
  it('teacher can close a session', async () => {
    const res = await request(app)
      .patch(`/api/sessions/${sessionId}/close`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(res.status).toBe(200);
    expect(res.body.message).toContain('closed');
  });

  it('returns 410 when accessing closed session token', async () => {
    const res = await request(app)
      .get(`/api/sessions/${sessionId}/token`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(res.status).toBe(410);
  });
});
