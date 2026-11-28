import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import {
  Teacher,
  Activity,
  Student,
  PaymentRecord,
  TeacherPayout,
  CenterExpense,
  ClassSession,
  SessionAttendanceRecord,
  StudentActivityEnrollment,
  UserRole,
  OperationalRole,
  AuthUser,
  MemberType,
  MemberStatusHistoryEntry,
  AppLanguage,
  StudentAbsence,
  MembershipWithdrawalRequest,
  MembershipWithdrawalStatus,
  MemberAnnualFee,
  StudentPaymentMessage,
  StudentPaymentMessageStatus,
  PaymentPaidToType,
  PaymentMethod
} from '../types';
import { translate } from './i18n';
import { normalizeUserRole } from './authRole';
import { getMadridDateIso } from './date';

const STORAGE_KEY = 'triskell_supabase_config';

export const IS_SUPABASE_RUNTIME_OVERRIDE_ALLOWED = !import.meta.env.PROD;

export const DEFAULT_SUPABASE_CONFIG = {
  url: import.meta.env.VITE_SUPABASE_URL || 'https://qlpuwpktenwmptpnlusu.supabase.co',
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_RAyfFJ0HivXJMr4quVilow_97KJWY3L'
};

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  isEnabled: boolean;
}

export function getStoredSupabaseConfig(): SupabaseConfig {
  if (!IS_SUPABASE_RUNTIME_OVERRIDE_ALLOWED) {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    return {
      url: DEFAULT_SUPABASE_CONFIG.url,
      anonKey: DEFAULT_SUPABASE_CONFIG.anonKey,
      isEnabled: true
    };
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        url: parsed.url || DEFAULT_SUPABASE_CONFIG.url,
        anonKey: parsed.anonKey || DEFAULT_SUPABASE_CONFIG.anonKey,
        isEnabled: parsed.isEnabled !== undefined ? parsed.isEnabled : true // Activado por defecto
      };
    }
  } catch (e) {
    console.error('Error reading supabase config:', e);
  }
  return {
    url: DEFAULT_SUPABASE_CONFIG.url,
    anonKey: DEFAULT_SUPABASE_CONFIG.anonKey,
    isEnabled: true // Activado por defecto
  };
}

export function saveSupabaseConfig(config: SupabaseConfig): void {
  if (!IS_SUPABASE_RUNTIME_OVERRIDE_ALLOWED) {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  // Reiniciar cliente si cambian las credenciales
  supabaseInstance = null;
}

let supabaseInstance: SupabaseClient | null = null;

export function getSupabaseClient(customConfig?: SupabaseConfig): SupabaseClient {
  const cfg = customConfig || getStoredSupabaseConfig();
  const url = cfg.url || DEFAULT_SUPABASE_CONFIG.url;
  const anonKey = cfg.anonKey || DEFAULT_SUPABASE_CONFIG.anonKey;

  if (!supabaseInstance || customConfig) {
    supabaseInstance = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  }
  return supabaseInstance;
}

// Cliente exportado para uso directo
export const supabase = getSupabaseClient();

// Cliente aislado sin persistencia para altas de usuarios por el Administrador
// Evita sobrescribir el JWT y la sesión del Administrador en localStorage al llamar a auth.signUp()
export function createIsolatedAuthClient(): SupabaseClient {
  const cfg = getStoredSupabaseConfig();
  const url = cfg.url || DEFAULT_SUPABASE_CONFIG.url;
  const anonKey = cfg.anonKey || DEFAULT_SUPABASE_CONFIG.anonKey;

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: `triskell-ephemeral-auth-${Date.now()}`
    }
  });
}

