export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function notFoundHandler(req, res, next) {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    next(error);
    return;
  }

  const status = Number.isInteger(error.status)
    ? error.status
    : error.code === 'P2002'
      ? 409
      : error.code === 'P2025'
        ? 404
        : 500;
  if (status >= 500) console.error(error);
  res.status(status).json({
    error: status >= 500
      ? 'An unexpected server error occurred.'
      : error.message || (status === 409 ? 'A record with that value already exists.' : 'Record not found.')
  });
}
