import { HttpError } from './httpError.js';

export function parseId(value, label = 'Resource') {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, `${label} not found`);
  return id;
}