// Verificación de conexión
export async function testSupabaseConnection(
  url: string,
  anonKey: string,
  lang: AppLanguage = 'es'
): Promise<{
  success: boolean;
  status: 'connected' | 'auth_required' | 'error';
  message: string;
}> {
  try {
    const client = createClient(url, anonKey);
    const { data, error } = await client.from('teachers').select('id').limit(1);

    if (!error) {
      return {
        success: true,
        status: 'connected',
        message: translate(lang, 'supabaseLib.connected')
      };
    }

    if (error.code === '42501' || error.message.includes('permission denied')) {
      return {
        success: true,
        status: 'auth_required',
        message: translate(lang, 'supabaseLib.authRequired')
      };
    }

    return {
      success: false,
      status: 'error',
      message: translate(lang, 'supabaseLib.supabaseError', {
        message: error.message,
        code: error.code || ''
      })
    };
  } catch (e: any) {
    return {
      success: false,
      status: 'error',
      message: translate(lang, 'supabaseLib.connectError', {
        message: e?.message || translate(lang, 'supabaseLib.invalidUrl')
      })
    };
  }
}

// ==============================================================================
// TRANSFORMADORES DE DATOS: BASE DE DATOS (snake_case) <-> TYPESCRIPT (camelCase)
// ==============================================================================

export function toIsoDateOnly(value?: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, 10);
}

export function deriveIsSocioFromRow(row: any): boolean {
  if (typeof row?.is_socio === 'boolean') return row.is_socio;
  return row?.member_type !== 'alumno_no_socio' && row?.member_type !== 'monitor_no_socio';
}

export function normalizeOperationalRole(rawRole?: string | null): OperationalRole {
  switch (rawRole) {
    case 'alumno':
    case 'student':
      return 'alumno';
    case 'profesor':
    case 'teacher':
      return 'profesor';
    case 'hibrido':
    case 'hybrid':
      return 'hibrido';
    case 'vacio':
    default:
      return 'vacio';
  }
}

export {
  DEFAULT_BASE_USER_ROLE,
  USER_ROLE_VALUES,
  ROLE_I18N_KEY_MAP,
  isValidUserRole,
  normalizeUserRole,
  toCanonicalProfileRole,
  deriveAccessFromRow,
  isProfileExplicitlyAuthorized,
  isPendingApprovalProfile,
  isActiveApprovedAdminProfile,
  isLastActiveAdminProfile,
  wouldLeaveZeroActiveAdmins,
  calculateUserAuthState
} from './authRole';

export function mapDbTeacherToTeacher(row: any): Teacher {
  const isSocio = deriveIsSocioFromRow(row);
  return {
    id: row.id,
    name: row.name || '',
    email: row.email || '',
    phone: row.phone || '',
    avatar: row.avatar_url || '',
    avatarUrl: row.avatar_url || '',
    paymentScheme: row.payment_scheme || 'per_class',
    ratePerClass: Number(row.rate_per_class) || 25,
    fixedMonthlyRate: Number(row.fixed_monthly_rate) || 0,
    revenueSharePercent: Number(row.revenue_share_percent) || 60,
    preferredPaymentMethod: row.preferred_payment_method || 'cash',
    collectionType: row.collection_type || 'personal',
    bankAccount: row.bank_account || '',
    active: row.active ?? true,
    status: (row.status as Teacher['status']) || undefined,
    isSocio,
    memberNumber: row.member_number || undefined,
    memberType: (row.member_type as MemberType) || (isSocio ? 'socio' : 'monitor_no_socio'),
    startDate: toIsoDateOnly(row.start_date) || toIsoDateOnly(row.created_at),
    endDate: toIsoDateOnly(row.end_date),
    notes: row.notes || ''
  };
}

export function mapPublicDbTeacherToTeacher(row: any): Teacher {
  return {
    id: row.id,
    name: row.name || '',
    email: '',
    phone: row.phone || '',
    avatar: row.avatar_url || '',
    avatarUrl: row.avatar_url || '',
    paymentScheme: 'per_class',
    ratePerClass: 0,
    fixedMonthlyRate: 0,
    revenueSharePercent: 0,
    preferredPaymentMethod: 'cash',
    collectionType: 'personal',
    bankAccount: '',
    active: row.active ?? true,
    status: (row.status as Teacher['status']) || undefined,
    memberNumber: row.member_number || undefined,
    notes: ''
  };
}

