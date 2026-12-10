const { requireSupabase } = require('../../config/supabase');
const { normalizePropertyRecord } = require('../properties/propertyService');

const ADMIN_PROPERTY_STATUSES = ['pending', 'active', 'inactive', 'sold_rented', 'rejected'];
const ADMIN_REPORT_STATUSES = ['open', 'reviewed', 'dismissed'];

function adminError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.name = statusCode === 404 ? 'NotFoundError' : statusCode === 403 ? 'ForbiddenError' : 'ValidationError';
  return err;
}

function validateAdminPropertyStatus(status) {
  const clean = String(status || '').trim();
  if (!ADMIN_PROPERTY_STATUSES.includes(clean)) {
    throw adminError(`Invalid listing status. Allowed: ${ADMIN_PROPERTY_STATUSES.join(', ')}.`);
  }
  return clean;
}

function validateReportStatus(status) {
  const clean = String(status || '').trim();
  if (!ADMIN_REPORT_STATUSES.includes(clean)) {
    throw adminError(`Invalid report status. Allowed: ${ADMIN_REPORT_STATUSES.join(', ')}.`);
  }
  return clean;
}

function validateUserActiveFlag(adminId, targetUserId, isActive) {
  if (typeof isActive !== 'boolean') {
    throw adminError('isActive must be a boolean.');
  }
  if (adminId === targetUserId && isActive === false) {
    throw adminError('Administrators cannot deactivate their own account.');
  }
  return isActive;
}

function validateReportReason(reason) {
  const clean = String(reason || '').trim();
  if (clean.length < 5 || clean.length > 500) {
    throw adminError('Report reason must be between 5 and 500 characters.');
  }
  return clean;
}

async function getPlatformStats() {
  const db = requireSupabase({ admin: true });

  const [usersRes, propsRes, enquiriesRes, reportsRes] = await Promise.all([
    db.from('profiles').select('id, role, is_active'),
    db.from('properties').select('id, status, is_reported'),
    db.from('enquiries').select('id, status'),
    db.from('property_reports').select('id, status'),
  ]);

  if (usersRes.error) throw usersRes.error;
  if (propsRes.error) throw propsRes.error;
  if (enquiriesRes.error) throw enquiriesRes.error;
  if (reportsRes.error) throw reportsRes.error;

  const users = usersRes.data || [];
  const props = propsRes.data || [];
  const enquiries = enquiriesRes.data || [];
  const reports = reportsRes.data || [];

  return {
    totalUsers: users.length,
    buyersCount: users.filter((u) => u.role === 'buyer').length,
    sellersCount: users.filter((u) => u.role === 'seller').length,
    adminsCount: users.filter((u) => u.role === 'admin').length,
    activeUsers: users.filter((u) => u.is_active !== false).length,
    totalListings: props.length,
    activeListings: props.filter((p) => p.status === 'active').length,
    pendingListings: props.filter((p) => p.status === 'pending').length,
    soldRentedListings: props.filter((p) => p.status === 'sold_rented').length,
    rejectedListings: props.filter((p) => p.status === 'rejected').length,
    totalEnquiries: enquiries.length,
    openReports: reports.filter((r) => r.status === 'open').length,
  };
}

async function listUsers({ role = 'all' } = {}) {
  const db = requireSupabase({ admin: true });
  let query = db
    .from('profiles')
    .select('id, full_name, email, phone, role, city, profile_completed, is_active, created_at')
    .order('created_at', { ascending: false });

  if (role && role !== 'all') {
    query = query.eq('role', role);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

async function updateUserActiveStatus({ adminId, targetUserId, isActive }) {
  const validFlag = validateUserActiveFlag(adminId, targetUserId, isActive);
  const db = requireSupabase({ admin: true });

  const { data, error } = await db
    .from('profiles')
    .update({ is_active: validFlag })
    .eq('id', targetUserId)
    .select('id, full_name, email, role, is_active')
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw adminError('User profile not found.', 404);
  }
  return data;
}

async function listAllListings({ status = 'all' } = {}) {
  const db = requireSupabase({ admin: true });
  let query = db
    .from('properties')
    .select(
      `
      *,
      property_images (id, image_url, display_order, is_primary),
      seller:profiles!properties_seller_id_fkey (id, full_name, email, city)
    `
    )
    .order('created_at', { ascending: false });

  if (status && status !== 'all') {
    query = query.eq('status', validateAdminPropertyStatus(status));
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(normalizePropertyRecord);
}

async function moderateListingStatus({ propertyId, status }) {
  const validStatus = validateAdminPropertyStatus(status);
  const db = requireSupabase({ admin: true });

  const { data, error } = await db
    .from('properties')
    .update({ status: validStatus })
    .eq('id', propertyId)
    .select('*')
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw adminError('Property listing not found.', 404);
  }
  return data;
}

async function listAllEnquiries({ status = 'all' } = {}) {
  const db = requireSupabase({ admin: true });
  let query = db
    .from('enquiries')
    .select(
      `
      id, message, contact_phone, status, created_at,
      property:properties (id, title, city, locality),
      buyer:profiles!enquiries_buyer_id_fkey (id, full_name, email),
      seller:profiles!enquiries_seller_id_fkey (id, full_name, email)
    `
    )
    .order('created_at', { ascending: false })
    .limit(100);

  if (status && status !== 'all') {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

async function submitPropertyReport({ propertyId, reporterId, reason }) {
  const cleanReason = validateReportReason(reason);
  const db = requireSupabase({ admin: true });

  const { data: prop, error: propErr } = await db
    .from('properties')
    .select('id')
    .eq('id', propertyId)
    .maybeSingle();

  if (propErr) throw propErr;
  if (!prop) {
    throw adminError('Property listing not found.', 404);
  }

  const { data: report, error } = await db
    .from('property_reports')
    .insert({
      property_id: propertyId,
      reporter_id: reporterId,
      reason: cleanReason,
      status: 'open',
    })
    .select('*')
    .single();

  if (error) throw error;

  await db.from('properties').update({ is_reported: true }).eq('id', propertyId);
  return report;
}

async function listPropertyReports({ status = 'all' } = {}) {
  const db = requireSupabase({ admin: true });
  let query = db
    .from('property_reports')
    .select(
      `
      id, reason, status, created_at,
      property:properties (id, title, city, locality, status),
      reporter:profiles!property_reports_reporter_id_fkey (id, full_name, email)
    `
    )
    .order('created_at', { ascending: false });

  if (status && status !== 'all') {
    query = query.eq('status', validateReportStatus(status));
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

async function updateReportStatus({ reportId, status }) {
  const validStatus = validateReportStatus(status);
  const db = requireSupabase({ admin: true });

  const { data, error } = await db
    .from('property_reports')
    .update({ status: validStatus })
    .eq('id', reportId)
    .select('*')
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw adminError('Report not found.', 404);
  }

  if (validStatus === 'dismissed' && data.property_id) {
    await db.from('properties').update({ is_reported: false }).eq('id', data.property_id);
  }

  return data;
}

module.exports = {
  ADMIN_PROPERTY_STATUSES,
  ADMIN_REPORT_STATUSES,
  validateAdminPropertyStatus,
  validateReportStatus,
  validateUserActiveFlag,
  validateReportReason,
  getPlatformStats,
  listUsers,
  updateUserActiveStatus,
  listAllListings,
  moderateListingStatus,
  listAllEnquiries,
  submitPropertyReport,
  listPropertyReports,
  updateReportStatus,
};
