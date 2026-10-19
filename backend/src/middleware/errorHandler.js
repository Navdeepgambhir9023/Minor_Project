/**
 * Global error handler middleware — must be last app.use()
 */
const errorHandler = (err, req, res, next) => {
  console.error('[Error]', err.stack || err.message);

  // Postgres unique constraint violation
  if (err.code === '23505') {
    return res.status(409).json({ error: 'Duplicate entry — resource already exists.' });
  }

  // Postgres foreign key violation
  if (err.code === '23503') {
    return res.status(400).json({ error: 'Referenced resource does not exist.' });
  }

  const status = err.status || err.statusCode || 500;
  const message = err.message || 'Internal server error';

  res.status(status).json({ error: message });
};

module.exports = { errorHandler };