export function mapTeacherToDb(teacher: Omit<Teacher, 'id'> | Teacher) {
  const derivedIsSocio =
    teacher.isSocio !== undefined
      ? teacher.isSocio
      : teacher.memberType !== 'monitor_no_socio' && teacher.memberType !== 'alumno_no_socio';
  const resolvedMemberType =
    teacher.memberType || (derivedIsSocio ? 'socio' : 'monitor_no_socio');
  return {
    name: teacher.name,
    email: teacher.email,
    phone: teacher.phone,
    avatar_url: teacher.avatarUrl || teacher.avatar || null,
    payment_scheme: teacher.paymentScheme,
    rate_per_class: teacher.ratePerClass,
    fixed_monthly_rate: teacher.fixedMonthlyRate,
    revenue_share_percent: teacher.revenueSharePercent,
    preferred_payment_method: teacher.preferredPaymentMethod,
    collection_type: teacher.collectionType || 'personal',
    bank_account: teacher.bankAccount || null,
    active: teacher.active ?? true,
    is_socio: derivedIsSocio,
    member_number: teacher.memberNumber || null,
    member_type: resolvedMemberType,
    start_date: teacher.startDate || null,
    end_date: teacher.endDate || null,
    notes: teacher.notes || null
  };
}

export function mapDbActivityToActivity(row: any): Activity {
  let schedule: string[] = [];
  if (Array.isArray(row.schedule)) {
    schedule = row.schedule;
  } else if (typeof row.schedule === 'string') {
    try {
      schedule = JSON.parse(row.schedule);
    } catch {
      schedule = [row.schedule];
    }
  }

  return {
    id: row.id,
    name: row.name || '',
    description: row.description || '',
    teacherId: row.teacher_id,
    category: row.category || 'General',
    color: row.color || 'emerald',
    schedule,
    defaultPriceMonthly: Number(row.default_price_monthly) || 0,
    defaultPricePerClass: Number(row.default_price_per_class) || 0,
    billingMode: row.billing_mode || 'monthly',
    bizum_enabled: Boolean(row.bizum_enabled),
    bizum_phone: row.bizum_phone || '',
    bizum_concept: row.bizum_concept || '',
    room: row.room || 'Sala Principal',
    active: row.active ?? true,
    status: (row.status as Activity['status']) || undefined,
    startDate: toIsoDateOnly(row.start_date),
    endedAt: toIsoDateOnly(row.ended_at),
    createdAt: toIsoDateOnly(row.created_at)
  };
}

export function mapActivityToDb(act: Omit<Activity, 'id'> | Activity) {
  return {
    name: act.name,
    description: act.description,
    teacher_id: act.teacherId,
    category: act.category,
    color: act.color,
    schedule: act.schedule,
    default_price_monthly: act.defaultPriceMonthly,
    default_price_per_class: act.defaultPricePerClass,
    billing_mode: act.billingMode,
    bizum_enabled: Boolean(act.bizum_enabled),
    bizum_phone: act.bizum_phone || null,
    bizum_concept: act.bizum_concept || null,
    room: act.room,
    active: act.active ?? true
  };
}

