import { bigint, integer, pgSchema, text } from 'drizzle-orm/pg-core';

const quotationStudio = pgSchema('quotation_studio');
export const quotations = quotationStudio.table('quotations', { id: text('id').primaryKey(), owner: text('owner').notNull(), data: text('data').notNull(), updated: text('updated').notNull() });
export const machineTemplates = quotationStudio.table('machine_templates', { id: text('id').primaryKey(), owner: text('owner').notNull(), name: text('name').notNull(), specifications: text('specifications').notNull(), imageId: text('image_id'), companyId: text('company_id') });
export const quotationSequence = quotationStudio.table('quotation_sequence', { id: bigint('id', { mode: 'number' }).generatedByDefaultAsIdentity().primaryKey() });
export const quoteSettings = quotationStudio.table('quote_settings', { id: text('id').primaryKey(), paymentOptions: text('payment_options').notNull(), validityOptions: text('validity_options').notNull() });
export const quotationReservations = quotationStudio.table('quotation_reservations', { id: text('id').primaryKey(), owner: text('owner').notNull(), number: text('number').notNull().unique() });
export const adminCredentials = quotationStudio.table('admin_credentials', { id: text('id').primaryKey(), username: text('username').notNull(), salt: text('salt').notNull(), passwordHash: text('password_hash').notNull(), failures: integer('failures').notNull().default(0), lockedUntil: bigint('locked_until', { mode: 'number' }).notNull().default(0) });
export const adminSessions = quotationStudio.table('admin_sessions', { tokenHash: text('token_hash').primaryKey(), userId: text('user_id').notNull(), expiresAt: bigint('expires_at', { mode: 'number' }).notNull() });
export const staffMembers = quotationStudio.table('staff_members', { email: text('email').primaryKey(), name: text('name').notNull(), active: integer('active').notNull().default(1), createdAt: text('created_at').notNull() });

export const staffAccounts = quotationStudio.table('staff_accounts', { id: text('id').primaryKey(), username: text('username').notNull().unique(), name: text('name').notNull(), salt: text('salt').notNull(), passwordHash: text('password_hash').notNull(), status: text('status').notNull(), companyId: text('company_id').notNull().default('twister'), role: text('role').notNull().default('staff'), createdAt: text('created_at').notNull(), failures: integer('failures').notNull().default(0), lockedUntil: bigint('locked_until', { mode: 'number' }).notNull().default(0) });
export const staffSessions = quotationStudio.table('staff_sessions', { tokenHash: text('token_hash').primaryKey(), userId: text('user_id').notNull(), expiresAt: bigint('expires_at', { mode: 'number' }).notNull() });
export const authLimits = quotationStudio.table('auth_limits', { key: text('key').primaryKey(), count: integer('count').notNull(), resetAt: bigint('reset_at', { mode: 'number' }).notNull() });

export const companies = quotationStudio.table('companies', { id: text('id').primaryKey(), name: text('name').notNull(), status: text('status').notNull().default('active'), address: text('address').notNull().default(''), contact: text('contact').notNull().default(''), letterheadId: text('letterhead_id'), logoId: text('logo_id'), sidebarLogoId: text('sidebar_logo_id'), createdAt: text('created_at').notNull() });
export const appSettings = quotationStudio.table('app_settings', { id: text('id').primaryKey(), logoId: text('logo_id') });
export const customerRecipients = quotationStudio.table('customer_recipients', { id: text('id').primaryKey(), owner: text('owner').notNull(), customerKey: text('customer_key').notNull(), email: text('email').notNull(), createdAt: text('created_at').notNull() });
