const { requireSupabase } = require('../../config/supabase');

const ENQUIRY_STATUSES = ['new', 'contacted', 'in_progress', 'closed'];

function enquiryError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.name =
    statusCode === 403
      ? 'ForbiddenError'
      : statusCode === 404
        ? 'NotFoundError'
        : 'ValidationError';
  return err;
}

function validateEnquiryPayload(payload = {}) {
  const propertyId = String(payload.propertyId || '').trim();
  const message = String(payload.message || '').trim();
  const contactPhone = String(payload.contactPhone ?? payload.phone ?? '').trim();

  if (!propertyId) {
    throw enquiryError('Property ID is required.');
  }
  if (message.length < 5 || message.length > 1500) {
    throw enquiryError('Enquiry message must be between 5 and 1500 characters.');
  }
  if (contactPhone && !/^[+\d\s()-]{7,20}$/.test(contactPhone)) {
    throw enquiryError('Please enter a valid contact phone number.');
  }

  return {
    propertyId,
    message,
    contactPhone,
  };
}

function validateEnquiryStatus(status) {
  const clean = String(status || '').trim();
  if (!ENQUIRY_STATUSES.includes(clean)) {
    throw enquiryError(
      `Invalid enquiry status. Allowed values: ${ENQUIRY_STATUSES.join(', ')}.`
    );
  }
  return clean;
}

function validateSellerReply(reply) {
  if (reply === undefined || reply === null) return undefined;
  const clean = String(reply).trim();
  if (clean.length > 1500) {
    throw enquiryError('Seller response must be 1500 characters or fewer.');
  }
  return clean;
}

async function createNotification(db, { userId, type, title, body, link = '' }) {
  const { error } = await db.from('notifications').insert({
    user_id: userId,
    type,
    title,
    body,
    link,
    is_read: false,
  });

  if (error) {
    console.error('[LUXORA Notification Insert Error]', error.message);
  }
}

/**
 * Creates a new Buyer enquiry on an active listing and notifies the Seller.
 */
async function createEnquiry({ buyerProfile, payload }) {
  const { propertyId, message, contactPhone } = validateEnquiryPayload(payload);
  const db = requireSupabase({ admin: true });

  const { data: property, error: propError } = await db
    .from('properties')
    .select('id, title, seller_id, status')
    .eq('id', propertyId)
    .maybeSingle();

  if (propError) throw propError;
  if (!property || property.status !== 'active') {
    throw enquiryError('Active property listing not found.', 404);
  }
  if (property.seller_id === buyerProfile.id) {
    throw enquiryError('You cannot send an enquiry on your own property listing.');
  }

  const { data: enquiry, error } = await db
    .from('enquiries')
    .insert({
      property_id: property.id,
      buyer_id: buyerProfile.id,
      seller_id: property.seller_id,
      message,
      contact_phone: contactPhone || buyerProfile.phone || '',
      status: 'new',
    })
    .select('*')
    .single();

  if (error) throw error;

  await createNotification(db, {
    userId: property.seller_id,
    type: 'enquiry_received',
    title: 'New Property Enquiry',
    body: `${buyerProfile.full_name || buyerProfile.email} enquired about "${property.title}".`,
    link: '/enquiries',
  });

  return enquiry;
}

/**
 * Lists enquiries relevant to a Buyer or Seller.
 */
async function listUserEnquiries({ userId, role, status = 'all' }) {
  const db = requireSupabase({ admin: true });
  const filterColumn = role === 'seller' ? 'seller_id' : 'buyer_id';

  let query = db
    .from('enquiries')
    .select(
      `
      id, property_id, buyer_id, seller_id, message, contact_phone, status, seller_reply, replied_at, created_at, updated_at,
      property:properties (id, title, city, locality, listing_type, asking_price, monthly_rent),
      buyer:profiles!enquiries_buyer_id_fkey (id, full_name, email, phone, city),
      seller:profiles!enquiries_seller_id_fkey (id, full_name, email, phone, city)
    `
    )
    .eq(filterColumn, userId)
    .order('created_at', { ascending: false });

  if (status && status !== 'all') {
    query = query.eq('status', validateEnquiryStatus(status));
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

/**
 * Updates an enquiry status and optional seller reply (Seller-only, ownership-checked),
 * then notifies the Buyer.
 */
async function updateEnquiryStatus({ sellerId, enquiryId, nextStatus, sellerReply }) {
  const validStatus = validateEnquiryStatus(nextStatus);
  const cleanReply = validateSellerReply(sellerReply);
  const db = requireSupabase({ admin: true });

  const { data: existing, error: fetchErr } = await db
    .from('enquiries')
    .select(
      `
      id, property_id, buyer_id, seller_id, status,
      property:properties (id, title)
    `
    )
    .eq('id', enquiryId)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!existing) {
    throw enquiryError('Enquiry not found.', 404);
  }
  if (existing.seller_id !== sellerId) {
    throw enquiryError('You are only allowed to update enquiries on your own properties.', 403);
  }

  const updateFields = { status: validStatus };
  if (cleanReply !== undefined) {
    updateFields.seller_reply = cleanReply;
    updateFields.replied_at = cleanReply ? new Date().toISOString() : null;
  }

  const { data: updated, error: updateErr } = await db
    .from('enquiries')
    .update(updateFields)
    .eq('id', enquiryId)
    .eq('seller_id', sellerId)
    .select('*')
    .single();

  if (updateErr) throw updateErr;

  const replySnippet = cleanReply ? ` Seller message: "${cleanReply.slice(0, 120)}"` : '';
  await createNotification(db, {
    userId: existing.buyer_id,
    type: 'enquiry_updated',
    title: cleanReply ? 'Seller Replied to Your Enquiry' : 'Enquiry Status Updated',
    body: `Your enquiry for "${existing.property?.title || 'a property'}" is marked as ${validStatus.replace('_', ' ')}.${replySnippet}`,
    link: '/enquiries',
  });

  return updated;
}

async function listUserNotifications(userId) {
  const db = requireSupabase({ admin: true });

  const { data, error } = await db
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) throw error;

  const items = data || [];
  const unreadCount = items.filter((n) => !n.is_read).length;

  return { items, unreadCount };
}

async function markNotificationRead(userId, notificationId) {
  const db = requireSupabase({ admin: true });

  const { data, error } = await db
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .eq('user_id', userId)
    .select('*')
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw enquiryError('Notification not found.', 404);
  }
  return data;
}

async function markAllNotificationsRead(userId) {
  const db = requireSupabase({ admin: true });

  const { error } = await db
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) throw error;
  return { updated: true };
}

module.exports = {
  ENQUIRY_STATUSES,
  validateEnquiryPayload,
  validateEnquiryStatus,
  validateSellerReply,
  createEnquiry,
  listUserEnquiries,
  updateEnquiryStatus,
  listUserNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