export function mapDbStudentToStudent(row: any, enrollments: any[] = []): Student {
  const rowEnrollments = enrollments.filter(e => e.student_id === row.id);

  const mapEnrollmentItem = (e: any): StudentActivityEnrollment => {
    const isInactiveFlag = e.active === false;
    const resolvedStatus: StudentActivityEnrollment['status'] =
      e.status === 'pending' ||
      e.status === 'pending_enrollment' ||
      e.status === 'rejected' ||
      e.status === 'pending_unenroll' ||
      e.status === 'pending_withdrawal' ||
      e.status === 'inactive' ||
      e.status === 'approved' ||
      e.status === 'active'
        ? isInactiveFlag &&
          (e.status === 'active' ||
            e.status === 'approved' ||
            e.status === 'pending_unenroll' ||
            e.status === 'pending_withdrawal')
          ? 'inactive'
          : e.status
        : isInactiveFlag
        ? 'inactive'
        : 'active';

    return {
      id: e.id || undefined,
      activityId: e.activity_id,
      customPrice:
        e.custom_price !== null && e.custom_price !== undefined
          ? Number(e.custom_price)
          : undefined,
      enrolledSince: toIsoDateOnly(e.enrolled_since) || getMadridDateIso(),
      billingMode: e.billing_mode || 'monthly',
      status: resolvedStatus,
      active: e.active !== false,
      requestedBy: e.requested_by || undefined,
      dropRequestedAt: e.drop_requested_at || undefined,
      dropReason: e.drop_reason || undefined,
      deletedAt: e.deleted_at || undefined,
      endedAt: toIsoDateOnly(e.ended_at)
    };
  };

  const studentEnrollments: StudentActivityEnrollment[] = rowEnrollments
    .filter(
      e =>
        e.active !== false &&
        e.status !== 'pending' &&
        e.status !== 'pending_enrollment' &&
        e.status !== 'rejected' &&
        e.status !== 'inactive'
    )
    .map(mapEnrollmentItem);

  const pendingEnrollments: StudentActivityEnrollment[] = rowEnrollments
    .filter(
      e =>
        !e.deleted_at &&
        (e.status === 'pending' || e.status === 'pending_enrollment')
    )
    .map(mapEnrollmentItem);

  const inactiveEnrollments: StudentActivityEnrollment[] = rowEnrollments
    .filter(
      e =>
        e.status === 'inactive' ||
        e.status === 'rejected' ||
        (e.active === false &&
          e.status !== 'pending' &&
          e.status !== 'pending_enrollment')
    )
    .map(mapEnrollmentItem);

  const rawNotes = typeof row.notes === 'string' ? row.notes : '';
  const hasPendingMarker = rawNotes.includes('[Pendiente validación]');
  const dbStatus = typeof row.status === 'string' ? row.status : 'active';
  const dbValidationStatus =
    typeof row.validation_status === 'string' ? row.validation_status : undefined;

  let status: Student['status'];
  if (
    dbStatus === 'pending_validation' ||
    dbStatus === 'pending' ||
    (hasPendingMarker && (dbStatus === 'trial' || !row.status))
  ) {
    status = 'pending_validation';
  } else if (dbStatus === 'active' || dbStatus === 'inactive' || dbStatus === 'trial') {
    status = dbStatus;
  } else {
    status = 'active';
  }

  let validationStatus: NonNullable<Student['validationStatus']>;
  if (status === 'pending_validation') {
    validationStatus = dbValidationStatus === 'rejected' ? 'rejected' : 'pending';
  } else if (dbValidationStatus === 'validated' || dbValidationStatus === 'rejected' || dbValidationStatus === 'pending') {
    if (status === 'active' && dbValidationStatus === 'pending' && !hasPendingMarker) {
      validationStatus = dbValidationStatus;
    } else {
      validationStatus = dbValidationStatus;
    }
  } else if (status === 'inactive') {
    validationStatus = 'rejected';
  } else {
    validationStatus = 'validated';
  }

  const registeredAt =
    toIsoDateOnly(row.registered_at) ||
    toIsoDateOnly(row.created_at) ||
    getMadridDateIso();

  const isSocio = deriveIsSocioFromRow(row);

  return {
    id: row.id,
    name: row.name || '',
    email: row.email || '',
    phone: row.phone || '',
    status,
    validationStatus,
    isSocio,
    memberNumber: row.member_number || undefined,
    memberType: (row.member_type as MemberType) || (isSocio ? 'socio' : 'alumno_no_socio'),
    startDate: toIsoDateOnly(row.start_date) || registeredAt,
    endDate: toIsoDateOnly(row.end_date),
    profileId: row.profile_id || undefined,
    registeredBy: row.registered_by || undefined,
    validatedAt: row.validated_at || undefined,
    registeredAt,
    activities: studentEnrollments,
    pendingEnrollments,
    inactiveEnrollments,
    notes: rawNotes
  };
}

