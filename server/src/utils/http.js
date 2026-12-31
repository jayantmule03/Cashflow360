export const handle = (fn) => (req, res, next) => fn(req, res, next).catch(next);
export const fail = (status, message) => Object.assign(new Error(message), { status });
