require('dotenv').config();
const bcrypt = require('bcryptjs');
const { query, pool } = require('./src/config/db');

const SALT_ROUNDS = 12;

async function seed() {
  console.log('🌱 Seeding Smart Attendance database...\n');

  try {
    // ── Teachers ─────────────────────────────────────────────
    const teacherHash1 = await bcrypt.hash('Teacher@123', SALT_ROUNDS);
    const teacherHash2 = await bcrypt.hash('Teacher@123', SALT_ROUNDS);

    const t1 = await query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,'teacher')
       ON CONFLICT (email) DO UPDATE SET name=EXCLUDED.name RETURNING id, name, email`,
      ['Dr. Priya Sharma', 'teacher1@demo.com', teacherHash1]
    );
    const t2 = await query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,'teacher')
       ON CONFLICT (email) DO UPDATE SET name=EXCLUDED.name RETURNING id, name, email`,
      ['Prof. Arjun Mehta', 'teacher2@demo.com', teacherHash2]
    );

    const teacher1 = t1.rows[0];
    const teacher2 = t2.rows[0];
    console.log(`✅ Teachers: ${teacher1.email}, ${teacher2.email}`);

    // ── Students ──────────────────────────────────────────────
    const students = [];
    const studentData = [
      ['Riya Kapoor', 'student1@demo.com'],
      ['Aditya Kumar', 'student2@demo.com'],
      ['Sneha Patel', 'student3@demo.com'],
      ['Rohan Singh', 'student4@demo.com'],
      ['Priya Nair', 'student5@demo.com'],
    ];

    for (const [name, email] of studentData) {
      const hash = await bcrypt.hash('Student@123', SALT_ROUNDS);
      const res = await query(
        `INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,'student')
         ON CONFLICT (email) DO UPDATE SET name=EXCLUDED.name RETURNING id, name, email`,
        [name, email, hash]
      );
      students.push(res.rows[0]);
    }
    console.log(`✅ Students: ${students.map((s) => s.email).join(', ')}`);

    // ── Courses ───────────────────────────────────────────────
    const c1 = await query(
      `INSERT INTO courses (name, code, teacher_id) VALUES ($1,$2,$3)
       ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name RETURNING id, name, code`,
      ['Data Structures & Algorithms', 'CS301', teacher1.id]
    );
    const c2 = await query(
      `INSERT INTO courses (name, code, teacher_id) VALUES ($1,$2,$3)
       ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name RETURNING id, name, code`,
      ['Database Management Systems', 'CS302', teacher1.id]
    );
    const c3 = await query(
      `INSERT INTO courses (name, code, teacher_id) VALUES ($1,$2,$3)
       ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name RETURNING id, name, code`,
      ['Machine Learning Fundamentals', 'CS401', teacher2.id]
    );

    const courses = [c1.rows[0], c2.rows[0], c3.rows[0]];
    console.log(`✅ Courses: ${courses.map((c) => c.code).join(', ')}`);

    // ── Enrollments ───────────────────────────────────────────
    // All 5 students enrolled in CS301 and CS302
    // Students 3-5 enrolled in CS401
    const enrollments = [
      ...students.map((s) => [s.id, courses[0].id]),     // CS301
      ...students.map((s) => [s.id, courses[1].id]),     // CS302
      ...students.slice(2).map((s) => [s.id, courses[2].id]), // CS401
    ];

    for (const [sid, cid] of enrollments) {
      await query(
        `INSERT INTO enrollments (student_id, course_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
        [sid, cid]
      );
    }
    console.log('✅ Enrollments created');

    // ── Past Sessions with Attendance ─────────────────────────
    const pastDays = [7, 5, 3, 1]; // days ago
    for (const daysAgo of pastDays) {
      for (const course of courses) {
        const sessionDate = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
        const tokenExpiry = new Date(sessionDate.getTime() + 2 * 60 * 60 * 1000);

        const sessionRes = await query(
          `INSERT INTO attendance_sessions 
           (course_id, qr_token, token_expires_at, session_expires_at, is_active, created_at)
           VALUES ($1, $2, $3, $4, FALSE, $5)
           RETURNING id`,
          [
            course.id,
            require('crypto').randomBytes(32).toString('hex'),
            tokenExpiry.toISOString(),
            tokenExpiry.toISOString(),
            sessionDate.toISOString(),
          ]
        );

        const sessionId = sessionRes.rows[0].id;

        // Get enrolled students for this course
        const enrolledRes = await query(
          'SELECT student_id FROM enrollments WHERE course_id = $1',
          [course.id]
        );
        const enrolledStudents = enrolledRes.rows.map((r) => r.student_id);

        // 80% of students marked present, last student absent
        const toMark = enrolledStudents.slice(0, Math.max(1, enrolledStudents.length - 1));
        for (const sid of toMark) {
          const status = Math.random() > 0.85 ? 'late' : 'present';
          await query(
            `INSERT INTO attendance_records (session_id, student_id, status, timestamp)
             VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
            [sessionId, sid, status, sessionDate.toISOString()]
          );
        }
      }
    }
    console.log('✅ Historical attendance sessions created');

    console.log('\n🎉 Seed complete!\n');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('👤 Teacher Logins:');
    console.log('   teacher1@demo.com  / Teacher@123');
    console.log('   teacher2@demo.com  / Teacher@123');
    console.log('👤 Student Logins:');
    console.log('   student1@demo.com  / Student@123');
    console.log('   student2@demo.com  / Student@123');
    console.log('   student3@demo.com  / Student@123');
    console.log('   student4@demo.com  / Student@123');
    console.log('   student5@demo.com  / Student@123');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    process.exit(0);
  } catch (err) {
    console.error('❌ Seed failed:', err.message);
    process.exit(1);
  }
}

seed();