export function mapDbAbsenceToAbsence(row: any): StudentAbsence {
  const rawStatus = typeof row.status === 'string' ? row.status.trim().toLowerCase() : row.status;
  const status: StudentAbsence['status'] =
    rawStatus === 'cancelled' ||
    rawStatus === 'pending' ||
    rawStatus === 'approved' ||
    rawStatus === 'rejected' ||
    rawStatus === 'reported'
      ? rawStatus
      : 'reported';
  const sessionDate =
    typeof row.session_date === 'string' ? row.session_date.slice(0, 10) : String(row.session_date || '');
  return {
    id: row.id,
    studentId: row.student_id,
    activityId: row.activity_id,
    sessionDate,
    reason: row.reason || undefined,
    status,
    reportedBy: row.reported_by || undefined,
    reviewedBy: row.reviewed_by || undefined,
    reviewedAt: row.reviewed_at || undefined,
    createdAt: row.created_at || new Date().toISOString()
  };
}

export function mapDbHistoryToHistory(row: any): MemberStatusHistoryEntry {
  return {
    id: row.id,
    entityType: (row.entity_type as 'student' | 'teacher' | 'profile') || 'student',
    entityId: row.entity_id || row.student_id || row.teacher_id || row.profile_id || '',
    status: row.status || 'active',
    memberType: (row.member_type as MemberType) || undefined,
    startDate: toIsoDateOnly(row.start_date) || toIsoDateOnly(row.created_at) || '',
    endDate: toIsoDateOnly(row.end_date),
    notes: row.notes || undefined,
    changedAt: row.changed_at || row.created_at || new Date().toISOString(),
    changedBy: row.changed_by || undefined
  };
}

export function mapDbPaymentToPayment(row: any, studentName = '', activityName = ''): PaymentRecord {
  return {
    id: row.id,
    receiptNumber: row.receipt_number,
    studentId: row.student_id,
    studentName: row.students?.name || studentName || 'Alumno',
    activityId: row.activity_id,
    activityName: row.activities?.name || activityName || 'Actividad',
    periodMonth: row.period_month,
    amount: Number(row.amount) || 0,
    paymentDate: row.payment_date || undefined,
    paymentMethod: row.payment_method || 'cash',
    status: row.status || 'pending',
    collectedByTeacher: Boolean(row.collected_by_teacher),
    collectedByTeacherId: row.collected_by_teacher_id || undefined,
    notes: row.notes || ''
  };
}

export function mapPaymentToDb(payment: Omit<PaymentRecord, 'id'> | PaymentRecord) {
  return {
    receipt_number: payment.receiptNumber,
    student_id: payment.studentId,
    activity_id: payment.activityId,
    period_month: payment.periodMonth,
    amount: payment.amount,
    payment_date: payment.paymentDate || null,
    payment_method: payment.paymentMethod,
    status: payment.status,
    collected_by_teacher: Boolean(payment.collectedByTeacher),
    collected_by_teacher_id: payment.collectedByTeacherId || null,
    notes: payment.notes || null
  };
}

