export function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message;

  if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Invalid JSON payload';
  } else if (err.name === 'ValidationError' || err.name === 'CastError') {
    status = 400;
  } else if (err.code === 11000) {
    status = 409;
    message = 'Email is already registered';
  }

  if (status === 500) {
    console.error(err);
    message = 'Something went wrong';
  }

  res.status(status).json({ success: false, message });
}
