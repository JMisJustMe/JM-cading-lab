// JM FOB staged policy module. No production bindings or credentials.
export function admit(record, resource, action, now = Date.now()) {
  if (!record || record.revoked !== false || !Number.isFinite(now)) return false;
  if (!Number.isFinite(record.expiresAt) || now >= record.expiresAt) return false;
  if (!Number.isFinite(record.issuedAt) || now < record.issuedAt) return false;
  if (typeof resource !== 'string' || !/^release:[a-z0-9-]+$/.test(resource)) return false;
  if (!['preview','download','play'].includes(action)) return false;
  return Array.isArray(record.grants) && record.grants.some(g => g?.resource === resource && g?.action === action);
}