export function mapDbSessionToSession(row: any, attendances: any[] = []): ClassSession {
  const records: SessionAttendanceRecord[] = attendances
    .filter(a => a.session_id === row.id)
    .map(a => ({
      studentId: a.student_id,
      studentName: a.students?.name || '',
      attendance: a.attendance || 'present',
      paid: Boolean(a.paid),
      paidAmount: a.paid_amount ? Number(a.paid_amount) : undefined,
      paymentMethod: a.payment_method || 'cash',
      paymentId: a.payment_id || undefined
    }));

  const rawClosedBy = row.closed_by;
  const closedBy: ClassSession['closedBy'] =
    rawClosedBy === 'profesor' || rawClosedBy === 'automatica' || rawClosedBy === 'administrador'
      ? rawClosedBy
      : undefined;
  const rawReopenedBy = row.reopened_by;
  const reopenedBy: ClassSession['reopenedBy'] =
    rawReopenedBy === 'profesor' || rawReopenedBy === 'administrador'
      ? rawReopenedBy
      : undefined;

  return {
    id: row.id,
    activityId: row.activity_id,
    teacherId: row.teacher_id,
    date: row.date,
    attendeesCount: Number(row.attendees_count) || records.filter(r => r.attendance !== 'absent').length,
    durationMinutes: Number(row.duration_minutes) || 75,
    topic: row.topic || '',
    isClosed: typeof row.is_closed === 'boolean' ? row.is_closed : undefined,
    closedAt: row.closed_at || undefined,
    closedBy,
    closedByUserId: row.closed_by_user_id || undefined,
    reopenReason: row.reopen_reason || undefined,
    reopenedAt: row.reopened_at || undefined,
    reopenedBy,
    attendanceRecords: records
  };
}

export function mapDbExpenseToExpense(row: any): CenterExpense {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    amount: Number(row.amount) || 0,
    date: row.date,
    periodMonth: row.period_month,
    paymentMethod: row.payment_method || 'cash',
    status: row.status || 'paid',
    invoiceNumber: row.invoice_number || '',
    notes: row.notes || ''
  };
}

export function mapExpenseToDb(exp: Omit<CenterExpense, 'id'> | CenterExpense) {
  return {
    title: exp.title,
    category: exp.category,
    amount: exp.amount,
    date: exp.date,
    period_month: exp.periodMonth,
    payment_method: exp.paymentMethod,
    status: exp.status,
    invoice_number: exp.invoiceNumber || null,
    notes: exp.notes || null
  };
}

export function mapDbPayoutToPayout(row: any): TeacherPayout {
  return {
    id: row.id,
    teacherId: row.teacher_id,
    periodMonth: row.period_month,
    calculatedAmount: Number(row.calculated_amount) || 0,
    classesCount: Number(row.classes_count) || 0,
    studentsCount: Number(row.students_count) || 0,
    collectedInHandByTeacher: Number(row.collected_in_hand_by_teacher) || 0,
    balancePending: Number(row.balance_pending) || 0,
    totalSettled: Number(row.total_settled) || 0,
    status: row.status || 'pending',
    settledDate: row.settled_date || undefined,
    paymentMethod: row.payment_method || 'cash',
    notes: row.notes || ''
  };
}

export function mapPayoutToDb(payout: Omit<TeacherPayout, 'id'> | TeacherPayout) {
  return {
    teacher_id: payout.teacherId,
    period_month: payout.periodMonth,
    calculated_amount: payout.calculatedAmount,
    classes_count: payout.classesCount,
    students_count: payout.studentsCount,
    collected_in_hand_by_teacher: payout.collectedInHandByTeacher,
    balance_pending: payout.balancePending,
    total_settled: payout.totalSettled,
    status: payout.status,
    settled_date: payout.settledDate || null,
    payment_method: payout.paymentMethod,
    notes: payout.notes || null
  };
}

export function mapDbWithdrawalRequestToRequest(row: any): MembershipWithdrawalRequest {
  const rawStatus = typeof row.status === 'string' ? row.status.trim().toLowerCase() : row.status;
  const status: MembershipWithdrawalStatus =
    rawStatus === 'approved' ||
    rawStatus === 'rejected' ||
    rawStatus === 'cancelled' ||
    rawStatus === 'pending'
      ? rawStatus
      : 'pending';

  return {
    id: row.id,
    profileId: row.profile_id || undefined,
    userId: row.user_id || undefined,
    studentId: row.student_id || undefined,
    teacherId: row.teacher_id || undefined,
    userName: row.user_name || '',
    userEmail: row.user_email || '',
    userRole: normalizeUserRole(row.user_role, UserRole.Socio),
    reason: row.reason || undefined,
    status,
    debtsChecked: Boolean(row.debts_checked),
    materialsChecked: Boolean(row.materials_checked),
    resolutionNotes: row.resolution_notes || undefined,
    resolvedBy: row.resolved_by || undefined,
    resolvedAt: row.resolved_at || undefined,
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || undefined
  };
}

export function mapDbMemberAnnualFeeToFee(row: any): MemberAnnualFee {
  const rawStatus = typeof row.status === 'string' ? row.status.trim().toLowerCase() : row.status;
  const status: MemberAnnualFee['status'] =
    rawStatus === 'paid' ||
    rawStatus === 'partial' ||
    rawStatus === 'pending' ||
    rawStatus === 'overdue' ||
    rawStatus === 'exempt' ||
    rawStatus === 'cancelled'
      ? rawStatus
      : 'pending';

  const rawMethod = typeof row.payment_method === 'string' ? row.payment_method.trim().toLowerCase() : row.payment_method;
  const paymentMethod: MemberAnnualFee['paymentMethod'] =
    rawMethod === 'cash' || rawMethod === 'transfer' || rawMethod === 'bizum' || rawMethod === 'card'
      ? rawMethod
      : 'cash';

  return {
    id: row.id,
    profileId: row.profile_id,
    memberName: row.member_name || 'Socio',
    memberEmail: row.member_email || '',
    memberNumber: row.member_number || undefined,
    feeYear: Number(row.fee_year) || new Date().getFullYear(),
    amount: Number(row.amount) || 0,
    paidAmount: Number(row.paid_amount) || 0,
    status,
    paymentMethod,
    paymentDate: row.payment_date || undefined,
    receiptNumber: row.receipt_number || undefined,
    notes: row.notes || undefined,
    recordedBy: row.recorded_by || undefined,
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || undefined
  };
}

export function mapDbStudentPaymentMessageToMessage(row: any): StudentPaymentMessage {
  const rawStatus = typeof row.status === 'string' ? row.status.trim().toLowerCase() : row.status;
  const status: StudentPaymentMessageStatus =
    rawStatus === 'approved' || rawStatus === 'rejected' || rawStatus === 'pending'
      ? rawStatus
      : 'pending';

  const rawPaidToType =
    typeof row.paid_to_type === 'string' ? row.paid_to_type.trim().toLowerCase() : row.paid_to_type;
  const paidToType: PaymentPaidToType | undefined =
    rawPaidToType === 'teacher' || rawPaidToType === 'association' || rawPaidToType === 'other'
      ? rawPaidToType
      : undefined;

  const rawMethod =
    typeof row.payment_method === 'string' ? row.payment_method.trim().toLowerCase() : row.payment_method;
  const paymentMethod: PaymentMethod | undefined =
    rawMethod === 'cash' || rawMethod === 'transfer' || rawMethod === 'bizum' || rawMethod === 'card'
      ? rawMethod
      : undefined;

  return {
    id: row.id,
    paymentId: row.payment_id,
    studentId: row.student_id,
    studentName: row.student_name || undefined,
    activityId: row.activity_id,
    activityName: row.activity_name || undefined,
    teacherId: row.teacher_id || undefined,
    teacherName: row.teacher_name || undefined,
    periodMonth: row.period_month || '',
    receiptNumber: row.receipt_number || undefined,
    amount: row.amount !== null && row.amount !== undefined ? Number(row.amount) : undefined,
    reportedPaid: Boolean(row.reported_paid),
    paidToType,
    paidToName: row.paid_to_name || undefined,
    paymentMethod,
    message: row.message || '',
    status,
    teacherEvaluation: row.teacher_evaluation || undefined,
    evaluatedBy: row.evaluated_by || undefined,
    evaluatedAt: row.evaluated_at || undefined,
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || undefined
  };
}

